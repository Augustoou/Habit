// Projetos: divide em etapas, estima horas e prevê a data de término.
// A previsão se corrige sozinha com o ritmo real: quem rende 60% do planejado vê a data andar.

import { addDays, today, weekday } from './dates.js';
import { plain } from './workouts.js';

export const SIZES = {
  pequeno: { label: 'Pequeno', hint: 'alguns dias', hours: 12 },
  medio: { label: 'Médio', hint: 'algumas semanas', hours: 45 },
  grande: { label: 'Grande', hint: 'meses', hours: 140 },
};

export const SKILLS = {
  nunca: { label: 'Nunca fiz', factor: 1.9 },
  pouco: { label: 'Já fiz parecido', factor: 1.3 },
  muito: { label: 'Faço sempre', factor: 0.9 },
};

const TEMPLATES = {
  jogo: {
    match: /\b(jogo|game|roblox|unity|godot|unreal|rpg)\b/,
    steps: [['Definir a mecânica principal', 0.08], ['Fazer um protótipo jogável', 0.2], ['Criar arte e sons', 0.2], ['Montar as fases', 0.22], ['Menus, pontuação e salvamento', 0.12], ['Testar com outras pessoas e ajustar', 0.12], ['Publicar', 0.06]],
  },
  aplicativo: {
    match: /\b(app|aplicativo|android|ios|mobile|flutter|react native)\b/,
    steps: [['Definir telas e funções', 0.08], ['Desenhar as telas', 0.14], ['Preparar o ambiente e rodar um teste', 0.06], ['Montar as telas', 0.24], ['Programar dados e lógica', 0.24], ['Testar em celulares de verdade', 0.14], ['Publicar', 0.1]],
  },
  site: {
    match: /\b(site|website|pagina|landing|portfolio|blog|loja virtual|e ?commerce)\b/,
    steps: [['Definir páginas e conteúdo', 0.08], ['Desenhar as telas', 0.14], ['Montar a estrutura em HTML e CSS', 0.24], ['Programar as interações', 0.24], ['Ajustar para celular', 0.12], ['Testar e corrigir', 0.1], ['Publicar', 0.08]],
  },
  programa: {
    match: /\b(programa|software|sistema|script|codigo|bot|api|algoritmo|compilador|python|java|javascript|rust|calculadora|em c|linguagem c|c\+\+)\b/,
    steps: [['Definir o que o programa faz', 0.06], ['Preparar o ambiente e compilar um teste', 0.06], ['Estudar o que falta saber', 0.16], ['Fazer a parte principal funcionar', 0.27], ['Completar as outras funções', 0.2], ['Testar e corrigir erros', 0.15], ['Escrever o README e publicar', 0.1]],
  },
  escrita: {
    match: /\b(tcc|livro|artigo|monografia|redacao|escrever|texto|conto|roteiro|ebook)\b/,
    steps: [['Definir tema e roteiro', 0.08], ['Pesquisar e anotar fontes', 0.22], ['Escrever o primeiro rascunho', 0.34], ['Revisar e reescrever', 0.2], ['Formatar e conferir referências', 0.1], ['Entregar', 0.06]],
  },
  estudo: {
    match: /\b(estudar|aprender|curso|prova|concurso|vestibular|enem|certificacao|ingles|idioma|matematica)\b/,
    steps: [['Listar os assuntos', 0.04], ['Estudar a base', 0.26], ['Fazer exercícios da base', 0.2], ['Estudar a parte avançada', 0.22], ['Fazer simulados ou projetos de treino', 0.18], ['Revisar os erros', 0.1]],
  },
  criacao: {
    match: /\b(video|musica|desenho|design|arte|ilustracao|animacao|podcast|fotografia|logo|pintura|album)\b/,
    steps: [['Juntar referências', 0.08], ['Rascunhar', 0.16], ['Produzir a primeira versão', 0.34], ['Refinar', 0.24], ['Mostrar para alguém de fora', 0.08], ['Finalizar e publicar', 0.1]],
  },
  casa: {
    match: /\b(reformar?|pintar|movel|moveis|jardim|organizar|arrumar|montar|construir|consertar|conserto|marcenaria)\b/,
    steps: [['Medir e listar o que precisa', 0.1], ['Orçar e comprar', 0.18], ['Preparar o espaço', 0.14], ['Executar', 0.4], ['Fazer o acabamento', 0.12], ['Limpar e conferir', 0.06]],
  },
  outro: {
    match: /./,
    steps: [['Definir o resultado final', 0.08], ['Levantar o que falta saber', 0.14], ['Fazer a primeira parte', 0.26], ['Fazer o restante', 0.3], ['Revisar e corrigir', 0.14], ['Finalizar', 0.08]],
  },
};

const half = (hours) => Math.max(0.5, Math.round(hours * 2) / 2);

export function projectType(text) {
  const simple = plain(text);
  return Object.keys(TEMPLATES).find((type) => TEMPLATES[type].match.test(simple)) || 'outro';
}

/** Estimativa sem IA: um roteiro por tipo de projeto, ajustado por tamanho e experiência. */
export function estimateLocal({ name, description = '', size = 'medio', skill = 'pouco' }) {
  const text = `${name} ${description}`;
  const type = projectType(text);
  const total = SIZES[size].hours * SKILLS[skill].factor;
  const steps = TEMPLATES[type].steps.map(([title, share]) => ({ name: title, hours: half(total * share) }));
  if (type === 'programa' && /(^|\s)(em|linguagem|de)\s+c(\s|$|,|\.)/i.test(` ${text} `)) {
    steps[2].name = 'Estudar ponteiros, structs e arquivos em C';
  }
  return {
    steps,
    note: {
      nunca: 'Como é a sua primeira vez, reservei quase o dobro do tempo para aprender e refazer.',
      pouco: 'Deixei uma folga de 30% para imprevistos, porque você já fez algo parecido.',
      muito: 'Como você faz isso sempre, a estimativa ficou enxuta.',
    }[skill],
    source: 'local',
  };
}

export const totalHours = (project) => project.steps.reduce((sum, s) => sum + (+s.hours || 0), 0);

/** Horas já conquistadas. Etapa aberta conta o que foi registrado, até 90% dela. */
export function earnedHours(project, logs) {
  return project.steps.reduce((sum, step) => {
    if (step.done) return sum + step.hours;
    const worked = logs.filter((l) => l.projectId === project.id && l.stepId === step.id).reduce((s, l) => s + l.minutes, 0) / 60;
    return sum + Math.min(worked, step.hours * 0.9);
  }, 0);
}

export const currentStep = (project) => project.steps.find((s) => !s.done) || null;

/** Dias de trabalho marcados entre duas datas (inclui as duas pontas). */
function workDays(project, from, to) {
  let count = 0;
  for (let day = from; day <= to; day = addDays(day, 1)) if (project.days.includes(weekday(day))) count += 1;
  return count;
}

function walk(project, hours, perDay, from) {
  if (!project.days.length || perDay <= 0) return null;
  let left = hours;
  let day = from;
  for (let i = 0; i < 3650; i += 1) {
    if (project.days.includes(weekday(day))) {
      left -= perDay;
      if (left <= 1e-6) return day;
    }
    day = addDays(day, 1);
  }
  return null;
}

export function projectStatus(project, db, date = today()) {
  const logs = db.projectLogs.filter((l) => l.projectId === project.id);
  const total = totalHours(project);
  const earned = earnedHours(project, logs);
  const complete = project.steps.length > 0 && project.steps.every((s) => s.done);
  const worked = logs.reduce((sum, l) => sum + l.minutes, 0) / 60;
  const workedToday = logs.filter((l) => l.date === date).reduce((sum, l) => sum + l.minutes, 0) / 60;

  // Ritmo: horas registradas contra horas planejadas, só depois de três dias de trabalho.
  const yesterday = addDays(date, -1);
  const past = project.since <= yesterday ? workDays(project, project.since, yesterday) : 0;
  const plannedPast = past * project.hoursPerDay;
  const pace = past >= 3 ? Math.max(0.25, Math.min(1.3, (worked - workedToday) / plannedPast)) : 1;

  const remaining = Math.max(0, total - earned);
  const from = workedToday >= project.hoursPerDay ? addDays(date, 1) : (project.since > date ? project.since : date);
  const perDay = project.hoursPerDay * pace;
  return {
    total, earned, worked, remaining, complete, pace,
    paceKnown: past >= 3,
    percent: complete ? 100 : Math.min(99, total ? Math.round((earned / total) * 100) : 0),
    finish: complete ? null : walk(project, remaining, perDay, from),
    early: complete ? null : walk(project, remaining * 0.85, perDay, from),
    late: complete ? null : walk(project, remaining * 1.35, perDay, from),
    planned: walk(project, total, project.hoursPerDay, project.since),
  };
}
