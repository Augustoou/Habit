// As cores do app. Os valores ficam em css/base.css; aqui está quem usa qual.

import { tr } from './i18n.js';

/**
 * Cores que um projeto ou uma ficha pode ter. A ordem é a de distribuição automática:
 * vizinhas nesta lista continuam diferentes para quem tem daltonismo.
 */
export const COLORS = {
  azul: tr('Azul'), laranja: tr('Laranja'), rosa: tr('Rosa'), amarelo: tr('Amarelo'),
  ciano: tr('Ciano'), vermelho: tr('Vermelho'), violeta: tr('Violeta'), verde: tr('Verde'),
};

/** Grupos musculares. Os que costumam cair na mesma ficha têm cores bem diferentes. */
export const MUSCLE_COLORS = {
  Peito: 'vermelho', Costas: 'azul', Ombro: 'amarelo', Bíceps: 'laranja', Tríceps: 'ciano', Quadríceps: 'violeta',
  Posterior: 'amarelo', Glúteo: 'rosa', Panturrilha: 'ciano', Abdômen: 'verde', Cardio: 'vermelho', 'Corpo todo': 'indigo',
};

/** Telas do app: nome no menu e cor. O ícone tem o mesmo nome da tela. */
export const PLACES = {
  hoje: { label: tr('Hoje'), color: 'violeta' },
  treinos: { label: tr('Treinos'), color: 'vermelho' },
  projetos: { label: tr('Projetos'), color: 'azul' },
  foguinhos: { label: tr('Foguinhos'), color: 'laranja' },
  comida: { label: tr('Comida e água'), color: 'verde' },
  sono: { label: tr('Sono'), color: 'indigo' },
  corpo: { label: tr('Corpo'), color: 'rosa' },
  semana: { label: tr('Semana'), color: 'amarelo' },
  conversa: { label: tr('Conversa'), color: 'ciano' },
  ajustes: { label: tr('Ajustes'), color: 'cinza' },
  treinar: { label: tr('Treino'), color: 'vermelho' },
  sos: { label: tr('Ajuda'), color: 'violeta' },
  inicio: { label: tr('Começo'), color: 'violeta' },
};

/** O que dá para acompanhar, além das tarefas do dia. As chaves vão para `profile.areas`. */
export const TRACKS = [
  { key: 'projetos', title: tr('Projetos'), text: tr('Etapas e a data em que ficam prontos'), icon: 'projetos', color: 'azul' },
  { key: 'treinos', title: tr('Treinos'), text: tr('Fichas, cargas, descanso e vídeos'), icon: 'treinos', color: 'vermelho' },
  { key: 'foguinhos', title: tr('Hábitos'), text: tr('Uma chama que muda a cada conquista'), icon: 'foguinhos', color: 'laranja' },
  { key: 'vicio', title: tr('Largar um vício'), text: tr('Apoio na hora em que a vontade vem'), icon: 'escudo', color: 'rosa' },
  { key: 'comida', title: tr('Comida e água'), text: tr('Calorias, proteína e copos do dia'), icon: 'comida', color: 'verde' },
  { key: 'sono', title: tr('Sono'), text: tr('Horas dormidas e a hora de deitar'), icon: 'sono', color: 'indigo' },
];

/** Fundo de botão e cor do texto para uma cor qualquer, sempre com contraste de leitura. */
export function readable(hex) {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const light = (color) => color.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  if (light(rgb) > 0.32) return { b: hex, on: '#1b1431' };
  let k = 1;
  while (light(rgb.map((v) => v * k)) > 0.18) k -= 0.03;
  return { b: `rgb(${rgb.map((v) => Math.round(v * k * 255)).join(' ')})`, on: '#fff' };
}

/** A cor menos usada até agora, na ordem da lista. */
export function nextColor(rows) {
  const used = (color) => rows.filter((row) => row.color === color).length;
  return Object.keys(COLORS).reduce((best, color) => (used(color) < used(best) ? color : best));
}
