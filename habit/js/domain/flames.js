// Os treze foguinhos, do mais simples ao mais impossível. Cada chama tem forma e efeito próprios
// (veja components/fire.js) e cinco tons: borda, corpo, claro, miolo e a segunda cor das pontas.

export const FLAMES = [
  {
    name: 'Faísca', tones: ['#ff5413', '#ff8a14', '#ffc531', '#fff7cf', '#ff3f6b'],
    about: 'Pequena e dourada. É assim que todo fogo começa.',
    habit: 'Acendeu. Agora é proteger do vento.',
    quit: ['O primeiro mês é o mais difícil, e você está dentro dele. Cada hora conta.', 'Você não precisa vencer o ano. Só o dia de hoje.', 'A vontade vem em ondas. Ondas passam.'],
  },
  {
    name: 'Brasa', tones: ['#d81414', '#ff4419', '#ff9330', '#ffeebb', '#a80d5c'],
    about: 'Vermelha e inquieta, solta fagulhas para todo lado.',
    habit: 'Três dias. O começo já ficou para trás.',
    quit: ['Um mês inteiro. Seu corpo já sente a diferença.', 'Você provou para si mesmo que consegue ficar sem.', 'O que parecia impossível há um mês já aconteceu.'],
  },
  {
    name: 'Solar', tones: ['#ff8a00', '#ffb000', '#ffdc3a', '#fffde3', '#ff5d2e'],
    about: 'Um sol em miniatura, com os raios girando em volta.',
    habit: 'Uma semana inteira. Isso já é uma rotina.',
    quit: ['Dois meses. O hábito antigo está perdendo a força.', 'Repare em quantos dias você nem lembrou.', 'Você está construindo um normal novo.'],
  },
  {
    name: 'Rubi', tones: ['#a80537', '#e50f3c', '#ff6a70', '#ffe3df', '#8a1291'],
    about: 'Fogo vermelho com uma pedra lapidada flutuando dentro.',
    habit: 'Duas semanas. Quem vê de fora já percebe.',
    quit: ['Três meses. Muita gente para antes daqui.', 'Você já sabe o que fazer quando a vontade aparece.', 'Confiança se junta assim: um dia cumprido depois do outro.'],
  },
  {
    name: 'Lótus', tones: ['#e22a86', '#ff5aa6', '#ffa6cf', '#fff3f8', '#b558ff'],
    about: 'Uma flor de fogo que abre e fecha as pétalas.',
    habit: 'Três semanas. Já custa menos começar.',
    quit: ['Quatro meses. Use o tempo que sobrou em algo seu.', 'Pense em quem você era no primeiro dia.', 'A recaída não apaga nada. Mas hoje nem precisa pensar nela.'],
  },
  {
    name: 'Fênix', tones: ['#c2179a', '#ff3f7f', '#ff9a45', '#fff3bd', '#7a2bf5'],
    about: 'Tem asas. Renasce toda vez que você volta.',
    habit: 'Um mês. Agora faz parte de você.',
    quit: ['Cinco meses. Já virou parte de quem você é.', 'Tem alguém que se orgulha disso. Talvez seja você.', 'Você não está se privando. Está se devolvendo.'],
  },
  {
    name: 'Feitiço', tones: ['#6d25ea', '#9650ff', '#c99dff', '#fbf4ff', '#ff5fd2'],
    about: 'Fogo lilás com um anel de luz girando em volta.',
    habit: 'Quarenta e cinco dias. O difícil agora seria parar.',
    quit: ['Meio ano. Pare um minuto e reconheça o tamanho disso.', 'Seis meses atrás isso era só uma promessa.', 'O tempo que você ganhou de volta já dá para somar em dias.'],
  },
  {
    name: 'Trovão', tones: ['#3320d4', '#5645ff', '#93a6ff', '#f6f8ff', '#12c9ff'],
    about: 'Fogo elétrico. Os raios correm pela borda.',
    habit: 'Dois meses. Você já faz quase sem pensar.',
    quit: ['Sete meses, segundo por segundo.', 'A vontade ainda aparece às vezes. Ela não manda mais.', 'Constância não faz barulho. Olhe para trás e escute.'],
  },
  {
    name: 'Maré', tones: ['#0a35c9', '#1272fa', '#4cc9ff', '#eafcff', '#00d3c4'],
    about: 'Tem ondas por dentro e queima debaixo d’água.',
    habit: 'Três meses. Poucos chegam aqui.',
    quit: ['Oito meses. Você já passou por todo tipo de dia e continuou.', 'Dias bons, ruins, festas e tédio: você atravessou todos.', 'Quem convive com você sente a mudança.'],
  },
  {
    name: 'Glacial', tones: ['#1f86e8', '#4dbdff', '#b2ebff', '#ffffff', '#7f8dff'],
    about: 'Cristais de gelo que pegam fogo e não derretem.',
    habit: 'Quatro meses. Passou uma estação inteira do ano.',
    quit: ['Nove meses. O tempo de nascer alguém novo.', 'Você tem histórias para ajudar quem está no primeiro dia.', 'Está perto de um ano. Sem pressa, um dia por vez.'],
  },
  {
    name: 'Aurora', tones: ['#009c86', '#10cfa0', '#7df7c0', '#f2fff8', '#8c55ff'],
    about: 'Cortinas de luz do polo, dançando devagar.',
    habit: 'Seis meses. Metade de um ano sem soltar.',
    quit: ['Dez meses. Dois dígitos.', 'O que te segurou até aqui continua com você.', 'Quem está começando precisa ver alguém como você.'],
  },
  {
    name: 'Bosque', tones: ['#0c8a35', '#2cc146', '#a9ec55', '#fcffdc', '#00ab9c'],
    about: 'Folhas de fogo verde, com vaga-lumes em volta.',
    habit: 'Nove meses. Falta uma estação para o ano fechar.',
    quit: ['Onze meses. Falta um para fechar a volta.', 'Verde de siga em frente.', 'Escreva hoje uma carta para quem está começando.'],
  },
  {
    name: 'Cosmos', tones: ['#2a1180', '#5a2ad6', '#b48bff', '#ffffff', '#38c6ff'],
    about: 'Uma galáxia inteira queimando dentro de uma chama só.',
    habit: 'Um ano. Todas as cores que você já acendeu estão aqui.',
    quit: ['Um ano ou mais. Todas as chamas anteriores cabem nesta.', 'Você não é mais alguém tentando parar. Você parou.', 'Poucas pessoas já viram esta chama acesa.'],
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
