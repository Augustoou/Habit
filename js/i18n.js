// Idioma do app. O código é escrito em português, e o texto em português é a chave da tradução.
//
//   tr('Salvar')                      texto solto
//   tr`Faltam ${n} tarefas`           texto com valores (chave: 'Faltam {0} tarefas')
//   html`<b>Salvar</b>`               os textos fixos do html são traduzidos sozinhos, em ui.js
//
// Só entra na tradução o que está escrito no código. O que a pessoa digita nunca é alterado.
// O idioma é escolhido antes de qualquer tela abrir, por isso trocar recarrega a página.

const KEY = 'habit-lang';

export const LANGS = { auto: null, pt: 'Português', en: 'English' };

const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const first = (navigator.languages?.[0] || navigator.language || 'pt-BR');

/** 'auto', 'pt' ou 'en': o que a pessoa escolheu neste aparelho. */
export const langChoice = saved() in LANGS && saved() ? saved() : 'auto';

/** O idioma do aparelho. Quem não usa português recebe a versão em inglês. */
export const deviceLang = /^pt\b/i.test(first) ? 'pt' : 'en';

// Os testes fixam o idioma com <html data-lang>.
export const lang = document.documentElement.dataset.lang || (langChoice === 'auto' ? deviceLang : langChoice);
export const locale = lang === 'pt' ? 'pt-BR' : 'en-US';

export function setLang(choice) {
  try { if (choice === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, choice); } catch { /* sem armazenamento, vale o idioma do aparelho */ }
  location.reload();
}

const pack = lang === 'en' ? await import('./en.js').catch(() => null) : null;
const words = new Map(Object.entries(pack?.default || {}));

/** Outros nomes em inglês de um alimento ou exercício, para a busca. */
export const aliases = (name) => pack?.ALIASES[name]?.split('|') || [];

const fill = (text, values) => text.replace(/\{(\d+)\}/g, (_, i) => values[i]);
const keys = new WeakMap();
const keyOf = (strings) => {
  if (!keys.has(strings)) keys.set(strings, strings.reduce((key, part, i) => `${key}{${i - 1}}${part}`));
  return keys.get(strings);
};

export function tr(text, ...values) {
  if (typeof text === 'string') return words.get(text) ?? text;
  if (!Array.isArray(text)) return text;
  const found = words.size ? words.get(keyOf(text)) : undefined;
  return found === undefined ? text.reduce((all, part, i) => all + values[i - 1] + part) : fill(found, values);
}

// ---------- textos dentro do html ----------

const HOLE = '\u0001';
const SKIP = /^(?:class|key|id|type|name|href|data-.*|style|rel|target|role|for|icon|color|viewBox|d|fill|stroke.*|accept|capture|autocomplete|inputmode|enterkeyhint|kind|value|src|width|height|x|y|min|max|step|rows|text-anchor|preserveAspectRatio|aria-(?:live|hidden|current|modal))$/;

/** Traduz os trechos fixos de um html`...`. Devolve { strings, order }: os textos novos e de onde vem cada valor. */
export function translateHtml(strings) {
  let hole = 0;
  const text = (run) => {
    const start = hole;
    let n = 0;
    const key = run.trim().replace(/\u0001/g, () => `{${n++}}`).replace(/\s+/g, ' ');
    hole += n;
    const found = words.get(key);
    if (found === undefined) { let at = start; return run.replace(/\u0001/g, () => `${HOLE}${at++}${HOLE}`); }
    return run.match(/^\s*/)[0] + found.replace(/\{(\d+)\}/g, (_, i) => `${HOLE}${start + +i}${HOLE}`) + run.match(/\s*$/)[0];
  };
  const out = strings.join(HOLE).replace(/<[^<>]*>|[^<>]+/g, (run) => {
    if (run[0] !== '<') return text(run);
    return run.replace(/(\s)([\w-]+)="([^"]*)"|\u0001/g, (all, space, name, value) => {
      if (all === HOLE) return `${HOLE}${hole++}${HOLE}`;
      if (!SKIP.test(name)) return `${space}${name}="${text(value)}"`;
      return all.replace(/\u0001/g, () => `${HOLE}${hole++}${HOLE}`);
    });
  });
  const parts = out.split(HOLE);
  return { strings: parts.filter((_, i) => i % 2 === 0), order: parts.filter((_, i) => i % 2).map(Number) };
}

// ---------- país, só para os telefones de ajuda ----------

const ZONES = [
  ['BR', /^America\/(?:Sao_Paulo|Bahia|Fortaleza|Recife|Belem|Manaus|Cuiaba|Campo_Grande|Porto_Velho|Boa_Vista|Rio_Branco|Maceio|Araguaina|Santarem|Noronha|Eirunepe)$/],
  ['US', /^America\/(?:New_York|Detroit|Chicago|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Nome|Adak|Metlakatla|Yakutat|Menominee|Louisville|Indianapolis|Indiana\/.+|Kentucky\/.+|North_Dakota\/.+)$|^Pacific\/Honolulu$/],
  ['CA', /^America\/(?:Toronto|Montreal|Vancouver|Edmonton|Winnipeg|Halifax|Regina|St_Johns|Moncton|Whitehorse|Yellowknife|Iqaluit)$/],
  ['GB', /^Europe\/(?:London|Belfast)$/], ['IE', /^Europe\/Dublin$/], ['AU', /^Australia\//], ['NZ', /^Pacific\/Auckland$/],
];

/** Vem do fuso do aparelho: muita gente fora dos Estados Unidos usa o sistema em inglês americano. */
export const region = lang === 'pt' ? 'BR' : ZONES.find(([, zone]) => zone.test(Intl.DateTimeFormat().resolvedOptions().timeZone))?.[0] || null;

if (lang === 'en') {
  document.documentElement.lang = 'en';
  document.querySelector('link[rel="manifest"]')?.setAttribute('href', 'manifest.en.webmanifest');
  document.querySelector('meta[name="description"]')?.setAttribute('content', 'Tasks, workouts, projects, sleep, food and streaks in one place, with a daily limit that protects you from burnout.');
} else document.documentElement.lang = 'pt-BR';
