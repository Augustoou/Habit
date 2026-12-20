import { html, useEffect, useRef } from '../ui.js';
import { BELOW, burn, flameWidth, FRAME } from './fire.js';

/**
 * Foguinho de um nível (0 a 12). Com level < 0 ou lit=false, aparece apagado.
 * `tight` usa só a largura da chama; sem ele, todas ocupam a mesma largura. O brilho passa da borda.
 */
export function Flame({ level = 0, size = 64, lit = true, still = false, tight = false, label = '' }) {
  const ref = useRef(null);
  const shape = Math.max(0, level);
  const on = lit && level >= 0;
  useEffect(() => burn(ref.current, { level: shape, lit: on, size, still }), [shape, on, size, still]);
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' };
  return html`<span class="flame" style=${`width:${Math.round(size * (tight ? flameWidth(shape) : 1))}px;height:${size}px`} ...${a11y}>
    <canvas ref=${ref} style=${`width:${size * FRAME}px;height:${size * FRAME}px;margin-left:${(-size * FRAME) / 2}px;bottom:${-size * BELOW}px`}></canvas>
  </span>`;
}
