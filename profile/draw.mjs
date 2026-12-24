// Drawing kit shared by the cards: colours, the animation loop, squares, cubes, text and the SVG file itself.
import { readFileSync } from 'node:fs';
import subsetFont from 'subset-font';
import { pixelText } from './art.mjs';

/** One screen pixel at GitHub's README width (846px): grids built on it land on whole pixels and stay crisp. */
export const PX = 1280 / 846;
export const n = value => +value.toFixed(2);

// levels: empty to full squares. shades: the portrait, darkest to brightest in both modes, so it always reads as a face.
const themes = {
  light: {
    card: '#F7F3FD', border: '#DDD3EE', text: '#150C24', sub: '#665A7D', accent: '#7420D8', shadow: '#2A0B57', depth: [.16, .34],
    levels: ['#E9E1F5', '#D3BDF8', '#AE86F3', '#8733EE', '#561AA5'],
    neutrals: ['#9F93B8', '#33204F'], lit: '#A21CFF',
    shades: ['#2A0B57', '#43128A', '#5F1DBB', '#7C33DE', '#9C62EC', '#BC94F4', '#DAC3FB'],
  },
  dark: {
    card: '#0E0A16', border: '#261C38', text: '#F6F2FD', sub: '#A094B6', accent: '#BD8AFF', shadow: '#050208', depth: [.28, .52],
    levels: ['#1C142B', '#40197F', '#6A28C4', '#9440FA', '#C08CFF'],
    neutrals: ['#83769C', '#EFE7FF'], lit: '#EADBFF',
    shades: ['#2B1152', '#421A7D', '#5B25A8', '#7733D6', '#9650F5', '#B788FF', '#DCC5FF'],
  },
};
export const modes = Object.keys(themes);

const mix = (from, to, amount) => '#' + [1, 3, 5].map(i => {
  const [a, b] = [from, to].map(hex => parseInt(hex.slice(i, i + 2), 16));
  return Math.round(a + (b - a) * amount).toString(16).padStart(2, '0');
}).join('');

function palette({ card, border, text, sub, accent, shadow, depth, levels, neutrals, lit, shades }) {
  const fill = (name, colour) => `.${name}{fill:${colour};stroke:${colour}}`;
  return [
    fill('card', card), fill('text', text), fill('sub', sub), fill('accent', accent), `.border{stroke:${border};fill:${card}}`,
    `.halo{paint-order:stroke;stroke:${card};stroke-width:9px;stroke-linejoin:round}`,
    `.line{fill:none;stroke:${accent}}.ghost{fill:none;stroke:${mix(levels[0], levels[1], .35)}}.land{fill:${mix(levels[0], levels[1], .2)}}.tile{fill:${mix(card, levels[0], .55)};stroke:${border}}.selector{fill:${accent};fill-opacity:.16;stroke:${accent}}`,
    // l: a flat square. a, b, c: top, left and right face of a cube. 5 and 6 are neutral, 7 is a lit streak day.
    ...[...levels, ...neutrals, lit].map((colour, i) => fill(`l${i}`, colour) + `.a${i}{fill:${colour}}.b${i}{fill:${mix(colour, shadow, depth[0])}}.c${i}{fill:${mix(colour, shadow, depth[1])}}`),
    ...shades.map((colour, i) => fill(`s${i}`, colour)),
    // a raised square: its face, its lower side, the light on its upper edge
    fill('face', levels[3]), fill('side', mix(levels[3], shadow, .5)), fill('edge', mix(levels[3], '#FFFFFF', .5)),
    `.beam{stop-color:${lit}}`,
  ].join('');
}

/**
 * The animation of one card: everything shares a loop of `loop` seconds and goes hidden, in at `at`, held, out near the end.
 * Each call returns the classes for one element. The still drawing is the finished card: without these rules nothing moves.
 */
export function motion(loop) {
  const rules = new Map();
  const at = seconds => `${n(Math.min(Math.max(seconds, 0), loop) / loop * 100)}%`;
  const end = start => loop - 1.2 + Math.min(start, 5) * .1; // the clearing ripples in the order of the build
  const add = (kind, key, frames) => {
    const name = kind + String(key).replace(/\W/g, '_');
    rules.set(name, `@keyframes ${name}{${frames}}.${name}{animation-name:${name}}`);
    return `${kind} ${name}`;
  };
  const stay = 'opacity:1;transform:none';
  const enter = (kind, from, ease, length, to = from) => start => add(kind, Math.round(start * 25),
    `0%,${at(start)}{opacity:0;transform:${from};animation-timing-function:${ease}}` +
    `${at(start + length)},${at(end(start))}{${stay};animation-timing-function:ease-in}` +
    `${at(end(start) + .4)},to{opacity:0;transform:${to}}`);
  return {
    loop,
    /** A square grows in place. */
    pop: enter('p', 'scale(0)', 'cubic-bezier(.3,1.7,.5,1)', .35),
    /** A block falls and bounces. */
    drop: start => add('d', Math.round(start * 25),
      `0%,${at(start)}{opacity:0;transform:translateY(-90px);animation-timing-function:cubic-bezier(.5,0,.9,.6)}${at(start + .08)}{opacity:1}` +
      `${at(start + .3)}{transform:none;animation-timing-function:ease-out}${at(start + .38)}{transform:translateY(-6px);animation-timing-function:ease-in}` +
      `${at(start + .46)},${at(end(start))}{${stay};animation-timing-function:ease-in}${at(end(start) + .4)},to{opacity:0;transform:translateY(-24px)}`),
    /** Fades in where it is. */
    appear: enter('o', 'none', 'ease-out', .3),
    /** Grows upwards from its base. */
    rise: enter('r', 'scaleY(0)', 'cubic-bezier(.2,.8,.3,1)', .45),
    /** Flies in from the element's own --from and leaves towards its --to. */
    fly: enter('m', 'var(--from)', 'cubic-bezier(.15,.75,.25,1)', .9, 'var(--to)'),
    /** The two sides of a flipping tile. */
    front: start => add('f', Math.round(start * 25),
      `0%,${at(start + .16)}{transform:scaleX(0);animation-timing-function:cubic-bezier(.2,1.5,.5,1)}${at(start + .42)},${at(end(start))}{transform:none}${at(end(start) + .16)},to{transform:scaleX(0)}`),
    back: start => add('k', Math.round(start * 25),
      `0%,${at(start)}{transform:none;animation-timing-function:ease-in}${at(start + .16)},${at(end(start) + .16)}{transform:scaleX(0)}${at(end(start) + .32)},to{transform:none}`),
    /** A cover the colour of the card uncovers `steps` letters, like typing. */
    type: (start, steps, speed = .03) => add('v', `${Math.round(start * 25)}_${steps}`,
      `0%,${at(start)}{transform:none;animation-timing-function:steps(${steps})}${at(start + steps * speed)},${at(end(start))}{transform:scaleX(0)}${at(end(start) + .3)},to{transform:none}`),
    /** Present only between `start` and `stop`. */
    show: (start, stop, fade = .3) => add('g', `${Math.round(start * 25)}_${Math.round(stop * 25)}`,
      `0%,${at(start)}{opacity:0}${at(start + fade)},${at(stop - fade)}{opacity:1}${at(stop)},to{opacity:0}`),
    /** Free keyframes on the same loop: [[seconds, css], ...]. */
    path: (key, frames) => add('x', key, frames.map(([seconds, css]) => `${at(seconds)}{${css}}`).join('')),
    css: () => rules.size ? `@media (prefers-reduced-motion:no-preference){.p,.d,.o,.r,.m,.f,.k,.v,.g,.x{animation:${loop}s infinite both}${[...rules.values()].join('')}}` : '',
  };
}

export const rect = (x, y, width, height, cls, { r = 0, attrs = '' } = {}) =>
  `<rect class="${cls}" x="${n(x)}" y="${n(y)}" width="${n(width)}" height="${n(height)}"${r ? ` rx="${n(r)}"` : ''}${attrs && ' ' + attrs}/>`;
export const path = (d, cls, attrs = '') => `<path class="${cls}" d="${d}"${attrs && ' ' + attrs}/>`;
export const group = (content, cls = '', attrs = '') => `<g${cls && ` class="${cls}"`}${attrs && ' ' + attrs}>${content}</g>`;
export const move = (x, y) => `transform="translate(${n(x)} ${n(y)})"`;

export const escape = string => String(string).replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);
/** JetBrains Mono: every letter is 0.6em wide. */
export const textWidth = (string, size) => [...string].length * size * .6;
export const text = (x, y, string, size, cls = 'text', { bold = false, anchor = '' } = {}) =>
  `<text class="${cls}${bold ? ' bold' : ''}" x="${n(x)}" y="${n(y)}" font-size="${size}"${anchor && ` text-anchor="${anchor}"`}>${escape(string)}</text>`;
/** Text that types itself in. */
export const typed = (m, start, x, y, string, size, cls, options = {}) => text(x, y, string, size, cls, options) +
  rect(x - 3, y - size, textWidth(string, size) * (options.bold ? 1.02 : 1) + 5, size * 1.36, `${options.on ?? 'card'} cover ${m.type(start, [...string].length, options.speed)}`);

/**
 * A grid whose unit is one cell, so a square costs a few characters and many squares make one path.
 * Everything inside `wrap`, animations included, is measured in cells.
 */
export function lattice(x, y, pitchPx, gapPx) {
  const pitch = pitchPx * PX, full = 1 - gapPx / pitchPx, side = Math.floor((full - .2) * 10) / 10, round = +(full - side).toFixed(3);
  return {
    pitch,
    d: cells => cells.map(([col, row]) => `M${col} ${row}h${side}v${side}h-${side}z`).join(''),
    /** A whole field of squares as dashed rows: two crossed dashes leave the corners cut. */
    field(cols, rows, cls) {
      const lines = from => Array.from({ length: rows }, (_, row) => `M${from} ${n(row + side / 2)}H${n(cols - .3)}`).join('');
      return path(lines(0), cls, `stroke-width="${n(full)}" stroke-dasharray="${side} ${n(1 - side)}"`) +
        path(lines(n(-round / 2)), cls, `stroke-width="${side}" stroke-dasharray="${n(full)} ${n(1 - full)}"`);
    },
    wrap: content => `<g transform="translate(${n(x + round / 2 * pitch)} ${n(y + round / 2 * pitch)}) scale(${+pitch.toFixed(4)})" stroke-width="${round}" stroke-linejoin="round">${content}</g>`,
  };
}

/** Sharp little squares of the pixel font, as one path. */
export const pixels = (cells, pitch, size, x, y) =>
  cells.map(([col, row]) => `M${n(x + col * pitch)} ${n(y + row * pitch)}h${n(size)}v${n(size)}h${n(-size)}z`).join('');

/** Isometric cube: (x, y) is the centre of its top face, a half its width, h its height. */
export const cube = (x, y, a, h, level) =>
  path(`M${n(x - a)} ${n(y)}l${n(a)} ${n(a / 2)}v${n(h)}l${n(-a)} ${n(-a / 2)}z`, `b${level}`) +
  path(`M${n(x + a)} ${n(y)}l${n(-a)} ${n(a / 2)}v${n(h)}l${n(a)} ${n(-a / 2)}z`, `c${level}`) +
  path(diamond(x, y, a), `a${level}`);
export const diamond = (x, y, a) => `M${n(x)} ${n(y - a / 2)}l${n(a)} ${n(a / 2)}l${n(-a)} ${n(a / 2)}l${n(-a)} ${n(-a / 2)}z`;

/** Card title in the pixel font, its columns popping in from the left, and the command that would print the card. */
export function title(m, string, command = '', x = 36, y = 34) {
  const pitch = 3 * PX, cells = pixelText(string);
  const columns = [...new Set(cells.map(([col]) => col))];
  const letters = columns.map(col => path(pixels(cells.filter(c => c[0] === col), pitch, pitch + .3, x, y), `text ${m.pop(col * .012)}`)).join('');
  const width = (Math.max(...columns) + 1) * pitch;
  return letters + (command && typed(m, .3, x + width + 20, y + 7 * pitch - 5, command, 17, 'sub'));
}

/** Small note in the top right corner of the cards that show numbers nobody fetched. */
export const sampleLabel = (data, width) => data.sample
  ? rect(width - 158, 32, 122, 28, 'border', { r: 6, attrs: 'stroke-width="1.5"' }) + text(width - 97, 51, 'Sample data', 14, 'sub', { anchor: 'middle' })
  : '';

const fontFile = weight => readFileSync(new URL(`../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${weight}-normal.woff2`, import.meta.url));
const fonts = { 400: fontFile(400), 700: fontFile(700) };

/** JetBrains Mono cut down to the letters this card uses, without ligatures so "->" stays two characters. */
async function fontFaces(body) {
  const letters = { 400: '', 700: '' };
  for (const [, cls, string] of body.matchAll(/<text class="([^"]*)"[^>]*>([^<]*)</g))
    letters[/\bbold\b/.test(cls) ? 700 : 400] += string.replace(/&(amp|lt|gt|quot);/g, (_, name) => ({ amp: '&', lt: '<', gt: '>', quot: '"' })[name]);
  const faces = await Promise.all(Object.entries(letters).filter(([, used]) => used).map(async ([weight, used]) => {
    const font = await subsetFont(fonts[weight], used, { targetFormat: 'woff2', keepFeatures: [], noHinting: true });
    return `@font-face{font-family:"JetBrains Mono";font-weight:${weight};src:url(data:font/woff2;base64,${font.toString('base64')}) format("woff2")}`;
  }));
  return faces.join('');
}

/** The finished card in both modes: { light, dark }. */
export async function card({ width, height, label, m, body, css = '' }) {
  const frame = rect(.75, .75, width - 1.5, height - 1.5, 'border', { r: 14, attrs: 'stroke-width="1.5"' });
  const faces = await fontFaces(body);
  const base = 'text{font-family:"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace;stroke:none;white-space:pre}.bold{font-weight:700}' +
    '.p,.d,.r,.m,.f,.k,.cover{transform-box:fill-box;transform-origin:50% 50%}.r{transform-origin:50% 100%}.cover{transform-origin:100% 50%;transform:scaleX(0)}.k{transform:scaleX(0)}.g{opacity:0}';
  return Object.fromEntries(modes.map(mode => [mode,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" stroke-width="0" role="img" aria-label="${escape(label)}">` +
    `<style>${faces}${base}${palette(themes[mode])}${m.css()}${css}</style>${frame}${body}</svg>\n`]));
}
