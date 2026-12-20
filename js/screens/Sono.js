// Sono: registro da noite, as últimas duas semanas e a hora de ir para a cama hoje.

import { tr } from '../i18n.js';
import { html, num } from '../ui.js';
import { db, profile, saveProfile } from '../store.js';
import { link } from '../router.js';
import { addDays, dayFrom, duration, relativeDay, today } from '../domain/dates.js';
import { ageOf } from '../domain/body.js';
import { bedtimeFor, recommendedSleep, sleepStats } from '../domain/sleep.js';
import { DayNav, Page } from '../components/Shell.js';
import { Fact, Panel, Tile } from '../components/Panel.js';
import { NightChart } from '../components/Charts.js';
import { SleepPanel } from '../components/Care.js';
import { Stepper, Text } from '../components/Form.js';

export default function Sono({ route }) {
  const date = dayFrom(route.id, today());
  const past = date < today();
  const goal = profile().sleepGoal;
  const stats = sleepStats(db(), goal);

  return html`<${Page} title="Sono" lead=${past ? tr`Noite para ${relativeDay(date)}` : tr('Noite de ontem para hoje')} icon=${html`<${Tile} icon="sono" size=${46} />`} side=${html`<${Bedtime} goal=${goal} />`}
    actions=${html`<${DayNav} prev=${link('sono', addDays(date, -1))} next=${past && link('sono', addDays(date, 1))} now=${past && link('sono')} labels=${[tr('Noite anterior'), tr('Próxima noite')]} />`}>
    <${SleepPanel} key=${date} date=${date} goal=${goal} full=${true} title="Quanto você dormiu" />
    ${stats.average != null && html`<ul class="facts">
      <${Fact} color="indigo" value=${duration(stats.average)} label="de média nos últimos 7 dias" />
      <${Fact} color=${stats.debt > 60 ? 'vermelho' : 'verde'} value=${stats.debt ? duration(stats.debt) : '0'} label="de sono faltando na semana" />
      ${stats.regularity && html`<${Fact} color="violeta" value=${stats.regularity.average} label="é quando você costuma dormir" />`}
    </ul>`}
    <${Panel} plain=${true} title="Últimas duas semanas">
      ${stats.logged ? html`<${NightChart} nights=${stats.nights} label="Horário de dormir e de acordar nas últimas 14 noites" />`
    : html`<p>Registre a primeira noite acima. Cada uma vira uma barra aqui, da hora de deitar até a hora de acordar.</p>`}
      ${stats.average != null && html`<p>${advice(stats)}</p>`}
    <//>
  <//>`;
}

function advice({ debt, regularity }) {
  if (regularity && regularity.deviation > 60) return tr`Seu horário de dormir varia ${num(regularity.deviation)} minutos para mais ou para menos. Deitar sempre perto da mesma hora costuma render mais do que dormir até tarde no fim de semana.`;
  if (debt > 240) return tr('Você está devendo mais de quatro horas de sono na semana. Adiante a hora de deitar em 30 minutos por alguns dias, em vez de tentar pagar tudo numa noite só.');
  if (debt > 60) return tr('Faltou um pouco de sono nesta semana. Uma ou duas noites mais cedo resolvem.');
  return tr('Seu sono está em dia. É ele que segura o limite de esforço no máximo.');
}

/** A que horas apagar a luz hoje, e de onde sai essa conta. */
function Bedtime({ goal }) {
  const me = profile();
  const [low, high] = recommendedSleep(ageOf(me));
  return html`
    <${Panel} title="Hoje, deite às">
      <p class="huge ink-c">${bedtimeFor(me.wake, goal)}</p>
      <p>Assim você acorda às ${me.wake} com ${duration(goal)} de sono, já contando 15 minutos para adormecer.</p>
      <${Text} label="Que horas você acorda" type="time" value=${me.wake} onChange=${(wake) => wake && saveProfile({ wake, bed: bedtimeFor(wake, goal) })} />
      <${Stepper} label="Sua meta de sono" value=${goal} onChange=${(sleepGoal) => saveProfile({ sleepGoal, bed: bedtimeFor(me.wake, sleepGoal) })} step=${15} min=${300} max=${720} format=${duration}
        hint=${tr`Para a sua idade, o recomendado é de ${low} a ${high} horas.${goal / 60 < low ? tr(' Sua meta está abaixo disso.') : ''}`} />
    <//>
    <p class="small mute">Dormir menos de 7 horas encolhe o limite de esforço do dia seguinte. É de propósito.</p>`;
}
