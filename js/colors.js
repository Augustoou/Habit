// As cores do app. Os valores ficam em css/base.css; aqui está quem usa qual.

/**
 * Cores que um projeto ou uma ficha pode ter. A ordem é a de distribuição automática:
 * vizinhas nesta lista continuam diferentes para quem tem daltonismo.
 */
export const COLORS = {
  azul: 'Azul', laranja: 'Laranja', rosa: 'Rosa', amarelo: 'Amarelo',
  ciano: 'Ciano', vermelho: 'Vermelho', violeta: 'Violeta', verde: 'Verde',
};

/** Grupos musculares. Os que costumam cair na mesma ficha têm cores bem diferentes. */
export const MUSCLE_COLORS = {
  Peito: 'vermelho', Costas: 'azul', Ombro: 'amarelo', Bíceps: 'laranja', Tríceps: 'ciano', Quadríceps: 'violeta',
  Posterior: 'amarelo', Glúteo: 'rosa', Panturrilha: 'ciano', Abdômen: 'verde', Cardio: 'vermelho', 'Corpo todo': 'indigo',
};

/** Telas do app: nome no menu e cor. O ícone tem o mesmo nome da tela. */
export const PLACES = {
  hoje: { label: 'Hoje', color: 'violeta' },
  treinos: { label: 'Treinos', color: 'vermelho' },
  projetos: { label: 'Projetos', color: 'azul' },
  foguinhos: { label: 'Foguinhos', color: 'laranja' },
  comida: { label: 'Comida e água', color: 'verde' },
  sono: { label: 'Sono', color: 'indigo' },
  corpo: { label: 'Corpo', color: 'rosa' },
  semana: { label: 'Semana', color: 'amarelo' },
  conversa: { label: 'Conversa', color: 'ciano' },
  ajustes: { label: 'Ajustes', color: 'cinza' },
  treinar: { label: 'Treino', color: 'vermelho' },
  sos: { label: 'Ajuda', color: 'violeta' },
  inicio: { label: 'Começo', color: 'violeta' },
};

/** O que dá para acompanhar, além das tarefas do dia. As chaves vão para `profile.areas`. */
export const TRACKS = [
  { key: 'projetos', title: 'Projetos', text: 'Etapas e a data em que ficam prontos', icon: 'projetos', color: 'azul' },
  { key: 'treinos', title: 'Treinos', text: 'Fichas, cargas, descanso e vídeos', icon: 'treinos', color: 'vermelho' },
  { key: 'foguinhos', title: 'Hábitos', text: 'Uma chama que muda a cada conquista', icon: 'foguinhos', color: 'laranja' },
  { key: 'vicio', title: 'Largar um vício', text: 'Apoio na hora em que a vontade vem', icon: 'escudo', color: 'rosa' },
  { key: 'comida', title: 'Comida e água', text: 'Calorias, proteína e copos do dia', icon: 'comida', color: 'verde' },
  { key: 'sono', title: 'Sono', text: 'Horas dormidas e a hora de deitar', icon: 'sono', color: 'indigo' },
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
