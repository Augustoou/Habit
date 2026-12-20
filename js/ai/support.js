// Apoio para largar um vício. Este conteúdo foi escrito e revisado à mão de propósito:
// no momento da vontade, quem responde não pode ser um modelo pequeno improvisando.
// Modelos grandes, quando ligados pelo usuário, conversam a partir destas mesmas regras.

import { lang, region, tr } from '../i18n.js';
import { plain } from '../domain/workouts.js';

// ---------- telefones de ajuda ----------

// Cada país tem os seus. Fora desta lista, o app não arrisca um número: aponta para o buscador mundial.
const FREE = 'Free and confidential, 24 hours a day.';
const LINES = {
  BR: [{ name: 'CVV', phone: '188', text: tr('Conversa gratuita e sigilosa, 24 horas.') }, { name: 'SAMU', phone: '192' }],
  US: [{ name: '988 Suicide & Crisis Lifeline', phone: '988', text: `Call or text. ${FREE}` }, { name: 'Emergency', phone: '911' }],
  CA: [{ name: '988 Suicide Crisis Helpline', phone: '988', text: `Call or text. ${FREE}` }, { name: 'Emergency', phone: '911' }],
  GB: [{ name: 'Samaritans', phone: '116 123', text: FREE }, { name: 'Emergency', phone: '999' }],
  IE: [{ name: 'Samaritans', phone: '116 123', text: FREE }, { name: 'Emergency', phone: '112' }],
  AU: [{ name: 'Lifeline', phone: '13 11 14', text: 'Confidential support, 24 hours a day.' }, { name: 'Emergency', phone: '000' }],
  NZ: [{ name: '1737, Need to talk?', phone: '1737', text: `Call or text. ${FREE}` }, { name: 'Emergency', phone: '111' }],
};
const ELSEWHERE = [{ name: 'Find A Helpline', url: 'https://findahelpline.com', text: 'Finds free, confidential helplines in your country.' }, { name: 'Emergency' }];
const [talk, emergency] = LINES[region] || ELSEWHERE;

/** Alguém para conversar agora, de graça. */
export const TALK = { ...talk, text: tr(talk.text) };
export const EMERGENCY = { ...emergency, text: `${tr('Emergência médica: overdose, convulsão, confusão ou falta de ar.')}${emergency.phone ? '' : ' Call your local emergency number.'}` };

/** Como os textos do app dizem para procurar cada um. */
export const SAY_EMERGENCY = lang === 'pt' ? 'ligue 192' : emergency.phone ? `call ${emergency.phone}` : 'call your local emergency number';
export const SAY_TALK = lang === 'pt' ? 'ligue 188 (CVV, gratuito, 24 horas)' : talk.phone ? `call ${talk.phone} (${talk.name}, 24 hours a day)` : 'find a free helpline at findahelpline.com';

const CAPS = region !== 'BR' ? (region === 'US' ? { name: "SAMHSA's National Helpline", phone: '1-800-662-4357', text: 'Free, confidential help for alcohol and other drugs, 24 hours a day.' } : { name: 'Doctor or local addiction service', text: 'They can help you quit safely, and many places offer it for free.' }) : { name: tr('CAPS AD'), text: tr('Acolhimento gratuito pelo SUS para álcool e outras drogas, sem precisar marcar consulta. A UBS informa o mais perto de você.'), url: 'https://www.gov.br/saude/pt-br/composicao/saes/desmad/raps/caps' };
const UBS = region !== 'BR' ? { name: 'Doctor or pharmacist', text: 'There are treatments that make quitting easier, often free or low cost.' } : { name: tr('Posto de saúde (UBS)'), text: tr('O SUS oferece tratamento gratuito para parar de fumar.') };
const BETS = region !== 'BR' ? { name: 'Gambling self-exclusion', text: 'Ask the sites you use to block your account. Some countries also have a register that blocks all of them at once.' } : { name: tr('Autoexclusão de apostas'), text: tr('O governo bloqueia seu CPF em todos os sites de apostas autorizados. Precisa de conta gov.br prata ou ouro.'), url: 'https://www.gov.br/autoexclusaoapostas' };

const COMMON_ACTS = [
  tr('Beba um copo de água gelada, devagar.'),
  tr('Saia do cômodo em que você está agora.'),
  tr('Mande mensagem para alguém: "tô numa hora difícil, fala comigo".'),
  tr('Faça 20 agachamentos ou suba um lance de escada.'),
  tr('Lave o rosto com água fria.'),
  tr('Ponha uma música e fique até o fim dela.'),
];

const KINDS = {
  cigarro: {
    match: /cigar|\bfum|tabac|nicotin|palheir|narguil|\bsmok|hookah/,
    reasons: [
      tr('Um cigarro não mata a vontade. Ele recomeça a contagem dela.'),
      tr('O que você sente agora é a nicotina saindo do corpo. É desconforto, não é necessidade.'),
      tr('Daqui a 15 minutos essa vontade vai estar menor, fumando ou não.'),
      tr('Você já atravessou todas as vontades até aqui. Esta é só mais uma.'),
    ],
    acts: [tr('Escove os dentes agora. O gosto atrapalha a vontade.'), tr('Mastigue algo crocante: cenoura, maçã ou gelo.'), tr('Segure uma caneta ou um palito. Parte da vontade está na mão.')],
    help: [UBS],
  },
  vape: {
    match: /vape|\bpods?\b|vaping|cigarro eletr|e cig|juul/,
    reasons: [
      tr('Uma tragada traz a nicotina de volta para o corpo, e a próxima vontade vem mais cedo.'),
      tr('O sabor é feito para parecer inofensivo. O que você está largando é a nicotina.'),
      tr('Daqui a 15 minutos essa vontade vai estar menor, com ou sem o vape.'),
    ],
    acts: [tr('Ponha o aparelho longe do alcance: outro cômodo, uma gaveta, o lixo.'), tr('Chupe uma bala de menta forte, sem açúcar.'), tr('Respire fundo pelo nariz dez vezes. É o gesto que o corpo está pedindo.')],
    help: [UBS],
  },
  alcool: {
    match: /alcool|alcohol|(?<!energy |soft )\bdrink|\bbeer|\bwine|liquor|\bbeb|cerveja|cacha|vinho|vodka|whisk/,
    reasons: [
      tr('O primeiro gole é a única decisão difícil. Depois dele, quem decide é a bebida.'),
      tr('Amanhã de manhã você vai estar feliz por não ter bebido hoje. Nunca é o contrário.'),
      tr('O alívio dura uma hora. O sono ruim e a culpa duram o dia inteiro.'),
    ],
    acts: [tr('Coma alguma coisa agora. Fome e vontade de beber se parecem.'), tr('Saia de perto de onde tem bebida, mesmo que seja para dar uma volta no quarteirão.'), tr('Encha um copo com água com gás, gelo e limão.')],
    help: [CAPS],
    warning: tr`Se você bebe muito todos os dias, parar de uma vez pode ser perigoso. Procure um médico antes. Tremor forte, suor frio, confusão ou convulsão é emergência: ${SAY_EMERGENCY}.`,
  },
  drogas: {
    match: /drog|maconh|cocain|crack|lsd|ecstasy|comprimid|remedio|\bpo\b|\bdrug|\bweed|marijuana|\bpills?\b|opioid/,
    reasons: [
      tr('O efeito acaba em pouco tempo. O dia de recomeçar a contagem dura muito mais.'),
      tr('Você não está sentindo falta da droga. Está sentindo falta de alívio, e há outros jeitos de ter alívio.'),
      tr('Ninguém que chegou até aqui perdeu a vontade de um dia para o outro. Ela vai ficando rara.'),
    ],
    acts: [tr('Saia do lugar em que dá para conseguir agora.'), tr('Apague ou bloqueie o contato de quem vende.'), tr('Ligue para alguém que sabe que você está parando.')],
    help: [CAPS],
    warning: tr('Remédio para dormir ou ansiedade não deve ser cortado de uma vez sem orientação médica.'),
  },
  apostas: {
    match: /apost|\bbets?\b|cassino|tigrinho|jogo do|loteria|poker|roleta|gambl|betting|casino|lottery|\bslots?\b/,
    reasons: [
      tr('O site foi feito para você perder. Ele só existe porque a maioria perde.'),
      tr('Recuperar o que perdeu é a frase que mais custa caro em apostas.'),
      tr('Quase ganhar é uma perda com efeito sonoro.'),
      tr('O dinheiro que está na sua conta agora é o único prêmio garantido de hoje.'),
    ],
    acts: [tr('Feche o site e desinstale o aplicativo. Se quiser voltar, vai ter que pensar duas vezes.'), tr('Peça para alguém de confiança guardar seu cartão até amanhã.'), tr('Escreva num papel quanto você já perdeu. Olhe para o número.')],
    help: [BETS],
  },
  pornografia: {
    match: /porn|masturb|xvideo|site adulto|adult site|onlyfans/,
    reasons: [
      tr('A vontade está pedindo alívio, não aquela tela. Tédio, cansaço e solidão se disfarçam muito bem.'),
      tr('Cinco minutos de prazer e uma hora de arrependimento é uma troca ruim.'),
      tr('Cada vez que você não abre, a próxima vontade vem um pouco mais fraca.'),
    ],
    acts: [tr('Levante e leve o celular para outro cômodo. Deixe ele lá.'), tr('Tome um banho frio.'), tr('Vá para um lugar da casa em que tenha gente.')],
    help: [],
  },
  redes: {
    match: /rede|insta|tiktok|tik tok|twitter|facebook|youtube|celular|tela|short|reels|social media|\bphone|screen/,
    reasons: [
      tr('Não existe último vídeo. A fila é infinita de propósito.'),
      tr('Você vai abrir por um minuto e acordar daqui a uma hora.'),
      tr('Nada do que está lá vai embora se você olhar só amanhã.'),
    ],
    acts: [tr('Ponha o celular para carregar em outro cômodo.'), tr('Desinstale o aplicativo até amanhã. Sua conta continua lá.'), tr('Deixe a tela em preto e branco nas configurações de acessibilidade.')],
    help: [],
  },
  jogos: {
    match: /\bjog|game|\blol\b|free fire|roblox|fortnite|valorant/,
    reasons: [tr('Só mais uma partida é uma frase que você já ouviu antes, de você mesmo.'), tr('O jogo guarda o seu progresso. O resto da sua vida não fica pausado.'), tr('Você pode gostar do jogo e mesmo assim escolher a hora dele.')],
    acts: [tr('Desligue o aparelho na tomada, não só no botão.'), tr('Combine com alguém uma coisa fora de casa ainda hoje.'), tr('Faça agora a menor tarefa da sua agenda.')],
    help: [],
  },
  comida: {
    match: /doce|acucar|chocolate|refri|fast ?food|compuls|comer|salgad|energetic|cafe|sweet|candy|sugar|soda|junk food|snack|coffee|energy drink/,
    reasons: [tr('Fome cresce devagar. Vontade chega de repente e pede uma coisa só.'), tr('Se daqui a 15 minutos ainda for fome, coma comida de verdade, sem culpa.'), tr('Um dia fora do plano não estraga nada. E hoje você ainda está dentro dele.')],
    acts: [tr('Beba água e espere 10 minutos.'), tr('Coma uma fruta ou um pedaço de queijo primeiro.'), tr('Escove os dentes.')],
    help: [],
    warning: tr('Se você come escondido, provoca vômito ou pula refeições para compensar, isso tem tratamento e não é falta de força de vontade. Procure a UBS ou um psicólogo.'),
  },
  compras: {
    match: /compr|gast|shopping|shopee|amazon|cartao|spend|\bbuying/,
    reasons: [tr('A promoção volta. O dinheiro não.'), tr('O prazer da compra termina quando a caixa chega.'), tr('Se você ainda quiser isso daqui a três dias, aí é outra conversa.')],
    acts: [tr('Deixe no carrinho e feche a página.'), tr('Apague o cartão salvo na loja.'), tr('Passe o valor exato para a poupança agora.')],
    help: [],
  },
  outro: {
    match: /./,
    reasons: [tr('A vontade parece uma ordem, mas é só um pedido. Dá para dizer não.'), tr('Daqui a 15 minutos ela vai estar menor, você cedendo ou não.'), tr('Você não precisa decidir a vida inteira agora. Só os próximos minutos.'), tr('Ceder não resolve o que você está sentindo. Só adia e cobra depois.')],
    acts: [],
    help: [],
  },
};

export const SUGGESTED = [tr('Cigarro'), tr('Vape'), tr('Álcool'), tr('Apostas'), tr('Pornografia'), tr('Redes sociais'), tr('Doces'), tr('Jogos'), tr('Compras')];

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
    help: [...kind.help, TALK],
    warning: kind.warning || null,
  };
}

// ---------- risco de vida ----------

const CRISIS = [
  /\b(?:me|se) mat(?:ar|o|ei|asse)\b/, /suicid/, /\b(?:quero|queria|vou|penso em|pensando em|vontade de|prefiro) (?:morrer|sumir|desaparecer)\b/,
  /\b(?:acabar|acabo|terminar) com (?:a minha|minha|a) vida\b/, /\btirar (?:a )?minha vida\b/, /nao (?:quero|aguento|consigo) mais viver/,
  /\bme (?:cortar|cortei|machucar|machuquei|ferir|enforcar|jogar d)/, /overdose/, /tomei (?:muito|muitos|todos|uma cartela|varios) (?:remedio|comprimido)/,
  // Em inglês. plain() troca o apóstrofo por espaço: "don't" chega como "don t".
  /\b(?:kill|killing|hang|hanging|cut|cutting|hurt|hurting|harm|harming|shoot|shooting) (?:myself|my self)\b/, /\bend(?:ing)? (?:my (?:own )?life|it all)\b/, /\btak(?:e|ing) my (?:own )?life\b/, /self harm/, /overdos/,
  /\b(?:want|wanna|going|ready|wish i could|rather|about) (?:to )?(?:just )?(?:die|disappear|be dead)\b/, /\b(?:wish i (?:was|were)|rather be|better off) dead\b/, /better off without me/, /never been born/,
  /\bdon ?t want to (?:live|be alive|be here|exist|wake up)\b/, /\bno (?:reason|point) (?:to|in) (?:live|living)\b/, /\bcan ?t (?:go on|keep living)\b/, /(?:took|taken|swallowed) (?:too many|all (?:of )?(?:my|the)|a lot of|a (?:whole )?bottle of) (?:pills|meds|medication|medicine|tablets|sleeping pills)/,
  /(?:melhor|seria melhor) (?:se eu )?(?:estivesse morto|estar morto|nao existir|nao ter nascido)/,
];

/** Reconhece frases de risco de vida. Quando acontece, a ajuda humana aparece antes de qualquer IA. */
export const isCrisis = (text) => { const t = plain(text); return CRISIS.some((r) => r.test(t)); };

export const CRISIS_TEXT = tr`O que você escreveu é sério, e você merece falar com uma pessoa agora, não com um aplicativo. ${lang === 'pt' ? 'Ligue 188: o CVV atende de graça, 24 horas, sem julgar' : talk.phone ? `Call ${talk.phone} (${talk.name}): someone is there 24 hours a day, without judging` : 'You can find a free helpline for your country at findahelpline.com'}. Se você já se machucou ou tomou alguma coisa, ${SAY_EMERGENCY}. Se tiver alguém por perto, vá até essa pessoa e diga o que está sentindo.`;

// ---------- conversa no momento da vontade, sem modelo ----------

const REPLIES = [
  [/anxi|nervous|stress|angry|anger|\bmad\b|fight|irritat|ansios|nervos|estress|raiva|brig|irritad/, tr('Essa tensão está procurando uma saída, e o hábito antigo é a porta que você conhece. Solte o ar bem devagar, mais devagar do que puxou, cinco vezes. O corpo acalma antes da cabeça.')],
  [/\bsad\b|alone|lonel|cry|empty|depress|trist|sozinh|solid|chor|vazio|deprim/, tr`Essa hora pesa mais quando a gente está só. Escreva para uma pessoa agora, nem que seja um "oi". Se não quiser falar com conhecidos, ${lang === 'pt' ? 'o CVV atende no 188, de graça, a qualquer hora' : talk.phone ? `${talk.name} answers at ${talk.phone}, at any hour` : 'findahelpline.com shows free helplines in your country'}.`],
  [/\bbored|boredom|nothing to do|tedi|nada (?:pra|para) fazer|entediad/, tr('Tédio é um dos gatilhos mais fortes e um dos mais fáceis de enganar. Mude de lugar e comece uma coisa de dez minutos. Serve arrumar uma gaveta.')],
  [/\bjust (?:one|once|today|this)|only one|one last|last time|so (?:um|uma|hoje|dessa|essa)|uma vez|ultim/, tr('Esse "só uma vez" é a vontade negociando. Se fosse só uma, você não estaria aqui conversando comigo. Espere os 15 minutos e decida depois.')],
  [/can t (?:take|do|stand|handle)|too hard|so hard|impossible|give up|nao (?:aguento|consigo|da)|dificil|impossivel|desist/, tr('Está difícil agora, e agora é curto. Você não precisa aguentar para sempre, só até esta onda baixar. Mexa o corpo enquanto isso.')],
  [/friend|party|\bbar\b|offered|invited|amig|festa|bar\b|galera|ofereceram|me chamar/, tr('Saia de perto por dez minutos: vá ao banheiro, atenda uma ligação, dê uma volta. Quem gosta de você aceita um "hoje não" sem explicação.')],
  [/\bi (?:already )?(?:used|smoked|drank|gave in|gambled|relapsed|slipped)\b|already did|relaps|ja (?:usei|fumei|bebi|fiz|cedi|joguei|apostei)|recai/, tr('Então aconteceu, e parar agora ainda vale muito. Um deslize não desfaz os dias que você já viveu. Feche, jogue fora ou saia de perto, e me diga o que veio logo antes.')],
  [/thank|better|passed|it s gone|obrigad|valeu|melhor|passou|passando/, tr('Isso foi você, não eu. Guarde o que funcionou desta vez, porque vai servir na próxima.')],
];

/** Resposta curta e cuidadosa para o que a pessoa escreveu. Não repete a anterior. */
export function supportReply(text, streak, turn = 0) {
  if (isCrisis(text)) return CRISIS_TEXT;
  const t = plain(text);
  const match = REPLIES.find(([regex]) => regex.test(t));
  if (match) return match[1];
  const { reasons, acts } = supportFor(streak);
  if (turn % 3 === 1 && streak.reasons) return tr`Você escreveu por que quer parar: "${streak.reasons.trim()}". Isso continua valendo agora, com vontade e tudo.`;
  return `${reasons[turn % reasons.length]} ${acts[turn % acts.length]}`;
}
