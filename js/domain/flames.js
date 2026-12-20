// Os treze foguinhos, do mais simples ao mais impossível. Cada chama tem forma e efeito próprios
// (veja components/fire.js) e cinco tons: borda, corpo, claro, miolo e a segunda cor das pontas.

import { tr } from '../i18n.js';

export const FLAMES = [
  {
    name: tr('Faísca'), tones: ['#ff5413', '#ff8a14', '#ffc531', '#fff7cf', '#ff3f6b'],
    about: tr('Pequena e dourada. É assim que todo fogo começa.'),
    habit: tr('Acendeu. Agora é proteger do vento.'),
    quit: [tr('O primeiro mês é o mais difícil, e você está dentro dele. Cada hora conta.'), tr('Você não precisa vencer o ano. Só o dia de hoje.'), tr('A vontade vem em ondas. Ondas passam.')],
  },
  {
    name: tr('Brasa'), tones: ['#d81414', '#ff4419', '#ff9330', '#ffeebb', '#a80d5c'],
    about: tr('Vermelha e inquieta, solta fagulhas para todo lado.'),
    habit: tr('Três dias. O começo já ficou para trás.'),
    quit: [tr('Um mês inteiro. Seu corpo já sente a diferença.'), tr('Você provou para si mesmo que consegue ficar sem.'), tr('O que parecia impossível há um mês já aconteceu.')],
  },
  {
    name: 'Solar', tones: ['#ff8a00', '#ffb000', '#ffdc3a', '#fffde3', '#ff5d2e'],
    about: tr('Um sol em miniatura, com os raios girando em volta.'),
    habit: tr('Uma semana inteira. Isso já é uma rotina.'),
    quit: [tr('Dois meses. O hábito antigo está perdendo a força.'), tr('Repare em quantos dias você nem lembrou.'), tr('Você está construindo um normal novo.')],
  },
  {
    name: tr('Rubi'), tones: ['#a80537', '#e50f3c', '#ff6a70', '#ffe3df', '#8a1291'],
    about: tr('Fogo vermelho com uma pedra lapidada flutuando dentro.'),
    habit: tr('Duas semanas. Quem vê de fora já percebe.'),
    quit: [tr('Três meses. Muita gente para antes daqui.'), tr('Você já sabe o que fazer quando a vontade aparece.'), tr('Confiança se junta assim: um dia cumprido depois do outro.')],
  },
  {
    name: tr('Lótus'), tones: ['#e22a86', '#ff5aa6', '#ffa6cf', '#fff3f8', '#b558ff'],
    about: tr('Uma flor de fogo que abre e fecha as pétalas.'),
    habit: tr('Três semanas. Já custa menos começar.'),
    quit: [tr('Quatro meses. Use o tempo que sobrou em algo seu.'), tr('Pense em quem você era no primeiro dia.'), tr('A recaída não apaga nada. Mas hoje nem precisa pensar nela.')],
  },
  {
    name: tr('Fênix'), tones: ['#c2179a', '#ff3f7f', '#ff9a45', '#fff3bd', '#7a2bf5'],
    about: tr('Tem asas. Renasce toda vez que você volta.'),
    habit: tr('Um mês. Agora faz parte de você.'),
    quit: [tr('Cinco meses. Já virou parte de quem você é.'), tr('Tem alguém que se orgulha disso. Talvez seja você.'), tr('Você não está se privando. Está se devolvendo.')],
  },
  {
    name: tr('Feitiço'), tones: ['#6d25ea', '#9650ff', '#c99dff', '#fbf4ff', '#ff5fd2'],
    about: tr('Fogo lilás com um anel de luz girando em volta.'),
    habit: tr('Quarenta e cinco dias. O difícil agora seria parar.'),
    quit: [tr('Meio ano. Pare um minuto e reconheça o tamanho disso.'), tr('Seis meses atrás isso era só uma promessa.'), tr('O tempo que você ganhou de volta já dá para somar em dias.')],
  },
  {
    name: tr('Trovão'), tones: ['#3320d4', '#5645ff', '#93a6ff', '#f6f8ff', '#12c9ff'],
    about: tr('Fogo elétrico. Os raios correm pela borda.'),
    habit: tr('Dois meses. Você já faz quase sem pensar.'),
    quit: [tr('Sete meses, segundo por segundo.'), tr('A vontade ainda aparece às vezes. Ela não manda mais.'), tr('Constância não faz barulho. Olhe para trás e escute.')],
  },
  {
    name: tr('Maré'), tones: ['#0a35c9', '#1272fa', '#4cc9ff', '#eafcff', '#00d3c4'],
    about: tr('Tem ondas por dentro e queima debaixo d’água.'),
    habit: tr('Três meses. Poucos chegam aqui.'),
    quit: [tr('Oito meses. Você já passou por todo tipo de dia e continuou.'), tr('Dias bons, ruins, festas e tédio: você atravessou todos.'), tr('Quem convive com você sente a mudança.')],
  },
  {
    name: 'Glacial', tones: ['#1f86e8', '#4dbdff', '#b2ebff', '#ffffff', '#7f8dff'],
    about: tr('Cristais de gelo que pegam fogo e não derretem.'),
    habit: tr('Quatro meses. Passou uma estação inteira do ano.'),
    quit: [tr('Nove meses. O tempo de nascer alguém novo.'), tr('Você tem histórias para ajudar quem está no primeiro dia.'), tr('Está perto de um ano. Sem pressa, um dia por vez.')],
  },
  {
    name: 'Aurora', tones: ['#009c86', '#10cfa0', '#7df7c0', '#f2fff8', '#8c55ff'],
    about: tr('Cortinas de luz do polo, dançando devagar.'),
    habit: tr('Seis meses. Metade de um ano sem soltar.'),
    quit: [tr('Dez meses. Dois dígitos.'), tr('O que te segurou até aqui continua com você.'), tr('Quem está começando precisa ver alguém como você.')],
  },
  {
    name: tr('Bosque'), tones: ['#0c8a35', '#2cc146', '#a9ec55', '#fcffdc', '#00ab9c'],
    about: tr('Folhas de fogo verde, com vaga-lumes em volta.'),
    habit: tr('Nove meses. Falta uma estação para o ano fechar.'),
    quit: [tr('Onze meses. Falta um para fechar a volta.'), tr('Verde de siga em frente.'), tr('Escreva hoje uma carta para quem está começando.')],
  },
  {
    name: 'Cosmos', tones: ['#2a1180', '#5a2ad6', '#b48bff', '#ffffff', '#38c6ff'],
    about: tr('Uma galáxia inteira queimando dentro de uma chama só.'),
    habit: tr('Um ano. Todas as cores que você já acendeu estão aqui.'),
    quit: [tr('Um ano ou mais. Todas as chamas anteriores cabem nesta.'), tr('Você não é mais alguém tentando parar. Você parou.'), tr('Poucas pessoas já viram esta chama acesa.')],
  },
];

/** Dias necessários para cada chama numa streak comum. */
export const HABIT_STEPS = [1, 3, 7, 14, 21, 30, 45, 60, 90, 120, 180, 270, 365];

export function habitLevel(count) {
  let level = -1;
  HABIT_STEPS.forEach((step, index) => { if (count >= step) level = index; });
  return level;
}

/** No modo vício a chama muda a cada mês completo. */
export const quitLevel = (months) => Math.min(FLAMES.length - 1, months);
