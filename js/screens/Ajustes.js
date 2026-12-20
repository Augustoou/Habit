// Ajustes: perfil, o que acompanhar, limite do dia, aparência, avisos, dados e instalação.

import { tr } from '../i18n.js';
import { html, confirmBox, num, toast, useEffect, useReducer, useState } from '../ui.js';
import { db, profile, reset, saveProfile } from '../store.js';
import { link } from '../router.js';
import { TRACKS } from '../colors.js';
import { duration, today } from '../domain/dates.js';
import { capacity } from '../domain/energy.js';
import { THEMES } from '../theme.js';
import { aiInfo } from '../ai/index.js';
import { askPermission, canNotify } from '../services/reminders.js';
import { signal, unlockSound } from '../services/sound.js';
import { downloadBackup, restoreBackup } from '../services/backup.js';
import { account } from '../services/account.js';
import { install, installState, isLocal, onInstall } from '../services/install.js';
import { Page } from '../components/Shell.js';
import { Panel, Tile } from '../components/Panel.js';
import { LangField } from '../components/Lang.js';
import { Choices, FileButton, Stepper, Switch, Text, WeekHours } from '../components/Form.js';
import AjustesIA from './AjustesIA.js';
import Conta, { AccountCard } from './Conta.js';

export default function Ajustes({ route }) {
  if (route.id === 'ia') return html`<${AjustesIA} start=${route.extra} />`;
  if (route.id === 'conta') return html`<${Conta} />`;
  return html`<${Page} title="Ajustes" icon=${html`<${Tile} icon="ajustes" size=${46} />`} side=${html`<${Assistant} /><${Phone} /><${Data} />`}>
    <${AccountCard} />
    <${You} />
    <${Limit} />
    <${Look} />
    <${Alerts} />
  <//>`;
}

function You() {
  const me = profile();
  return html`<${Panel} color="violeta" plain=${true} title="Você">
    <${Text} label="Como você quer ser chamado" value=${me.name} maxlength="40" onChange=${(name) => saveProfile({ name })} />
    <${Choices} label="O que você acompanha" multi=${true} options=${TRACKS} value=${me.areas || TRACKS.map((t) => t.key)} onChange=${(areas) => saveProfile({ areas })}
      hint="O que você desligar some do menu, mas os registros continuam guardados." />
    <p class="small mute">Peso, altura e objetivo ficam em <a href=${link('corpo')}>Corpo</a>. Hora de acordar e meta de sono, em <a href=${link('sono')}>Sono</a>.</p>
  <//>`;
}

/** O limite é o coração do app, por isso a conta aparece aberta. */
function Limit() {
  const me = profile();
  const cap = capacity(today(), db(), me);
  const manual = me.capacityHours != null;
  return html`<${Panel} color="violeta" title="Limite do dia">
    <p><b class="big ink-c">${duration(cap.minutes)}</b> <span class="strong">de esforço cabem hoje${cap.reasons.length ? tr`, contando ${cap.reasons.join(tr(' e '))}` : ''}</span></p>
    <p>Passou disso, o Habit não deixa marcar mais nada e sugere outro dia.</p>
    ${!manual && html`<${WeekHours} label="Horas ocupadas com escola ou trabalho" value=${me.fixedHours} onChange=${(fixedHours) => saveProfile({ fixedHours })}
      hint="Cada hora de aula ou trabalho tira 45 minutos do limite. Noite mal dormida e três dias cheios seguidos também diminuem." />`}
    <${Switch} label="Definir o limite eu mesmo" checked=${manual} onChange=${(on) => saveProfile({ capacityHours: on ? 8 : null })} />
    ${manual && html`<${Stepper} label="Esforço por dia" value=${me.capacityHours} step=${0.5} min=${2} max=${14} format=${(h) => duration(h * 60)} onChange=${(capacityHours) => saveProfile({ capacityHours })}
      hint=${me.capacityHours > 10 ? tr('Mais de 10 horas de esforço por dia costuma cobrar a conta em poucas semanas.') : tr('Uma hora de tarefa pesada gasta 1h24 do limite. Uma leve gasta 36 minutos.')} />`}
  <//>`;
}

function Look() {
  const art = (id) => html`<span class="look" data-look=${id} aria-hidden="true"><i data-c="violeta"></i><i data-c="laranja"></i><i data-c="verde"></i></span>`;
  return html`<${Panel} plain=${true} title="Aparência">
    <${Choices} value=${profile().theme} onChange=${(theme) => saveProfile({ theme })} options=${Object.entries(THEMES).map(([key, title]) => ({ key, title, art: art(key), color: 'violeta' }))} />
    <${LangField} hint="Vale só para este aparelho. O que você já escreveu continua como está." />
  <//>`;
}

function Alerts() {
  const me = profile();
  const turn = async (on) => {
    if (on && !await askPermission()) { toast(tr('O navegador bloqueou os avisos. Libere as notificações deste site e tente de novo.')); return; }
    saveProfile({ reminders: on });
  };
  return html`<${Panel} plain=${true} title="Avisos">
    ${canNotify() ? html`<${Switch} label="Avisar na hora das tarefas" checked=${me.reminders && Notification.permission === 'granted'} onChange=${turn}
      hint="Também avisa a hora de dormir e, às 20h, o foguinho que falta. Só funciona com o Habit aberto, mesmo em segundo plano." />`
    : html`<p>Este navegador não mostra avisos. No iPhone, instale o Habit na tela de início primeiro.</p>`}
    <${Switch} label="Som no fim do descanso" checked=${me.sound} onChange=${(sound) => { saveProfile({ sound }); if (sound) { unlockSound(); setTimeout(() => signal('fim'), 120); } }} />
  <//>`;
}

// ---------- coluna do lado ----------

function Assistant() {
  const info = aiInfo();
  const basic = info.mode === 'basico';
  return html`<${Panel} color="ciano" solid=${true} icon="conversa" title="Quem responde">
    <p class="big">${info.name}</p>
    <p>${basic ? tr('Responde sobre o seu dia, sem internet. Para conversar sobre qualquer assunto, ligue uma IA. Tem opção grátis no próprio aparelho e na nuvem.') : tr('Conversa, divide projetos em etapas e comenta seus resultados.')}</p>
    <div><a class="btn" href=${link('ajustes', 'ia')}>${basic ? tr('Escolher uma IA') : tr('Trocar de IA')}</a></div>
  <//>`;
}

function Phone() {
  const [, redraw] = useReducer((n) => n + 1, 0);
  useEffect(() => onInstall(redraw), []);
  const state = installState();
  const text = {
    instalado: tr('O Habit está instalado neste aparelho e abre sem internet.'),
    pronto: tr('Vira um aplicativo com ícone próprio, abre em tela cheia e funciona sem internet.'),
    iphone: tr('No Safari, toque em Compartilhar e depois em Adicionar à Tela de Início.'),
    manual: tr('No Chrome do celular, abra o menu e toque em Adicionar à tela inicial e depois em Instalar. No PC, o ícone de instalar fica no fim da barra de endereço.'),
  }[state];
  return html`<${Panel} color="verde" icon="celular" title="Aplicativo">
    <p>${text}</p>
    ${isLocal() && html`<p>Para usar no celular, publique o Habit no GitHub Pages. O passo a passo está no README.</p>`}
    ${state === 'pronto' && html`<div><button class="btn" onClick=${install}>Instalar aplicativo</button></div>`}
  <//>`;
}

function Data() {
  const [busy, setBusy] = useState('');
  const save = async () => {
    setBusy(tr('Juntando os dados'));
    try { await downloadBackup(); toast(tr('Backup baixado')); } catch { toast(tr('Não consegui criar o backup.')); }
    setBusy('');
  };
  const load = async (file) => {
    setBusy(tr('Lendo o backup'));
    try {
      const { count, media } = await restoreBackup(file);
      toast(count || media ? tr`${num(count)} registros restaurados` : tr('Tudo o que está no backup já estava aqui'));
    } catch (error) { toast(error.message); }
    setBusy('');
  };
  const erase = async () => {
    if (await confirmBox({ title: tr('Apagar tudo?'), text: tr('Tarefas, treinos, projetos, foguinhos e medidas somem deste aparelho e não dá para desfazer. Baixe um backup antes se tiver dúvida.'), confirm: tr('Apagar tudo') })) reset();
  };
  return html`<${Panel} color="azul" plain=${true} title="Seus dados">
    <p>${account() ? tr('Tudo fica guardado neste aparelho e na sua conta. O backup é uma cópia extra, com os vídeos que você gravou.')
      : tr('Tudo fica guardado só neste aparelho. Se você limpar os dados do navegador, eles somem, então entre numa conta ou baixe um backup de vez em quando.')}</p>
    <div class="row">
      <button class="btn" disabled=${busy} onClick=${save}>Baixar backup</button>
      <${FileButton} accept=".json,application/json" onFile=${load}>Restaurar<//>
    </div>
    ${busy && html`<div class="row" role="status"><span class="spin"></span><span>${busy}</span></div>`}
    ${!account() && html`<div><button class="textbtn" data-c="vermelho" onClick=${erase}>Apagar todos os dados</button></div>`}
    <p class="small mute">Habit 1.0. Valores dos alimentos: tabela TACO, da Unicamp.</p>
  <//>`;
}
