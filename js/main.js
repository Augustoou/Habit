// Início do app: abre o banco, escolhe a tela pela rota e redesenha quando os dados mudam.

import { tr } from './i18n.js';
import { html, render, useEffect, useErrorBoundary, useLayoutEffect, useReducer, useState, toast } from './ui.js';
import { openStore, profile, subscribe } from './store.js';
import { go, link, useRoute } from './router.js';
import { applyTheme, onSystemTheme } from './theme.js';
import './services/install.js';
import { account } from './services/account.js';
import { Dock, Page, Rail } from './components/Shell.js';
import { ConfirmHost, ToastHost } from './components/Sheet.js';
import { FlameHost } from './components/Streak.js';

// Cada tela é carregada só quando é aberta. As `bare` ocupam a janela toda, sem menu.
const SCREENS = {
  hoje: { load: () => import('./screens/Hoje.js') },
  treinos: { load: () => import('./screens/Treinos.js') },
  treinar: { load: () => import('./screens/Treinar.js'), bare: true },
  projetos: { load: () => import('./screens/Projetos.js') },
  foguinhos: { load: () => import('./screens/Foguinhos.js') },
  sos: { load: () => import('./screens/Sos.js'), bare: true },
  comida: { load: () => import('./screens/Comida.js') },
  sono: { load: () => import('./screens/Sono.js') },
  corpo: { load: () => import('./screens/Corpo.js') },
  semana: { load: () => import('./screens/Semana.js') },
  conversa: { load: () => import('./screens/Conversa.js') },
  ajustes: { load: () => import('./screens/Ajustes.js') },
  inicio: { load: () => import('./screens/Inicio.js'), bare: true },
};

const loaded = {};

// Com o site atualizado, a aba aberta ainda guarda na memória arquivos da versão anterior, e uma tela
// nova pode pedir a eles algo que não têm. Recarregar uma vez traz tudo da mesma versão.
const mixed = (e) => e instanceof SyntaxError || /export named|dynamically imported module|importing a module script/i.test(String(e?.message));
function reloadOnce() {
  try {
    if (Date.now() - Number(sessionStorage.getItem('habit-recarga') || 0) < 60_000) return false;
    sessionStorage.setItem('habit-recarga', String(Date.now()));
  } catch { return false; }
  location.reload();
  return true;
}

function Broken({ error, retry }) {
  return html`<${Page} title="Esta tela não abriu">
    <div class="stack-s measure">
      <p>Seus dados estão salvos. O erro foi: ${String(error?.message || error)}</p>
      <div class="row"><button class="btn" onClick=${retry}>Tentar de novo</button><a class="btn line" href=${link('hoje')}>Ir para Hoje</a></div>
    </div>
  <//>`;
}

function Screen({ name, route }) {
  const [, redraw] = useReducer((n) => n + 1, 0);
  const [failure, setFailure] = useState(null);
  const [error, reset] = useErrorBoundary((e) => console.error(e));
  const View = loaded[name];

  useEffect(() => {
    if (View) return;
    SCREENS[name].load().then((module) => { loaded[name] = module.default; redraw(); }, (e) => { if (!(mixed(e) && reloadOnce())) setFailure(e); });
  }, [name]);

  if (error) return html`<${Broken} error=${error} retry=${reset} />`;
  // O arquivo da tela não chegou (sem internet na primeira visita, por exemplo).
  if (failure) return html`<${Broken} error=${failure} retry=${() => location.reload()} />`;
  return View ? html`<${View} route=${route} />` : html`<main class="page"></main>`;
}

function App() {
  const route = useRoute();
  const [, redraw] = useReducer((n) => n + 1, 0);
  // Antes da pintura: a conta pode responder logo na abertura, e a mudança não pode passar despercebida.
  useLayoutEffect(() => subscribe(redraw), []);
  useEffect(() => onSystemTheme(redraw), []);

  // Sem cadastro, só abre a tela da conta, para quem já usa o Habit em outro aparelho.
  const entering = route.name === 'ajustes' && route.id === 'conta';
  const name = !profile().onboarded && !entering ? 'inicio' : SCREENS[route.name] ? route.name : 'hoje';
  applyTheme(name);

  const lost = Boolean(account()?.lost);
  useEffect(() => { if (lost && !entering) toast(tr('O acesso à sua conta venceu neste aparelho.'), { action: tr('Entrar'), onAction: () => go('ajustes', 'conta') }); }, [lost]);

  // Com a tela trocada, o leitor de tela precisa saber onde está.
  useEffect(() => { document.getElementById('conteudo')?.focus({ preventScroll: true }); }, [name, route.id]);

  return html`
    <a class="btn skip" href="#conteudo" onClick=${(e) => { e.preventDefault(); document.getElementById('conteudo')?.focus(); }}>Pular para o conteúdo</a>
    ${SCREENS[name].bare ? html`<${Screen} key=${name} name=${name} route=${route} />` : html`<div class="app">
      <${Rail} current=${name} id=${name === 'projetos' ? route.id : ''} />
      <${Screen} key=${name} name=${name} route=${route} />
      <${Dock} current=${name} />
    </div>`}
    ${!SCREENS[name].bare && html`<${FlameHost} />`}
    <${ConfirmHost} />
    <${ToastHost} />`;
}

document.addEventListener('habit:save-error', () => toast(tr('Não consegui salvar. Verifique o espaço livre do aparelho.')));

async function start() {
  const root = document.getElementById('app');
  document.addEventListener('habit:blocked', () => {
    root.innerHTML = tr('<main class="page"><h1 class="title">Feche as outras abas do Habit</h1><p class="measure">Uma aba antiga está impedindo a atualização. Assim que ela fechar, o Habit abre aqui sozinho.</p></main>');
  });
  try {
    await openStore();
    root.textContent = '';
    render(html`<${App} />`, root);
  } catch (error) {
    console.error(error);
    root.innerHTML = tr('<main class="page"><h1 class="title">O Habit não abriu</h1><p class="measure">O navegador bloqueou o armazenamento local. Isso acontece em janelas anônimas e com cookies desligados. Abra numa janela normal e tente de novo.</p></main>');
    return;
  }
  import('./services/reminders.js').then((m) => m.startReminders()).catch(() => {});
  import('./services/cloud.js').then((m) => m.startCloud()).catch((error) => console.error(error));
  navigator.serviceWorker?.register('sw.js').catch(() => {});
}

start();
