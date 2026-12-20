// Alimentos por 100 g: [nome, outras formas, medidas caseiras em gramas, kcal, proteína, carboidrato, gordura].
// Fonte: Tabela Brasileira de Composição de Alimentos (TACO, NEPA/Unicamp, 4ª edição).
// Os onze últimos não estão prontos na TACO e vêm da USDA ou da média dos rótulos.

import { aliases, lang, tr } from '../i18n.js';
import { plain } from './workouts.js';

const TABLE = [
  ['Arroz branco', 'arroz', { 'escumadeira': 85, 'colher de sopa': 25, 'xícara': 160 }, 128, 2.5, 28.1, 0.2],
  ['Arroz integral', '', { 'escumadeira': 85, 'colher de sopa': 25, 'xícara': 160 }, 124, 2.6, 25.8, 1],
  ['Feijão carioca', 'feijao', { 'concha': 100, 'colher de sopa': 25 }, 76, 4.8, 13.6, 0.5],
  ['Feijão preto', '', { 'concha': 100, 'colher de sopa': 25 }, 77, 4.5, 14, 0.5],
  ['Feijoada', '', { 'concha': 130 }, 117, 8.7, 11.6, 6.5],
  ['Lentilha', '', { 'concha': 100, 'colher de sopa': 25 }, 93, 6.3, 16.3, 0.5],
  ['Baião de dois', 'baiao', { 'escumadeira': 100 }, 136, 6.2, 20.4, 3.2],
  ['Cuscuz de milho', 'cuscuz', { 'fatia': 135 }, 113, 2.2, 25.3, 0.7],
  ['Macarrão à bolonhesa', 'macarronada|espaguete a bolonhesa', { 'prato': 250, 'escumadeira': 110 }, 120, 4.9, 22.5, 0.9],
  ['Macarrão instantâneo', 'miojo|lamen', { 'pacote': 80 }, 436, 8.8, 62.4, 17.2],
  ['Lasanha', '', { 'pedaço': 200 }, 164, 5.8, 32.5, 1.2],
  ['Pão francês', 'pao|pao de sal|cacetinho', { 'unidade': 50 }, 300, 8, 58.6, 3.1],
  ['Pão de forma integral', 'pao integral', { 'fatia': 25 }, 253, 9.4, 49.9, 3.7],
  ['Pão de queijo', '', { 'unidade': 30 }, 363, 5.1, 34.2, 24.6],
  ['Aveia em flocos', 'aveia', { 'colher de sopa': 15 }, 394, 13.9, 66.6, 8.5],
  ['Cereal de milho', 'sucrilhos|cereal|cornflakes', { 'xícara': 30 }, 365, 7.2, 83.8, 1],
  ['Tapioca com manteiga', 'tapioca', { 'unidade': 100 }, 348, 0.1, 63.6, 10.9],
  ['Batata cozida', 'batata|batata inglesa', { 'unidade': 140, 'colher de sopa': 30 }, 52, 1.2, 11.9, 0],
  ['Batata-doce cozida', 'batata doce', { 'unidade': 140, 'colher de sopa': 30 }, 77, 0.6, 18.4, 0.1],
  ['Batata frita', 'fritas', { 'porção': 100 }, 267, 5, 35.6, 13.1],
  ['Mandioca cozida', 'mandioca|aipim|macaxeira', { 'pedaço': 100 }, 125, 0.6, 30.1, 0.3],
  ['Farofa', '', { 'colher de sopa': 15 }, 406, 2.1, 80.3, 9.1],
  ['Nhoque', '', { 'prato': 250 }, 181, 5.9, 36.8, 1.9],
  ['Frango grelhado', 'frango|peito de frango|file de frango', { 'filé': 100 }, 159, 32, 0, 2.5],
  ['Sobrecoxa assada', 'sobrecoxa', { 'unidade': 65 }, 233, 29.2, 0, 12],
  ['Coxa de frango assada', 'coxa de frango', { 'unidade': 55 }, 215, 28.5, 0.1, 10.4],
  ['Frango à milanesa', 'frango empanado', { 'filé': 120 }, 221, 28.5, 7.5, 7.8],
  ['Patinho grelhado', 'patinho|bife|carne|carne vermelha', { 'bife': 100 }, 219, 35.9, 0, 7.3],
  ['Carne moída', '', { 'colher de sopa': 25, 'porção': 100 }, 212, 26.7, 0, 10.9],
  ['Alcatra grelhada', 'alcatra', { 'bife': 100 }, 241, 31.9, 0, 11.6],
  ['Contrafilé grelhado', 'contra file|contrafile', { 'bife': 100 }, 278, 32.4, 0, 15.5],
  ['Picanha grelhada', 'picanha', { 'fatia': 100 }, 289, 26.4, 0, 19.5],
  ['Linguiça de porco', 'linguica|calabresa', { 'gomo': 60 }, 296, 23.2, 0, 21.9],
  ['Linguiça de frango', '', { 'gomo': 60 }, 244, 18.2, 0, 18.4],
  ['Estrogonofe de carne', 'strogonoff de carne', { 'porção': 200 }, 173, 15, 3, 10.8],
  ['Estrogonofe de frango', 'estrogonofe|strogonoff|strogonoff de frango', { 'porção': 200 }, 157, 17.6, 2.6, 8],
  ['Hambúrguer grelhado', 'hamburguer', { 'unidade': 80 }, 210, 13.2, 11.3, 12.4],
  ['Presunto', '', { 'fatia': 15 }, 94, 14.3, 2.1, 2.7],
  ['Mortadela', '', { 'fatia': 15 }, 269, 12, 5.8, 21.6],
  ['Merluza assada', 'merluza|peixe', { 'filé': 120 }, 122, 26.6, 0, 0.9],
  ['Salmão grelhado', 'salmao', { 'filé': 120 }, 243, 26.1, 0, 14.5],
  ['Atum em lata', 'atum', { 'lata': 120, 'colher de sopa': 20 }, 166, 26.2, 0, 6],
  ['Sardinha em lata', 'sardinha', { 'lata': 84, 'unidade': 30 }, 285, 15.9, 0, 24],
  ['Ovo cozido', 'ovo', { 'unidade': 50 }, 146, 13.3, 0.6, 9.5],
  ['Ovo frito', '', { 'unidade': 50 }, 240, 15.6, 1.2, 18.6],
  ['Clara de ovo', 'clara', { 'unidade': 33 }, 59, 13.4, 0, 0.1],
  ['Omelete de queijo', 'omelete', { 'unidade': 120 }, 268, 15.6, 0.4, 22],
  ['Iogurte natural', 'iogurte', { 'pote': 170 }, 51, 4.1, 1.9, 3],
  ['Iogurte de morango', '', { 'pote': 170 }, 70, 2.7, 9.7, 2.3],
  ['Queijo muçarela', 'mussarela|mucarela|queijo', { 'fatia': 20 }, 330, 22.6, 3, 25.2],
  ['Queijo minas frescal', 'queijo minas|queijo branco', { 'fatia': 30 }, 264, 17.4, 3.2, 20.2],
  ['Queijo prato', '', { 'fatia': 20 }, 360, 22.7, 1.9, 29.1],
  ['Ricota', '', { 'fatia': 35 }, 140, 12.6, 3.8, 8.1],
  ['Tofu', '', { 'fatia': 40 }, 64, 6.6, 2.1, 4],
  ['Manteiga', '', { 'colher de chá': 5, 'colher de sopa': 14 }, 726, 0.4, 0.1, 82.4],
  ['Margarina', '', { 'colher de chá': 5, 'colher de sopa': 14 }, 596, 0, 0, 67.4],
  ['Azeite', 'azeite de oliva', { 'colher de sopa': 13, 'fio': 5 }, 884, 0, 0, 100],
  ['Maionese', '', { 'colher de sopa': 15 }, 302, 0.6, 7.9, 30.5],
  ['Banana', 'banana prata', { 'unidade': 70 }, 98, 1.3, 26, 0.1],
  ['Banana-da-terra', 'banana da terra', { 'unidade': 120 }, 128, 1.4, 33.7, 0.2],
  ['Maçã', 'maca', { 'unidade': 130 }, 56, 0.3, 15.2, 0],
  ['Laranja', '', { 'unidade': 140 }, 37, 1, 8.9, 0.1],
  ['Mamão papaia', 'mamao', { 'metade': 150, 'fatia': 100 }, 40, 0.5, 10.4, 0.1],
  ['Manga', '', { 'unidade': 200 }, 51, 0.9, 12.8, 0.2],
  ['Abacate', '', { 'metade': 120, 'colher de sopa': 30 }, 96, 1.2, 6, 8.4],
  ['Abacaxi', '', { 'fatia': 75 }, 48, 0.9, 12.3, 0.1],
  ['Melancia', '', { 'fatia': 200 }, 33, 0.9, 8.1, 0],
  ['Melão', 'melao', { 'fatia': 150 }, 29, 0.7, 7.5, 0],
  ['Uva', 'uvas', { 'cacho pequeno': 100, 'unidade': 8 }, 53, 0.7, 13.6, 0.2],
  ['Morango', 'morangos', { 'unidade': 12, 'xícara': 150 }, 30, 0.9, 6.8, 0.3],
  ['Pera', '', { 'unidade': 130 }, 61, 0.2, 16.1, 0.2],
  ['Kiwi', '', { 'unidade': 75 }, 51, 1.3, 11.5, 0.6],
  ['Tangerina', 'mexerica|bergamota|ponca', { 'unidade': 130 }, 38, 0.8, 9.6, 0.1],
  ['Goiaba', '', { 'unidade': 150 }, 54, 1.1, 13, 0.4],
  ['Açaí com xarope', 'acai', { 'tigela': 300, 'copo': 200 }, 110, 0.7, 21.5, 3.7],
  ['Alface', '', { 'folha': 10, 'prato': 40 }, 11, 1.3, 1.7, 0.2],
  ['Tomate', '', { 'unidade': 100, 'fatia': 15 }, 15, 1.1, 3.1, 0.2],
  ['Cenoura crua', 'cenoura', { 'unidade': 80, 'colher de sopa': 12 }, 34, 1.3, 7.7, 0.2],
  ['Brócolis cozido', 'brocolis', { 'ramo': 30, 'colher de sopa': 15 }, 25, 2.1, 4.4, 0.5],
  ['Couve refogada', 'couve', { 'colher de sopa': 20 }, 90, 1.7, 8.7, 6.6],
  ['Pepino', '', { 'fatia': 6, 'unidade': 150 }, 10, 0.9, 2, 0],
  ['Beterraba cozida', 'beterraba', { 'fatia': 12, 'colher de sopa': 20 }, 32, 1.3, 7.2, 0.1],
  ['Abóbora cozida', 'abobora|jerimum', { 'pedaço': 60, 'colher de sopa': 36 }, 48, 1.4, 10.8, 0.7],
  ['Abobrinha refogada', 'abobrinha', { 'colher de sopa': 30 }, 24, 1.1, 4.2, 0.8],
  ['Milho-verde', 'milho|milho verde', { 'colher de sopa': 24 }, 98, 3.2, 17.1, 2.4],
  ['Legumes no vapor', 'legumes|legumes cozidos|salada de legumes', { 'colher de sopa': 30 }, 35, 2, 7.1, 0.3],
  ['Salada de maionese', '', { 'colher de sopa': 30 }, 96, 1.1, 8.9, 7],
  ['Amendoim', '', { 'punhado': 30 }, 606, 22.5, 18.7, 54],
  ['Castanha-de-caju', 'castanha de caju|castanha', { 'punhado': 30, 'unidade': 2.5 }, 570, 18.5, 29.1, 46.3],
  ['Castanha-do-pará', 'castanha do para|castanha do brasil', { 'unidade': 4 }, 643, 14.5, 15.1, 63.5],
  ['Nozes', 'noz', { 'unidade': 5, 'punhado': 30 }, 620, 14, 18.4, 59.4],
  ['Paçoca', 'pacoca', { 'unidade': 22 }, 487, 16, 52.4, 26.1],
  ['Açúcar', 'acucar', { 'colher de chá': 5, 'colher de sopa': 12 }, 387, 0.3, 99.5, 0],
  ['Mel', '', { 'colher de sopa': 20 }, 309, 0, 84, 0],
  ['Chocolate ao leite', 'chocolate', { 'quadrado': 6, 'barra pequena': 25 }, 540, 7.2, 59.6, 30.3],
  ['Chocolate meio amargo', '', { 'quadrado': 6, 'barra pequena': 25 }, 475, 4.9, 62.4, 29.9],
  ['Achocolatado em pó', 'achocolatado|nescau|toddy', { 'colher de sopa': 15 }, 401, 4.2, 91.2, 2.2],
  ['Doce de leite', '', { 'colher de sopa': 20 }, 306, 5.5, 59.5, 6],
  ['Biscoito cream cracker', 'bolacha de agua e sal|cream cracker|bolacha|biscoito', { 'unidade': 7 }, 432, 10.1, 68.7, 14.4],
  ['Biscoito recheado', 'bolacha recheada', { 'unidade': 13 }, 472, 6.4, 70.5, 19.6],
  ['Bolo de chocolate', 'bolo', { 'fatia': 60 }, 410, 6.2, 54.7, 18.5],
  ['Pipoca', '', { 'xícara': 12, 'balde': 80 }, 448, 9.9, 70.3, 15.9],
  ['Coxinha', '', { 'unidade': 80 }, 283, 9.6, 34.5, 11.8],
  ['Pastel de carne', 'pastel', { 'unidade': 90 }, 388, 10.1, 43.8, 20.1],
  ['Pastel de queijo', '', { 'unidade': 90 }, 422, 8.7, 48.1, 22.7],
  ['Empada de frango', 'empada|empadinha', { 'unidade': 55 }, 358, 6.9, 47.5, 15.6],
  ['Café sem açúcar', 'cafe|cafe preto', { 'xícara': 50, 'copo': 200 }, 9, 0.7, 1.5, 0.1],
  ['Suco de laranja', 'suco', { 'copo': 240 }, 33, 0.7, 7.6, 0.1],
  ['Refrigerante de cola', 'refrigerante|coca|coca cola', { 'lata': 350, 'copo': 240 }, 34, 0, 8.7, 0],
  ['Guaraná', 'guarana', { 'lata': 350, 'copo': 240 }, 39, 0, 10, 0],
  ['Cerveja', '', { 'lata': 350, 'copo': 240 }, 41, 0.6, 3.3, 0],
  ['Macarrão cozido', 'macarrao|espaguete|massa', { 'escumadeira': 110, 'prato': 220 }, 158, 5.8, 30.9, 0.9],
  ['Grão-de-bico cozido', 'grao de bico', { 'colher de sopa': 30, 'xícara': 160 }, 164, 8.9, 27.4, 2.6],
  ['Leite integral', 'leite', { 'copo': 240, 'xícara': 200 }, 61, 3.2, 4.8, 3.3],
  ['Leite desnatado', '', { 'copo': 240, 'xícara': 200 }, 35, 3.4, 5, 0.2],
  ['Tilápia grelhada', 'tilapia', { 'filé': 120 }, 128, 26.2, 0, 2.7],
  ['Pão de forma branco', 'pao de forma', { 'fatia': 25 }, 266, 8.9, 49.4, 3.3],
  ['Requeijão', 'requeijao', { 'colher de sopa': 30 }, 257, 9.6, 2.4, 23.4],
  ['Pasta de amendoim', '', { 'colher de sopa': 15 }, 597, 24, 21.6, 51.1],
  ['Whey protein', 'whey|proteina em po', { 'dose': 30 }, 400, 80, 10, 6.7],
  ['Pizza de muçarela', 'pizza', { 'fatia': 110 }, 266, 11.4, 33.3, 9.7],
  ['Granola', '', { 'colher de sopa': 12, 'xícara': 60 }, 420, 10, 66, 13],
];

export const FOODS = TABLE.map(([name, alias, units, kcal, protein, carbs, fat]) => ({
  name, units, kcal, protein, carbs, fat, unit: Object.keys(units)[0],
  keys: (lang === 'en' ? [tr(name), name, ...aliases(name)] : [name, ...alias.split('|')]).filter(Boolean).map(plain),
}));

const INDEX = FOODS.flatMap((food) => food.keys.map((key) => ({ key, food }))).sort((a, b) => b.key.length - a.key.length);

const NUMBER_WORDS = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, meia: 0.5, meio: 0.5, ...(lang === 'en' && { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, half: 0.5 }) };

const singularEnglish = (word) => (word.length > 3 && !(word in NUMBER_WORDS) ? word.replace(/ies$/, 'y').replace(/(o|ch|sh|ss|x)es$/, '$1').replace(/([^su])s$/, '$1') : word);
const singular = lang === 'en' ? singularEnglish : (word) => (word.length > 3 && !(word in NUMBER_WORDS) ? word.replace(/(?:oes|aes)$/, 'ao').replace(/(r|z)es$/, '$1').replace(/([aeioup])s$/, '$1') : word);
const normalize = (text) => plain(text).split(' ').map(singular).join(' ');

export function findFood(text) {
  const query = ` ${normalize(text)} `;
  return INDEX.find((item) => query.includes(` ${normalize(item.key)} `))?.food || null;
}

/** Busca para o campo de digitação: começa com > contém. */
export function searchFoods(text, limit = 8) {
  const query = normalize(text);
  if (!query) return [];
  const score = (food) => {
    if (food.keys.some((k) => normalize(k) === query)) return 0;
    if (food.keys.some((k) => normalize(k).startsWith(query))) return 1;
    return food.keys.some((k) => normalize(k).includes(query)) ? 2 : 9;
  };
  return FOODS.map((food) => [score(food), food]).filter(([s]) => s < 9).sort((a, b) => a[0] - b[0] || tr(a[1].name).length - tr(b[1].name).length).slice(0, limit).map(([, food]) => food);
}

export function portion(food, grams) {
  const k = grams / 100;
  return {
    name: food.name, grams: Math.round(grams),
    kcal: Math.round(food.kcal * k),
    protein: Math.round(food.protein * k * 10) / 10,
    carbs: Math.round(food.carbs * k * 10) / 10,
    fat: Math.round(food.fat * k * 10) / 10,
  };
}

const UNIT_WORDS = {
  colher: 'colher de sopa', concha: 'concha', escumadeira: 'escumadeira', fatia: 'fatia', copo: 'copo', xicara: 'xícara', unidade: 'unidade',
  file: 'filé', bife: 'bife', lata: 'lata', pote: 'pote', dose: 'dose', scoop: 'dose', prato: 'prato', pedaco: 'pedaço', punhado: 'punhado', porcao: 'porção', gomo: 'gomo',
};

// Em inglês, "cup" mede arroz e também leite: vale a primeira medida que o alimento tiver.
const ENGLISH_UNITS = {
  tablespoon: ['colher de sopa'], tbsp: ['colher de sopa'], spoon: ['colher de sopa'], spoonful: ['colher de sopa'], teaspoon: ['colher de chá'], tsp: ['colher de chá'], ladle: ['concha'],
  slice: ['fatia', 'pedaço'], glass: ['copo'], cup: ['xícara', 'copo', 'pote'], bowl: ['tigela', 'prato', 'concha'], can: ['lata'], pot: ['pote'], scoop: ['dose'], plate: ['prato'], piece: ['pedaço', 'unidade', 'fatia'],
  handful: ['punhado'], serving: ['porção', 'dose'], portion: ['porção'], fillet: ['filé'], filet: ['filé'], breast: ['filé'], steak: ['bife'], link: ['gomo'], leaf: ['folha'], square: ['quadrado'], bar: ['barra pequena'], packet: ['pacote'], pack: ['pacote'],
};

/**
 * Lê uma refeição escrita em frase: "2 ovos, 150g de frango e uma concha de feijão".
 * Devolve os itens reconhecidos e o que não foi entendido, para o usuário completar.
 */
export function parseMeal(text) {
  const items = [];
  const unknown = [];
  const english = lang === 'en';
  const clean = english ? text.replace(/^\s*(?:today\s+)?(?:i\s+)?(?:just\s+)?(?:ate|had|drank)\s+/i, '').replace(/\s*\bfor (?:breakfast|lunch|dinner|supper|a snack|snack)\b/i, '') : text.replace(/^\s*(?:hoje\s+)?(?:eu\s+)?(?:comi|almocei|jantei|lanchei|tomei(?:\s+café(?:\s+da\s+manhã)?(?:\s+com)?)?)\s+/i, '');
  for (const part of clean.split(english ? /\s*(?:(?<!\d),|,(?!\d)|;|\+|\n|\s+and\s+|\s+with\s+)\s*/i : /\s*(?:(?<!\d),|,(?!\d)|;|\+|\n|\s+e\s+|\s+com\s+)\s*/i)) {
    const query = normalize(part);
    if (!query) continue;
    const food = findFood(part);
    if (!food) { unknown.push(part.trim()); continue; }

    const grams = part.match(/(\d+(?:[.,]\d+)?)\s*(kg|g|gramas?|grams?|ml|litros?|lit(?:er|re)s?|l|oz|ounces?|lbs?|pounds?)(?![\p{L}])/iu);
    let amount = null;
    if (grams) {
      const value = parseFloat(grams[1].replace(',', '.'));
      amount = /^(?:lb|pound)/i.test(grams[2]) ? value * 453.6 : /^o/i.test(grams[2]) ? value * 28.35 : /^(?:kg|l)/i.test(grams[2]) ? value * 1000 : value;
    } else {
      const digit = query.match(/(?:^|\s)(\d+(?:[.,]\d+)?)(?:\s|$)/);
      const spelled = query.split(' ').find((w) => w in NUMBER_WORDS);
      const count = digit ? parseFloat(digit[1].replace(',', '.')) : spelled ? NUMBER_WORDS[spelled] : 1;
      const unitWord = english ? query.split(' ').flatMap((w) => ENGLISH_UNITS[w] || []).find((u) => food.units[u]) : (/colher (?:de )?cha(?: |$)/.test(query) && food.units['colher de chá'] && 'colher de chá') || query.split(' ').map((w) => UNIT_WORDS[w]).find((u) => u && food.units[u]);
      amount = count * food.units[unitWord || food.unit];
    }
    if (amount > 0 && amount <= 5000) items.push(portion(food, amount));
    else unknown.push(part.trim());
  }
  return { items, unknown };
}

export const mealTotals = (items) => ({
  kcal: Math.round(items.reduce((s, i) => s + i.kcal, 0)),
  protein: Math.round(items.reduce((s, i) => s + i.protein, 0) * 10) / 10,
  carbs: Math.round(items.reduce((s, i) => s + i.carbs, 0) * 10) / 10,
  fat: Math.round(items.reduce((s, i) => s + i.fat, 0) * 10) / 10,
});

export const MEALS = ['Café da manhã', 'Almoço', 'Lanche', 'Jantar', 'Ceia'];

export function mealNameAt(hour) {
  if (hour < 10) return MEALS[0];
  if (hour < 15) return MEALS[1];
  if (hour < 18) return MEALS[2];
  return hour < 22 ? MEALS[3] : MEALS[4];
}