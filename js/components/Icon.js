// Ícones do app, desenhados num quadro de 24, em traço fino.
// Os das telas seguem o desenho do Lucide (lucide.dev, licença ISC).

import { html } from '../ui.js';

const FULL = 'fill="currentColor"';

const P = {
  hoje: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M2 12h2M20 12h2M6.300 17.700l-1.400 1.400M19.100 4.900l-1.400 1.400"/>',
  treinos: '<path d="M6.500 6.500v11M17.500 6.500v11M3 9v6M21 9v6M6.500 12h11"/>',
  projetos: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"/>',
  foguinhos: '<path d="M8.500 14.500A2.500 2.500 0 0 0 11 12c0-1.400-.500-2-1-3-1.100-2.100-.200-4 2-6 .500 2.500 2 4.900 4 6.500 2 1.600 3 3.500 3 5.500a7 7 0 1 1-14 0c0-1.200.400-2.300 1-3a2.500 2.500 0 0 0 2.500 2.500z"/>',
  comida: '<path d="M3 2v7c0 1.100.900 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.100.900 2 2 2h3zm0 0v7"/>',
  sono: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>',
  corpo: '<circle cx="12" cy="4.500" r="2"/><path d="M5 9.500c4.500 1.200 9.500 1.200 14 0M12 10.500V15M12 15l-3 6M12 15l3 6"/>',
  semana: '<rect x="3" y="4.500" width="18" height="17" rx="2"/><path d="M16 2.500v4M8 2.500v4M3 10h18"/>',
  conversa: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  ajustes: '<path d="M20 7h-9M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
  saude: '<path d="M19 14c1.500-1.500 3-3.200 3-5.500A5.500 5.500 0 0 0 16.500 3c-1.800 0-3 .500-4.500 2-1.500-1.500-2.700-2-4.500-2A5.500 5.500 0 0 0 2 8.500c0 2.300 1.500 4 3 5.500l7 7z"/>',
  mais: `<circle cx="5.500" cy="12" r="1.500" ${FULL}/><circle cx="12" cy="12" r="1.500" ${FULL}/><circle cx="18.500" cy="12" r="1.500" ${FULL}/>`,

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
  agua: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.900-3-5.500s-3.500-4-4-6.500c-.500 2.500-2 4.900-4 6.500C6 11.100 5 13 5 15a7 7 0 0 0 7 7z"/>',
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
    stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: P[name] || '' }} />`;
}
