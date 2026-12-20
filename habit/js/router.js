// Navegação por hash (#/treinos/abc). Funciona no GitHub Pages sem configurar servidor.

import { useEffect, useState } from './ui.js';

export function readRoute() {
  const [name = '', id = '', extra = ''] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  return { name: name || 'hoje', id, extra };
}

export const link = (name, ...rest) => `#/${[name, ...rest].filter(Boolean).map(encodeURIComponent).join('/')}`;

export function go(name, ...rest) {
  location.hash = link(name, ...rest);
}

export function useRoute() {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const update = () => {
      setRoute(readRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  return route;
}
