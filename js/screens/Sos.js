// "Estou quase cedendo": quinze minutos para atravessar a vontade, que sobe e desce como uma onda,
// com respiração, os motivos da própria pessoa, conversa e contatos de ajuda de verdade.

import { tr } from '../i18n.js';
import { html, cls, useEffect, useNow, useRef, useState } from '../ui.js';
import { get, patch } from '../store.js';
import { link } from '../router.js';
import { quitStatus } from '../domain/streaks.js';
import { aiInfo, aiSettings, saveAi, supportChat } from '../ai/index.js';
import { EMERGENCY, supportFor, TALK } from '../ai/support.js';
import { Page } from '../components/Shell.js';
import { Panel } from '../components/Panel.js';
import { Icon } from '../components/Icon.js';
import { Flame } from '../components/Flame.js';
import { Text } from '../components/Form.js';
import { flameTint, RelapseSheet } from '../components/Streak.js';

const TOTAL = 15 * 60;
const FEELINGS = [tr('Estou com ansiedade'), tr('É tédio'), tr('Me ofereceram'), tr('Seria só uma vez'), tr('Não aguento mais')];

export default function Sos({ route }) {
  const streak = get('streaks', route.id);
  const [won, setWon] = useState(false);
  const [relapse, setRelapse] = useState(false);

  // O tempo continua de onde estava se a pessoa sair e voltar em menos de meia hora.
  useEffect(() => {
    if (streak && !(Date.now() - new Date(streak.urgeAt || 0) < 30 * 60000)) patch('streaks', streak.id, { urgeAt: new Date().toISOString() });
  }, [route.id]);

  if (!streak) return html`<${Page} title="Esse foguinho não existe mais" back=${[link('foguinhos'), tr('Foguinhos')]} />`;
  if (won) return html`<${Won} streak=${streak} />`;

  const win = () => {
    patch('streaks', streak.id, { urges: [...(streak.urges || []), { at: new Date().toISOString(), won: true }], urgeAt: null });
    setWon(true);
  };

  return html`<${Page} title="Espere a onda passar" back=${[link('foguinhos', streak.id), tr('Sair')]} side=${html`<${Talk} streak=${streak} /><${Help} streak=${streak} />`}>
    <${Wave} streak=${streak} onWin=${win} onRelapse=${() => setRelapse(true)} />
    ${streak.reasons && html`<${Panel} color="rosa" title="Você escreveu"><blockquote class="lead">${streak.reasons}</blockquote><//>`}
    <div class="pair"><${Breath} /><${Acts} streak=${streak} /></div>
    ${relapse && html`<${RelapseSheet} streak=${streak} onClose=${() => setRelapse(false)} onDone=${() => { location.hash = link('foguinhos', streak.id); }} />`}
  <//>`;
}

// ---------- a onda ----------

/** Força da vontade ao longo do tempo, de 0 a 1: já começa alta, chega no pico e baixa. */
const urge = (t) => Math.exp(-(((t - 0.25) / (t < 0.25 ? 0.32 : 0.36)) ** 2));
const SHAPE = `M0,100 L${Array.from({ length: 81 }, (_, i) => `${i * 1.25},${(98 - urge(i / 80) * 94).toFixed(2)}`).join(' L')} L100,100 Z`;

function Wave({ streak, onWin, onRelapse }) {
  const now = useNow(1000);
  const passed = Math.min(1, Math.max(0, (now - new Date(streak.urgeAt || now)) / 1000 / TOTAL));
  const left = Math.ceil(TOTAL * (1 - passed));
  const { level } = quitStatus(streak, now);
  return html`<${Panel} color="violeta" solid=${true} class="wave-panel">
    <p class="huge" role="timer" aria-label=${left ? tr`Faltam ${Math.ceil(left / 60)} minutos` : tr('Os 15 minutos acabaram')}>${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</p>
    <p class="lead">${left ? tr('A vontade sobe, chega no pico e desce sozinha. Você não precisa aguentar para sempre, só até ela baixar.') : tr('Os 15 minutos acabaram e você continua aqui. Como está a vontade agora?')}</p>
    <div class="wave" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d=${SHAPE} /><path class="wave-past" d=${SHAPE} style=${`clip-path:inset(0 ${100 - passed * 100}% 0 0)`} /></svg>
      <span style=${`left:${4 + passed * 92}%;top:${98 - urge(0.04 + passed * 0.92) * 94}%`}><${Flame} level=${level} size=${78} tight=${true} /></span>
    </div>
    <div class="row"><button class="btn" onClick=${onWin}>Passou, eu venci</button><button class="btn line" onClick=${onRelapse}>Eu cedi</button></div>
  <//>`;
}

// ---------- o que fazer ----------

/** Quatro segundos puxando, seis soltando: soltar mais devagar do que puxar acalma o corpo. */
function Breath() {
  const [on, setOn] = useState(false);
  const [pull, setPull] = useState(true);
  useEffect(() => {
    if (!on) return undefined;
    const id = setTimeout(() => setPull(!pull), pull ? 4000 : 6000);
    return () => clearTimeout(id);
  }, [on, pull]);
  return html`<${Panel} color="ciano" title="Respire junto">
    <button class=${cls('breath', on && (pull ? 'is-in' : 'is-out'))} aria-label=${on ? tr('Parar respiração guiada') : tr('Começar respiração guiada')} onClick=${() => { setOn(!on); setPull(true); }}><i></i></button>
    <p class="breath-text" aria-live="polite">${!on ? tr('Toque no círculo e siga o tamanho dele por um minuto.') : pull ? tr('Puxe o ar pelo nariz') : tr('Solte bem devagar pela boca')}</p>
  <//>`;
}

function Acts({ streak }) {
  const { acts } = supportFor(streak);
  const worked = [...new Set(streak.worked || [])].reverse();
  const [at, setAt] = useState(0);
  return html`<${Panel} color="amarelo" title="Faça isto agora" class="acts">
    <p class="big" aria-live="polite">${acts[at % acts.length]}</p>
    ${worked.length > 0 && html`<p class="small">Da outra vez ajudou: ${worked.slice(0, 3).join('; ')}.</p>`}
    <div><button class="btn line" onClick=${() => setAt(at + 1)}>Outra ideia</button></div>
  <//>`;
}

// ---------- conversa e ajuda ----------

function Talk({ streak }) {
  const [messages, setMessages] = useState([{ role: 'assistant', content: tr('Estou aqui. O que está acontecendo agora?') }]);
  const [text, setText] = useState('');
  const [writing, setWriting] = useState(null);
  const list = useRef(null);
  const abort = useRef(null);
  const info = aiInfo();
  useEffect(() => () => abort.current?.abort(), []);
  // Rola só a conversa, para a tela não pular enquanto a pessoa faz outra coisa.
  useEffect(() => { list.current.scrollTop = list.current.scrollHeight; }, [messages.length, writing]);

  const send = async (content) => {
    if (!content.trim() || writing != null) return;
    const all = [...messages, { role: 'user', content: content.trim() }];
    setMessages(all);
    setText('');
    setWriting('');
    abort.current = new AbortController();
    // A primeira fala é do app. A conversa enviada à IA precisa começar pela pessoa.
    const answer = await supportChat({ streak, messages: all.slice(1), onText: setWriting, signal: abort.current.signal });
    setWriting(null);
    setMessages([...all, { role: 'assistant', content: answer.text, crisis: answer.crisis }]);
  };

  return html`<${Panel} plain=${true} title="Converse comigo">
    <ol class="chat chat-box" aria-live="polite" ref=${list}>
      ${messages.map((m, i) => html`<li key=${i} class=${cls('bubble', m.role === 'user' && 'is-mine')} data-c=${m.crisis ? 'vermelho' : null}>${m.content}${m.crisis && html`<${CrisisCalls} />`}</li>`)}
      ${writing != null && html`<li class="bubble">${writing || html`<span class="spin"></span>`}</li>`}
    </ol>
    ${messages.length === 1 && html`<div class="chips">${FEELINGS.map((f) => html`<button class="chip" key=${f} onClick=${() => send(f)}>${f}</button>`)}</div>`}
    <form class="quick" onSubmit=${(e) => { e.preventDefault(); send(text); }}>
      <label><span class="sr">Sua mensagem</span><input class="input" value=${text} onInput=${(e) => setText(e.target.value)} placeholder="Escreva o que está sentindo" autocomplete="off" enterkeyhint="send" /></label>
      <button class="send" aria-label="Enviar" disabled=${!text.trim() || writing != null}><${Icon} name="enviar" /></button>
    </form>
    ${info.big && !aiSettings().shareQuit && html`<div class="note" data-c="ciano"><p class="small">Estas respostas são do próprio Habit. Se quiser, ${info.name} pode conversar com você aqui. Para isso, ela recebe o nome do vício, há quanto tempo você parou e os motivos que você escreveu.</p>
      <button class="btn line small" onClick=${() => saveAi({ shareQuit: true })}>Permitir</button></div>`}
  <//>`;
}

const digits = (phone) => phone.replace(/[^\d+]/g, '');

export const CrisisCalls = () => html`<span class="row">
  ${TALK.phone ? html`<a class="btn small" href=${`tel:${digits(TALK.phone)}`}><${Icon} name="telefone" size=${20} />Ligar ${TALK.phone}</a>` : html`<a class="btn small" href=${TALK.url} target="_blank" rel="noreferrer">${TALK.name}</a>`}
  ${EMERGENCY.phone && html`<a class="btn small line" href=${`tel:${digits(EMERGENCY.phone)}`}>Ligar ${EMERGENCY.phone}</a>`}</span>`;

function Help({ streak }) {
  const { help, warning } = supportFor(streak);
  const friend = streak.contato?.phone ? [{ name: streak.contato.name || tr('Sua pessoa de confiança'), phone: streak.contato.phone, text: tr('A pessoa que você escolheu para estes momentos.') }] : [];
  return html`<${Panel} color="verde" icon="telefone" title="Falar com alguém">
    <ul class="list">${[...friend, ...help, EMERGENCY].map((h) => html`<li key=${h.name}><div class="item">
      <span class="grow"><b class="strong">${h.name}</b><span class="small" style="display:block">${h.text}</span></span>
      ${h.phone ? html`<a class="btn small" href=${`tel:${digits(h.phone)}`}>${digits(h.phone).length > 6 ? tr('Ligar') : tr`Ligar ${h.phone}`}</a>` : h.url && html`<a class="btn line small" href=${h.url} target="_blank" rel="noreferrer">Abrir site</a>`}
    </div></li>`)}</ul>
    ${warning && html`<p class="small">${warning}</p>`}
  <//>`;
}

// ---------- venceu ----------

function Won({ streak }) {
  const [text, setText] = useState('');
  const status = quitStatus(streak);
  const keep = (e) => {
    e.preventDefault();
    if (text.trim()) patch('streaks', streak.id, { worked: [...(streak.worked || []), text.trim()].slice(-12) });
    location.hash = link('foguinhos', streak.id);
  };
  return html`<main class="sos-won" id="conteudo" tabindex="-1" ...${flameTint(status.level)}>
    <${Flame} level=${status.level} size=${Math.min(280, innerHeight * 0.34)} />
    <h1 class="huge">Você venceu esta</h1>
    <p class="lead measure">${status.resisted === 1 ? tr('Foi a primeira vontade que você venceu aqui') : tr`Já são ${status.resisted} vontades vencidas`}, e cada uma deixa a próxima mais fraca. Você ganhou 15 pontos.</p>
    <form onSubmit=${keep}>
      <${Text} label="O que te ajudou desta vez" value=${text} onChange=${setText} placeholder="Saí para andar e liguei para alguém" hint="Opcional. O Habit te lembra disso na próxima." maxlength="90" />
      <button class="btn wide">${text.trim() ? tr('Guardar e voltar') : tr('Voltar ao foguinho')}</button>
    </form>
  </main>`;
}
