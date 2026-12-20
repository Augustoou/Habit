// Conta: criar, entrar, recuperar a senha, ver se está tudo salvo, sair e excluir.

import { tr } from '../i18n.js';
import { html, confirmBox, num, toast, useEffect, useNow, useReducer, useState } from '../ui.js';
import { db } from '../store.js';
import { link } from '../router.js';
import { account, hasCloud, sendReset } from '../services/account.js';
import { cloudStatus, enter, eraseAccount, leave, onCloud, syncNow } from '../services/cloud.js';
import { isLocal } from '../services/install.js';
import { Page } from '../components/Shell.js';
import { Panel, Tile } from '../components/Panel.js';
import { Segmented, Switch, Text } from '../components/Form.js';
import { Sheet } from '../components/Sheet.js';

export default function Conta() {
  const me = account();
  return html`<${Page} title="Sua conta" icon=${html`<${Tile} color="azul" icon="nuvem" size=${46} />`} back=${[link('ajustes'), tr('Ajustes')]} side=${html`<${What} />`}>
    ${me && !me.lost ? html`<${Signed} me=${me} />` : html`<${AccountForm} />`}
  <//>`;
}

// ---------- entrar e criar ----------

/** Serve no cadastro, em Ajustes e quando o acesso vence. `onDone` roda depois que os dados chegaram. */
export function AccountForm({ onDone }) {
  const lost = account();
  const here = lost ? 0 : Object.values(db()).flat().length;
  const [mode, setMode] = useState(lost ? 'entrar' : 'criar');
  const [email, setEmail] = useState(lost?.email || '');
  const [password, setPassword] = useState('');
  const [seen, setSeen] = useState(false);
  const [join, setJoin] = useState(true);
  const [state, setState] = useState({});
  const create = mode === 'criar';

  if (!hasCloud()) return html`<${Setup} />`;

  const submit = async (event) => {
    event.preventDefault();
    if (create && password.length < 8) { setState({ error: tr('Use uma senha com pelo menos 8 caracteres.') }); return; }
    setState({ busy: create ? tr('Criando a conta') : tr('Trazendo os seus dados') });
    try {
      await enter({ email, password, create, join: create || join });
      toast(create ? tr('Conta criada. Agora tudo fica salvo nela.') : tr('Pronto, tudo da sua conta está aqui.'));
      onDone?.();
    } catch (error) { setState({ error: error.message }); }
  };
  const forgot = async () => {
    if (!email.includes('@')) { setState({ error: tr('Escreva o seu email acima e toque de novo em Esqueci a senha.') }); return; }
    setState({ busy: tr('Pedindo o email') });
    try {
      await sendReset(email);
      setState({ info: tr`Se existe uma conta com ${email.trim()}, o link para trocar a senha chega em alguns minutos. Olhe também a caixa de spam.` });
    } catch (error) { setState({ error: error.message }); }
  };

  return html`<form class="form" data-c="azul" onSubmit=${submit}>
    ${lost ? html`<p class="note" data-c="amarelo"><span>O acesso venceu neste aparelho. Entre de novo e o Habit envia o que ficou esperando.</span></p>`
    : html`<${Segmented} value=${mode} onChange=${(m) => { setMode(m); setState({}); }} options=${[['criar', tr('Criar conta')], ['entrar', tr('Já tenho conta')]]} />`}
    <${Text} label="Email" type="email" name="email" required=${true} readonly=${Boolean(lost)} value=${email} onChange=${setEmail} autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="voce@exemplo.com" />
    <div class="field">
      <${Text} key=${mode} label="Senha" type=${seen ? 'text' : 'password'} name="password" required=${true} value=${password} onChange=${setPassword} autocomplete=${create ? 'new-password' : 'current-password'} autocapitalize="off" spellcheck="false" hint=${create ? tr('Pelo menos 8 caracteres.') : ''} />
      <div class="row"><button type="button" class="textbtn" aria-pressed=${String(seen)} onClick=${() => setSeen(!seen)}>${seen ? tr('Esconder senha') : tr('Mostrar senha')}</button>
        ${!create && html`<button type="button" class="textbtn" disabled=${Boolean(state.busy)} onClick=${forgot}>Esqueci a senha</button>`}</div>
    </div>
    ${here > 0 && (create ? html`<p class="small">O que já está neste aparelho vai junto para a conta.</p>`
    : html`<${Switch} label="Juntar o que já está neste aparelho" checked=${join} onChange=${setJoin} hint=${join ? tr`${num(here)} ${here === 1 ? tr('registro daqui vai') : tr('registros daqui vão')} para a conta.` : tr('O que está aqui será apagado, e ficam só os dados da conta.')} />`)}
    ${state.error && html`<p class="note" data-c="vermelho" role="alert"><span>${state.error}</span></p>`}
    ${state.info && html`<p class="note" data-c="verde" role="status"><span>${state.info}</span></p>`}
    <div class="row"><button class="btn" disabled=${Boolean(state.busy)}>${create ? tr('Criar conta') : tr('Entrar')}</button>
      ${state.busy && html`<span class="row" role="status"><span class="spin"></span><span>${state.busy}</span></span>`}
      ${lost && html`<button type="button" class="textbtn" onClick=${quit}>Sair desta conta</button>`}</div>
    ${create && html`<p class="small mute">Os registros ficam no banco de dados deste site, separados por conta. Quem cuida do site tem acesso a esse banco.</p>`}
  </form>`;
}

async function quit() {
  if (!await confirmBox({ title: tr('Sair da conta?'), text: tr('Seus registros e as chaves de IA saem deste aparelho. Na conta, continua tudo salvo para quando você voltar.'), confirm: tr('Sair da conta') })) return;
  const left = await leave();
  if (left && await confirmBox({ title: tr('Ainda falta salvar'), text: tr`${left === 1 ? tr('Uma mudança feita aqui ainda não chegou') : tr`${num(left)} mudanças feitas aqui ainda não chegaram`} à conta. Se sair agora, ${left === 1 ? tr('ela se perde') : tr('elas se perdem')}. O melhor é tentar de novo mais tarde.`, confirm: tr('Sair e perder') })) await leave({ force: true });
}

// ---------- dentro da conta ----------

function ago(date, now) {
  const minutes = Math.floor((now - date) / 60000);
  if (minutes < 1) return tr('agora há pouco');
  if (minutes < 60) return tr`há ${minutes} ${minutes === 1 ? tr('minuto') : tr('minutos')}`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? tr`há ${hours} ${hours === 1 ? tr('hora') : tr('horas')}` : tr`há ${Math.floor(hours / 24)} ${hours < 48 ? tr('dia') : tr('dias')}`;
}

function useCloud() {
  const [, redraw] = useReducer((n) => n + 1, 0);
  useEffect(() => onCloud(redraw), []);
  const { busy, error, offline } = cloudStatus();
  if (offline) return { color: 'amarelo', title: tr('Sem internet'), text: tr('Continue usando. O que você fizer sobe para a conta quando a internet voltar.') };
  if (error) return { color: 'vermelho', title: tr('Não salvou na conta'), text: tr`${error} O que você fez continua guardado neste aparelho.` };
  return { color: 'verde', title: busy ? tr('Salvando') : tr('Tudo salvo'), busy };
}

function Signed({ me }) {
  const now = useNow(30000);
  const state = useCloud();
  const [erasing, setErasing] = useState(false);
  const change = async () => {
    if (!await confirmBox({ title: tr('Trocar a senha?'), text: tr`Mandamos um link para ${me.email}. Depois da troca, é preciso entrar de novo nos seus aparelhos.`, confirm: tr('Mandar o link') })) return;
    try { await sendReset(me.email); toast(tr('Link enviado. Olhe também a caixa de spam.')); } catch (error) { toast(error.message); }
  };
  return html`
    <${Panel} color=${state.color} solid=${true} title=${me.email}>
      <p class="big">${state.title}</p>
      <p role="status">${state.text || tr`Última vez ${ago(me.at, now)}. Acontece sozinho, pouco depois de cada mudança.`}</p>
      <div class="row"><button class="btn" disabled=${state.busy} onClick=${syncNow}>Salvar agora</button></div>
    <//>
    <${Panel} plain=${true} title="Usar em outro aparelho">
      <p>${isLocal() ? tr('Este endereço só existe neste PC. Publique o Habit no GitHub Pages, abra no celular e entre com o mesmo email e senha.') : tr('Abra este mesmo endereço no outro aparelho, toque em Já tenho conta e entre com o mesmo email e senha.')}</p>
      ${!isLocal() && html`<p class="pair-code">${location.origin}${location.pathname}</p>`}
    <//>
    <${Panel} plain=${true} title="Acesso">
      <div class="row"><button class="btn line" onClick=${change}>Trocar a senha</button><button class="btn line" onClick=${quit}>Sair da conta</button></div>
      <div><button class="textbtn" data-c="vermelho" onClick=${() => setErasing(true)}>Excluir a conta e todos os dados</button></div>
    <//>
    ${erasing && html`<${Erase} me=${me} onClose=${() => setErasing(false)} />`}`;
}

function Erase({ me, onClose }) {
  const [password, setPassword] = useState('');
  const [state, setState] = useState({});
  const erase = async (event) => {
    event.preventDefault();
    setState({ busy: true });
    try { await eraseAccount(password); } catch (error) { setState({ error: error.message }); }
  };
  return html`<${Sheet} title="Excluir a conta" color="vermelho" onClose=${onClose}>
    <form class="form" onSubmit=${erase}>
      <p>Tudo o que está na conta ${me.email} e neste aparelho será apagado: tarefas, treinos, projetos, foguinhos, medidas e conversas. Não dá para desfazer.</p>
      <p>Se quiser guardar uma cópia, feche aqui e baixe um backup em Ajustes.</p>
      <${Text} label="Confirme com a sua senha" type="password" required=${true} value=${password} onChange=${setPassword} autocomplete="current-password" />
      ${state.error && html`<p class="note" role="alert"><span>${state.error}</span></p>`}
      <div class="row"><button class="btn" disabled=${!password || state.busy}>${state.busy ? tr('Apagando') : tr('Excluir para sempre')}</button></div>
    </form>
  <//>`;
}

/** Cartão no alto de Ajustes. */
export function AccountCard() {
  const me = account();
  const state = useCloud();
  if (me && !me.lost) {
    return html`<${Panel} color=${state.color} icon="nuvem" title=${me.email} note=${state.title}>
      ${state.text && html`<p>${state.text}</p>`}
      <div><a class="btn line" href=${link('ajustes', 'conta')}>Ver a conta</a></div>
    <//>`;
  }
  return html`<${Panel} color=${me ? 'amarelo' : 'azul'} icon="nuvem" title=${me ? tr('Entre de novo') : tr('Salve tudo numa conta')}>
    <p>${me ? tr`O acesso de ${me.email} venceu neste aparelho. O que você fizer espera aqui até entrar.` : tr('Com email e senha, o PC e o celular mostram a mesma coisa, e nada se perde se você trocar de aparelho.')}</p>
    <div><a class="btn" href=${link('ajustes', 'conta')}>${me ? tr('Entrar') : tr('Criar conta ou entrar')}</a></div>
  <//>`;
}

const What = () => html`<${Panel} color="azul" title="O que vai para a conta">
  <p>Tarefas, treinos com as fotos, projetos, foguinhos, comida, água, sono, medidas e conversas.</p>
  <p>Ficam só em cada aparelho: as chaves de IA e os vídeos que você gravou. Vídeo do YouTube aparece em todos.</p>
  <p>O Habit continua abrindo sem internet. As mudanças esperam no aparelho e sobem depois.</p>
<//>`;

// ---------- ligar o banco (quem cuida do site) ----------

function Setup() {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(await (await fetch('firestore.rules')).text());
      toast(tr('Regras copiadas'));
    } catch { toast(tr('Não consegui copiar. Abra o arquivo firestore.rules e copie de lá.')); }
  };
  if (!isLocal()) return html`<p class="note"><span>Este site ainda não tem um banco de dados ligado. Enquanto isso, tudo fica guardado neste aparelho, e dá para levar por backup.</span></p>`;
  return html`<div class="form" data-c="azul">
    <p class="note" data-c="amarelo"><span><b>Falta ligar o banco de dados.</b> É uma vez só, e usa o plano grátis do Firebase, do Google.</span></p>
    <ol class="howto">
      <li><span>Abra o <a href="https://console.firebase.google.com" target="_blank" rel="noreferrer">console do Firebase</a>, entre com a sua conta do Google e crie um projeto.</span></li>
      <li><span>Em <b>Authentication</b>, aba <b>Sign-in method</b>, ligue <b>Email/Password</b>.</span></li>
      <li><span>Em <b>Firestore</b>, crie o banco em modo de produção. O local <b>southamerica-east1</b> fica em São Paulo.</span></li>
      <li><span>Na aba <b>Rules</b> do Firestore, apague o que houver, cole as regras do Habit e publique. <button type="button" class="textbtn" onClick=${copy}>Copiar regras</button></span></li>
      <li><span>Na engrenagem, em <b>Project settings</b>, crie um app da Web e copie o bloco <b>firebaseConfig</b>.</span></li>
      <li><span>Abra o arquivo <b>js/config.js</b> no Bloco de Notas, cole no lugar do bloco vazio, salve e recarregue esta página.</span></li>
    </ol>
  </div>`;
}
