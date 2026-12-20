// Ícones do app, desenhados num quadro de 24. Os do menu são cheios, para ler bem dentro do quadradinho colorido.

import { html } from '../ui.js';

const FULL = 'fill="currentColor"';

const P = {
  hoje: `<circle cx="12" cy="12" r="4.300" ${FULL}/><path d="M12 2.800v1.900M12 19.300v1.900M2.800 12h1.900M19.300 12h1.900M5.500 5.500l1.300 1.300M17.200 17.200l1.300 1.300M18.500 5.500l-1.300 1.300M6.800 17.200l-1.300 1.300"/>`,
  treinos: '<path d="M8 12h8"/><path d="M6.300 7.200v9.600M17.700 7.200v9.600" stroke-width="3.400"/><path d="M2.900 10.200v3.600M21.100 10.200v3.600" stroke-width="2.600"/>',
  projetos: `<path d="M6 21V3.500"/><path d="M6 4.500h11.500l-2.700 4 2.700 4H6Z" ${FULL}/>`,
  foguinhos: `<path d="M12 21.200c-4.200 0-7-2.800-7-6.500 0-3.700 3.200-5.200 4.200-8.600.300-1.100.200-2.100.100-3.300 3.300 1.400 5.300 4.300 5.600 7 .900-.400 1.300-1.200 1.500-2.200 1.700 1.800 2.600 4.200 2.600 6.900 0 3.900-2.800 6.700-7 6.700Z" ${FULL}/>`,
  comida: '<path d="M8 3v18M4.700 3v4.300a3.300 3.300 0 0 0 6.600 0V3"/><path d="M17.500 21V3c-2.300 1-3.600 3.600-3.600 7.200v3.300h3.600" stroke-width="2.400"/>',
  sono: `<path d="M20 14.600A8.300 8.300 0 0 1 9.400 4a8.300 8.300 0 1 0 10.600 10.600Z" ${FULL}/>`,
  corpo: `<circle cx="12" cy="5" r="2.500" ${FULL}/><path d="M4.800 9.800c4.400 1.300 10 1.300 14.400 0M12 10.800V15M12 15l-3.200 6M12 15l3.200 6" stroke-width="2.500"/>`,
  semana: '<path d="M5.500 19v-5.500M12 19V5M18.500 19V9.500" stroke-width="4"/>',
  conversa: `<path d="M20.500 11.200c0 4.200-3.800 7.500-8.500 7.500-1 0-2-.100-2.900-.400l-4.600 2 1.200-4.200a6.900 6.900 0 0 1-2.200-4.900c0-4.200 3.800-7.500 8.500-7.500s8.500 3.300 8.500 7.500Z" ${FULL}/>`,
  ajustes: `<path d="M4 7.500h8M18.500 7.500H20M4 16.500h1.500M12 16.500h8"/><circle cx="15.200" cy="7.500" r="2.600" ${FULL}/><circle cx="8.800" cy="16.500" r="2.600" ${FULL}/>`,
  mais: `<circle cx="5.500" cy="12" r="1.600" ${FULL}/><circle cx="12" cy="12" r="1.600" ${FULL}/><circle cx="18.500" cy="12" r="1.600" ${FULL}/>`,

  novo: '<path d="M12 5v14M5 12h14"/>',
  ok: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  fechar: '<path d="m6 6 12 12M18 6 6 18"/>',
  voltar: '<path d="m14.500 5-7 7 7 7"/>',
  abrir: '<path d="m9.500 5 7 7-7 7"/>',
  baixo: '<path d="m5 9.500 7 7 7-7"/>',
  tocar: `<path d="M8 5.500v13l10.500-6.500Z" ${FULL}/>`,
  pausar: '<path d="M8.500 5.500v13M15.500 5.500v13" stroke-width="3"/>',
  parar: `<rect x="7" y="7" width="10" height="10" rx="1.500" ${FULL}/>`,
  relogio: '<circle cx="12" cy="12" r="8.200"/><path d="M12 7.500V12l3 2"/>',
  calendario: '<path d="M5 6.500h14V19a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1ZM5 10.500h14M9 4v4M15 4v4"/>',
  quadro: '<path d="M5 5h3.600v14H5ZM10.700 5h3.600v9h-3.600ZM16.400 5H20v11.500h-3.600Z"/>',
  bandeira: `<path d="M6 20.500V4"/><path d="M6 4.800h11.500l-2.600 3.800 2.600 3.800H6Z" ${FULL}/>`,
  repetir: '<path d="M4.500 11a7.500 7.500 0 0 1 13.300-3.500M19.500 13a7.500 7.500 0 0 1-13.300 3.500"/><path d="M18.500 3.800v4.200h-4.200M5.500 20.200V16h4.200"/>',
  apagar: '<path d="M5 7h14M10 7V4.500h4V7M7 7l.800 12.500h8.400L17 7"/>',
  editar: '<path d="m5 19 .800-3.800L16 5l3 3L8.800 18.200 5 19Z"/>',
  foto: '<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4Z"/><circle cx="12" cy="13" r="3.300"/>',
  video: '<path d="M4 7h11v10H4ZM15 10.500l5-2.500v8l-5-2.500"/>',
  enviar: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  telefone: '<path d="M7 4.500 9.500 9 8 10.800c1 2.200 3 4.200 5.200 5.200L15 14.500l4.500 2.500c0 2-1.500 3-3 3C10 20 4 14 4 7.500c0-1.500 1-3 3-3Z"/>',
  subir: '<path d="M12 15.500v-11M7 9l5-5 5 5M5 19.500h14"/>',
  agua: `<path d="M12 3c3.800 4.600 6.500 7.800 6.500 11.400a6.500 6.500 0 0 1-13 0C5.500 10.800 8.200 7.600 12 3Z" ${FULL}/>`,
  celular: '<path d="M7.500 3.500h9v17h-9ZM11 17.500h2"/>',
  brilho: `<path d="M11 3.500c.700 4.400 2.600 6.300 7 7-4.400.700-6.300 2.600-7 7-.700-4.400-2.600-6.300-7-7 4.400-.700 6.300-2.600 7-7Z" ${FULL}/><path d="M18.500 15.500v5M16 18h5"/>`,
  alvo: `<circle cx="12" cy="12" r="8.200"/><circle cx="12" cy="12" r="3.400" ${FULL}/>`,
  nuvem: `<path d="M7.200 18.600h9.700a4.300 4.300 0 0 0 .700-8.540A6 6 0 0 0 6 11.200a3.750 3.750 0 0 0 1.200 7.400Z" ${FULL}/>`,
  trofeu: `<path d="M7.500 4h9v5.200a4.500 4.500 0 0 1-9 0Z" ${FULL}/><path d="M7.500 5.700H4.600c0 2.800 1.100 4.300 3.300 4.600M16.500 5.700h2.900c0 2.800-1.100 4.300-3.300 4.600M12 13.700v5.800M8.300 20h7.400"/>`,
  sino: '<path d="M6.500 16.500V11a5.500 5.500 0 0 1 11 0v5.500l1.500 1.500H5ZM10.200 20.500h3.600"/>',
  escudo: '<path d="M12 3.500 5 6v5.500c0 4.500 3 7.500 7 9 4-1.500 7-4.500 7-9V6Z"/>',
};

export function Icon({ name, size = 24 }) {
  return html`<svg class="icon" width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="2.100" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: P[name] || '' }} />`;
}
