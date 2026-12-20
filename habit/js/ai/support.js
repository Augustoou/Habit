// Apoio para largar um vício. Este conteúdo foi escrito e revisado à mão de propósito:
// no momento da vontade, quem responde não pode ser um modelo pequeno improvisando.
// Modelos grandes, quando ligados pelo usuário, conversam a partir destas mesmas regras.

import { plain } from '../domain/workouts.js';

export const CVV = { name: 'CVV', phone: '188', text: 'Conversa gratuita e sigilosa, 24 horas.' };
export const SAMU = { name: 'SAMU', phone: '192', text: 'Emergência médica: overdose, convulsão, confusão ou falta de ar.' };
const CAPS = { name: 'CAPS AD', text: 'Acolhimento gratuito pelo SUS para álcool e outras drogas, sem precisar marcar consulta. A UBS informa o mais perto de você.', url: 'https://www.gov.br/saude/pt-br/composicao/saes/desmad/raps/caps' };
const UBS = { name: 'Posto de saúde (UBS)', text: 'O SUS oferece tratamento gratuito para parar de fumar.' };
const BETS = { name: 'Autoexclusão de apostas', text: 'O governo bloqueia seu CPF em todos os sites de apostas autorizados. Precisa de conta gov.br prata ou ouro.', url: 'https://www.gov.br/autoexclusaoapostas' };

const COMMON_ACTS = [
  'Beba um copo de água gelada, devagar.',
  'Saia do cômodo em que você está agora.',
  'Mande mensagem para alguém: "tô numa hora difícil, fala comigo".',
  'Faça 20 agachamentos ou suba um lance de escada.',
  'Lave o rosto com água fria.',
  'Ponha uma música e fique até o fim dela.',
];

const KINDS = {
  cigarro: {
    match: /cigar|\bfum|tabac|nicotin|palheir|narguil/,
    reasons: [
      'Um cigarro não mata a vontade. Ele recomeça a contagem dela.',
      'O que você sente agora é a nicotina saindo do corpo. É desconforto, não é necessidade.',
      'Daqui a 15 minutos essa vontade vai estar menor, fumando ou não.',
      'Você já atravessou todas as vontades até aqui. Esta é só mais uma.',
    ],
    acts: ['Escove os dentes agora. O gosto atrapalha a vontade.', 'Mastigue algo crocante: cenoura, maçã ou gelo.', 'Segure uma caneta ou um palito. Parte da vontade está na mão.'],
    help: [UBS],
  },
  vape: {
    match: /vape|\bpods?\b|cigarro eletr|juul/,
    reasons: [
      'Uma tragada traz a nicotina de volta para o corpo, e a próxima vontade vem mais cedo.',
      'O sabor é feito para parecer inofensivo. O que você está largando é a nicotina.',
      'Daqui a 15 minutos essa vontade vai estar menor, com ou sem o vape.',
    ],
    acts: ['Ponha o aparelho longe do alcance: outro cômodo, uma gaveta, o lixo.', 'Chupe uma bala de menta forte, sem açúcar.', 'Respire fundo pelo nariz dez vezes. É o gesto que o corpo está pedindo.'],
    help: [UBS],
  },
  alcool: {
    match: /alcool|\bbeb|cerveja|cacha|vinho|vodka|whisk/,
    reasons: [
      'O primeiro gole é a única decisão difícil. Depois dele, quem decide é a bebida.',
      'Amanhã de manhã você vai estar feliz por não ter bebido hoje. Nunca é o contrário.',
      'O alívio dura uma hora. O sono ruim e a culpa duram o dia inteiro.',
    ],
    acts: ['Coma alguma coisa agora. Fome e vontade de beber se parecem.', 'Saia de perto de onde tem bebida, mesmo que seja para dar uma volta no quarteirão.', 'Encha um copo com água com gás, gelo e limão.'],
    help: [CAPS],
    warning: 'Se você bebe muito todos os dias, parar de uma vez pode ser perigoso. Procure um médico antes. Tremor forte, suor frio, confusão ou convulsão é emergência: ligue 192.',
  },
  drogas: {
    match: /drog|maconh|cocain|crack|lsd|ecstasy|comprimid|remedio|\bpo\b/,
    reasons: [
      'O efeito acaba em pouco tempo. O dia de recomeçar a contagem dura muito mais.',
      'Você não está sentindo falta da droga. Está sentindo falta de alívio, e há outros jeitos de ter alívio.',
      'Ninguém que chegou até aqui perdeu a vontade de um dia para o outro. Ela vai ficando rara.',
    ],
    acts: ['Saia do lugar em que dá para conseguir agora.', 'Apague ou bloqueie o contato de quem vende.', 'Ligue para alguém que sabe que você está parando.'],
    help: [CAPS],
    warning: 'Remédio para dormir ou ansiedade não deve ser cortado de uma vez sem orientação médica.',
  },
  apostas: {
    match: /apost|\bbets?\b|cassino|tigrinho|jogo do|loteria|poker|roleta/,
    reasons: [
      'O site foi feito para você perder. Ele só existe porque a maioria perde.',
      'Recuperar o que perdeu é a frase que mais custa caro em apostas.',
      'Quase ganhar é uma perda com efeito sonoro.',
      'O dinheiro que está na sua conta agora é o único prêmio garantido de hoje.',
    ],
    acts: ['Feche o site e desinstale o aplicativo. Se quiser voltar, vai ter que pensar duas vezes.', 'Peça para alguém de confiança guardar seu cartão até amanhã.', 'Escreva num papel quanto você já perdeu. Olhe para o número.'],
    help: [BETS],
  },
  pornografia: {
    match: /porn|masturb|xvideo|site adulto|onlyfans/,
    reasons: [
      'A vontade está pedindo alívio, não aquela tela. Tédio, cansaço e solidão se disfarçam muito bem.',
      'Cinco minutos de prazer e uma hora de arrependimento é uma troca ruim.',
      'Cada vez que você não abre, a próxima vontade vem um pouco mais fraca.',
    ],
    acts: ['Levante e leve o celular para outro cômodo. Deixe ele lá.', 'Tome um banho frio.', 'Vá para um lugar da casa em que tenha gente.'],
    help: [],
  },
  redes: {
    match: /rede|insta|tiktok|tik tok|twitter|facebook|youtube|celular|tela|short|reels/,
    reasons: [
      'Não existe último vídeo. A fila é infinita de propósito.',
      'Você vai abrir por um minuto e acordar daqui a uma hora.',
      'Nada do que está lá vai embora se você olhar só amanhã.',
    ],
    acts: ['Ponha o celular para carregar em outro cômodo.', 'Desinstale o aplicativo até amanhã. Sua conta continua lá.', 'Deixe a tela em preto e branco nas configurações de acessibilidade.'],
    help: [],
  },
  jogos: {
    match: /\bjog|game|\blol\b|free fire|roblox|fortnite|valorant/,
    reasons: ['Só mais uma partida é uma frase que você já ouviu antes, de você mesmo.', 'O jogo guarda o seu progresso. O resto da sua vida não fica pausado.', 'Você pode gostar do jogo e mesmo assim escolher a hora dele.'],
    acts: ['Desligue o aparelho na tomada, não só no botão.', 'Combine com alguém uma coisa fora de casa ainda hoje.', 'Faça agora a menor tarefa da sua agenda.'],
    help: [],
  },
  comida: {
    match: /doce|acucar|chocolate|refri|fast ?food|compuls|comer|salgad|energetic|cafe/,
    reasons: ['Fome cresce devagar. Vontade chega de repente e pede uma coisa só.', 'Se daqui a 15 minutos ainda for fome, coma comida de verdade, sem culpa.', 'Um dia fora do plano não estraga nada. E hoje você ainda está dentro dele.'],
    acts: ['Beba água e espere 10 minutos.', 'Coma uma fruta ou um pedaço de queijo primeiro.', 'Escove os dentes.'],
    help: [],
    warning: 'Se você come escondido, provoca vômito ou pula refeições para compensar, isso tem tratamento e não é falta de força de vontade. Procure a UBS ou um psicólogo.',
  },
  compras: {
    match: /compr|gast|shopping|shopee|amazon|cartao/,
    reasons: ['A promoção volta. O dinheiro não.', 'O prazer da compra termina quando a caixa chega.', 'Se você ainda quiser isso daqui a três dias, aí é outra conversa.'],
    acts: ['Deixe no carrinho e feche a página.', 'Apague o cartão salvo na loja.', 'Passe o valor exato para a poupança agora.'],
    help: [],
  },
  outro: {
    match: /./,
    reasons: ['A vontade parece uma ordem, mas é só um pedido. Dá para dizer não.', 'Daqui a 15 minutos ela vai estar menor, você cedendo ou não.', 'Você não precisa decidir a vida inteira agora. Só os próximos minutos.', 'Ceder não resolve o que você está sentindo. Só adia e cobra depois.'],
    acts: [],
    help: [],
  },
};

export const SUGGESTED = ['Cigarro', 'Vape', 'Álcool', 'Apostas', 'Pornografia', 'Redes sociais', 'Doces', 'Jogos', 'Compras'];

export function quitKind(name) {
  const text = plain(name);
  return Object.keys(KINDS).find((key) => KINDS[key].match.test(text)) || 'outro';
}

/** Material de apoio para um vício: argumentos, ações, ajuda e aviso médico. */
export function supportFor(streak) {
  const kind = KINDS[quitKind(streak.name)];
  return {
    reasons: kind.reasons,
    acts: [...kind.acts, ...COMMON_ACTS],
    help: [...kind.help, CVV],
    warning: kind.warning || null,
  };
}

// ---------- risco de vida ----------

const CRISIS = [
  /\b(?:me|se) mat(?:ar|o|ei|asse)\b/, /suicid/, /\b(?:quero|queria|vou|penso em|pensando em|vontade de|prefiro) (?:morrer|sumir|desaparecer)\b/,
  /\b(?:acabar|acabo|terminar) com (?:a minha|minha|a) vida\b/, /\btirar (?:a )?minha vida\b/, /nao (?:quero|aguento|consigo) mais viver/,
  /\bme (?:cortar|cortei|machucar|machuquei|ferir|enforcar|jogar d)/, /overdose/, /tomei (?:muito|muitos|todos|uma cartela|varios) (?:remedio|comprimido)/,
  /(?:melhor|seria melhor) (?:se eu )?(?:estivesse morto|estar morto|nao existir|nao ter nascido)/,
];

/** Reconhece frases de risco de vida. Quando acontece, a ajuda humana aparece antes de qualquer IA. */
export const isCrisis = (text) => { const t = plain(text); return CRISIS.some((r) => r.test(t)); };

export const CRISIS_TEXT = 'O que você escreveu é sério, e você merece falar com uma pessoa agora, não com um aplicativo. Ligue 188: o CVV atende de graça, 24 horas, sem julgar. Se você já se machucou ou tomou alguma coisa, ligue 192. Se tiver alguém por perto, vá até essa pessoa e diga o que está sentindo.';

// ---------- conversa no momento da vontade, sem modelo ----------

const REPLIES = [
  [/ansios|nervos|estress|raiva|brig|irritad/, 'Essa tensão está procurando uma saída, e o hábito antigo é a porta que você conhece. Solte o ar bem devagar, mais devagar do que puxou, cinco vezes. O corpo acalma antes da cabeça.'],
  [/trist|sozinh|solid|chor|vazio|deprim/, 'Essa hora pesa mais quando a gente está só. Escreva para uma pessoa agora, nem que seja um "oi". Se não quiser falar com conhecidos, o CVV atende no 188, de graça, a qualquer hora.'],
  [/tedi|nada (?:pra|para) fazer|entediad/, 'Tédio é um dos gatilhos mais fortes e um dos mais fáceis de enganar. Mude de lugar e comece uma coisa de dez minutos. Serve arrumar uma gaveta.'],
  [/so (?:um|uma|hoje|dessa|essa)|uma vez|ultim/, 'Esse "só uma vez" é a vontade negociando. Se fosse só uma, você não estaria aqui conversando comigo. Espere os 15 minutos e decida depois.'],
  [/nao (?:aguento|consigo|da)|dificil|impossivel|desist/, 'Está difícil agora, e agora é curto. Você não precisa aguentar para sempre, só até esta onda baixar. Mexa o corpo enquanto isso.'],
  [/amig|festa|bar\b|galera|ofereceram|me chamar/, 'Saia de perto por dez minutos: vá ao banheiro, atenda uma ligação, dê uma volta. Quem gosta de você aceita um "hoje não" sem explicação.'],
  [/ja (?:usei|fumei|bebi|fiz|cedi|joguei|apostei)|recai/, 'Então aconteceu, e parar agora ainda vale muito. Um deslize não desfaz os dias que você já viveu. Feche, jogue fora ou saia de perto, e me diga o que veio logo antes.'],
  [/obrigad|valeu|melhor|passou|passando/, 'Isso foi você, não eu. Guarde o que funcionou desta vez, porque vai servir na próxima.'],
];

/** Resposta curta e cuidadosa para o que a pessoa escreveu. Não repete a anterior. */
export function supportReply(text, streak, turn = 0) {
  if (isCrisis(text)) return CRISIS_TEXT;
  const t = plain(text);
  const match = REPLIES.find(([regex]) => regex.test(t));
  if (match) return match[1];
  const { reasons, acts } = supportFor(streak);
  if (turn % 3 === 1 && streak.reasons) return `Você escreveu por que quer parar: "${streak.reasons.trim()}". Isso continua valendo agora, com vontade e tudo.`;
  return `${reasons[turn % reasons.length]} ${acts[turn % acts.length]}`;
}
