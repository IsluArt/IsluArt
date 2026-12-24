// Draws every card twice (light and dark) into profile/cards/ and writes README.md. Edit config.json, not this output.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import * as logos from 'simple-icons';
import { lineIcons, pixelText, pusher } from './art.mjs';
import { PX, card, cube, diamond, escape, group, lattice, modes, motion, move, n, path, pixels, rect, sampleLabel, text, textWidth, title, typed } from './draw.mjs';
import { languageSquares, random, sampleData, streaks, towerBlocks } from './stats.mjs';

const file = name => new URL(name, import.meta.url);
const config = JSON.parse(readFileSync(file('config.json')));
const data = existsSync(file('data/github.json')) ? JSON.parse(readFileSync(file('data/github.json'))) : sampleData(config.username);

/** The portrait as 40 rows of shades 0-6, null where the photo is transparent. */
async function portrait() {
  const { data: pixels, info } = await sharp(readFileSync(file('photo.png'))).resize(40, 40, { fit: 'cover' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return Array.from({ length: 1600 }, (_, i) => {
    const [r, g, b, alpha] = pixels.subarray(i * info.channels);
    return alpha < 128 ? null : Math.round((.2126 * r + .7152 * g + .0722 * b) / 255 * 6);
  });
}

/** Small squares that rise and fade on their own clocks, like the ones around an Enderman. */
const ender = (next, count, x, y, width, height) => Array.from({ length: count }, (_, i) => {
  const side = 4 + Math.floor(next() * 3) * 1.5, seconds = 3 + next() * 3;
  return rect(x + next() * width, y + next() * height, side, side, `l${3 + i % 2} ender`,
    { attrs: `opacity="0" style="--x:${Math.round(next() * 50 - 25)}px;animation-duration:${n(seconds)}s;animation-delay:${n(-next() * seconds)}s"` });
}).join('');
const enderCss = '@media (prefers-reduced-motion:no-preference){.ender{animation:ender 4s linear infinite}' +
  '@keyframes ender{0%{opacity:0;transform:none}20%{opacity:.9}to{opacity:0;transform:translate(var(--x),-130px)}}}';

async function header() {
  const m = motion(14), next = random(config.username), width = 1280, height = 420;
  const top = 19 * PX, parts = [];

  // The face: cells of one shade that arrive together share a path, so 800 squares need only 90 animations.
  const left = 24 * PX, face = lattice(left, top, 6, 1), shades = await portrait(), swarm = new Map();
  shades.forEach((shade, i) => {
    if (shade === null) return;
    const at = [i % 40, Math.floor(i / 40)], wave = Math.floor((Math.hypot(at[0] - 20, at[1] - 22) + next() * 9) / 1.5);
    swarm.set(`${shade} ${wave}`, [...(swarm.get(`${shade} ${wave}`) ?? []), at]);
  });
  const all = Array.from({ length: 1600 }, (_, i) => [i % 40, Math.floor(i / 40)]);
  const flock = [...swarm].map(([key, cells]) => {
    const [shade, wave] = key.split(' ').map(Number), angle = next() * 2 * Math.PI, far = 6 + next() * 16;
    const from = `translate(${n(Math.cos(angle) * far)}px,${n(Math.sin(angle) * far)}px) rotate(${Math.round(next() * 120 - 60)}deg)`;
    const to = `translate(${n(2 + next() * 7)}px,${n(-4 - next() * 10)}px)`;
    return path(face.d(cells), `s${shade} ${m.fly(wave * .045)}`, `style="--from:${from};--to:${to}"`);
  });
  // The glasses catch the light, one diagonal after the other.
  const glint = (config.photo?.lenses ?? []).flatMap(([col, row, w, h]) => Array.from({ length: w + h - 1 }, (_, d) => {
    const cells = Array.from({ length: h }, (_, r) => [col + d - r, row + r]).filter(([c, r]) => c >= col && c < col + w && shades[r * 40 + c] > 1);
    return cells.length ? path(face.d(cells), `s6 ${m.show(5.4 + d * .045, 5.8 + d * .045, .12)}`) : '';
  }));
  parts.push(face.wrap(face.field(40, 40, 'l0') + flock.join('') + glint.join('')));

  // The name on a random contribution graph. Its squares leave the face one column at a time.
  const lit = pixelText(config.name), nameCols = Math.max(...lit.map(c => c[0])) + 1;
  const pitchPx = Math.min(18, Math.floor(522 / (nameCols + 2))), gridX = 298 * PX, graph = lattice(gridX, top, pitchPx, 2);
  const cols = Math.floor(522 / pitchPx), rows = Math.round(162 / pitchPx), firstRow = Math.floor((rows - 7) / 2);
  const letters = new Set(lit.map(([c, r]) => `${c + 1} ${r + firstRow}`));
  const arrives = col => .9 + col * 1.4 / nameCols;
  const grid = Array.from({ length: cols * rows }, (_, i) => [i % cols, Math.floor(i / cols), next()]);
  const quiet = grid.filter(([c, r, level]) => level > .82 && !letters.has(`${c} ${r}`));
  const noise = Array.from({ length: cols }, (_, col) => {
    const calm = arrives(Math.min(col, nameCols)) + .5, back = 12.6 + col * .02;
    const byLevel = [1, 2, 3, 4].map(level => [level, grid.filter(([c, , v]) => c === col && Math.min(4, Math.floor((v - .31) * 7.3)) === level)]);
    return group(byLevel.filter(([, cells]) => cells.length).map(([level, cells]) => path(graph.d(cells), `l${level}`)).join(''),
      m.path(`noise${col}`, [[0, 'opacity:1'], [calm, 'opacity:1'], [calm + .5, 'opacity:0'], [back, 'opacity:0'], [back + .5, 'opacity:1'], [14, 'opacity:1']]), 'opacity="0"');
  });
  parts.push(graph.wrap(path(graph.d(grid), 'l0') + path(graph.d(quiet), 'l1') + noise.join('')));

  const { pitch } = graph, size = pitch - 2 * PX, bright = all.filter((_, i) => shades[i] > 3);
  const place = ([c, r]) => [gridX + (c + 1) * pitch, top + (r + firstRow) * pitch - 3 * PX];
  parts.push(`<defs><g id="block">${rect(0, 3 * PX, size, size, 'side', { r: 4 }) + rect(0, 0, size, size, 'edge', { r: 4 }) + rect(0, PX, size, size - PX, 'face', { r: 4 })}</g></defs>`);
  for (const at of lit) {
    const [x, y] = place(at), [col, row] = bright[Math.floor(next() * bright.length)];
    const from = `translate(${Math.round(left + col * face.pitch - x - size / 2)}px,${Math.round(top + row * face.pitch - y - size / 2)}px) scale(.3)`;
    parts.push(group(`<use href="#block" x="${n(x)}" y="${n(y)}"/>`, m.fly(arrives(at[0])), `style="--from:${from};--to:translate(0,-26px) scale(.2)"`));
  }

  // A soft light sweeps across the name, twice in each loop.
  const start = 'transform:none', stop = `transform:translateX(${Math.round(cols * pitch + 320)}px)`;
  const sweep = m.path('sweep', [[0, start], [3.4, start], [4.7, stop], [8.6, stop], [8.61, start], [9.9, stop], [14, stop]]);
  const shape = lit.map(place).map(([x, y]) => `M${n(x)} ${n(y)}h${n(size)}v${n(size)}h${n(-size)}z`).join('');
  parts.push(`<clipPath id="name"><path d="${shape}"/></clipPath><linearGradient id="light">` +
    [[0, 0], [.5, .5], [1, 0]].map(([offset, opacity]) => `<stop offset="${offset}" stop-color="#fff" stop-opacity="${opacity}"/>`).join('') + '</linearGradient>' +
    group(path(`M${n(gridX - 300)} ${n(top + rows * pitch)}l90 ${n(-rows * pitch - 20)}h200l-90 ${n(rows * pitch + 20)}z`, sweep, 'fill="url(#light)"'), '', 'clip-path="url(#name)"'));

  const textX = gridX + pitch, roleY = top + rows * pitch + 38 * PX, placeY = roleY + 27 * PX;
  parts.push(typed(m, 1.2, textX, roleY, config.role, 34, 'text', { bold: true, speed: .05 }),
    group(rect(textX + textWidth(config.role, 34) + 10, roleY - 26, 16, 30, 'accent cursor'), m.appear(1.6)),
    rect(textX, placeY - 13, 13, 13, `face ${m.pop(1.6)}`, { r: 3 }), typed(m, 1.7, textX + 24, placeY, config.location, 20, 'sub'));

  parts.push(ender(next, 16, left - 10, top + 12 * face.pitch, 42 * face.pitch, 28 * face.pitch));
  const css = enderCss + '@media (prefers-reduced-motion:no-preference){.cursor{animation:blink 1s steps(1) infinite}@keyframes blink{50%{opacity:0}}}';
  return { width, height, m, css, body: parts.join(''), label: `${config.name}. ${config.role}. ${config.location}` };
}

/** A dotted line of small squares, from x to end. */
const leader = (x, end, y, cls) => path(Array.from({ length: Math.max(0, Math.floor((end - x) / (6 * PX))) }, (_, i) =>
  `M${n(x + i * 6 * PX)} ${n(y)}h${n(2 * PX)}v${n(2 * PX)}h${n(-2 * PX)}z`).join(''), cls);

function about() {
  const m = motion(12), width = 1280, row = 54, height = 90 + config.about.length * row + 12;
  const y = i => 118 + i * row, x = commit => commit?.branch ? 86 : 52, when = i => .25 + i * .32;
  const parts = [title(m, 'about', 'git log --graph')];
  parts.push(rect(24, y(0) - 27, width - 48, 46, 'tile', { r: 10, attrs: 'stroke-width="1.5"' }));

  // The branch line: squares that appear downwards, at the pace of the commits. Side branches leave main and come back.
  const dots = (points, first, last) => {
    const squares = [];
    for (let p = 1; p < points.length; p++) {
      const [[ax, ay], [bx, by]] = [points[p - 1], points[p]], count = Math.round(Math.hypot(bx - ax, by - ay) / (6 * PX));
      for (let i = p === 1 ? 0 : 1; i <= count; i++) squares.push([ax + (bx - ax) * i / count, ay + (by - ay) * i / count]);
    }
    return squares.map(([px, py], i) => rect(px - 1.5 * PX, py - 1.5 * PX, 3 * PX, 3 * PX, `l3 ${m.pop(first + (last - first) * i / squares.length)}`, { r: 1.2 })).join('');
  };
  const main = config.about.map((commit, i) => ({ ...commit, i })).filter(c => !c.branch);
  main.slice(1).forEach((commit, k) => parts.push(dots([[52, y(main[k].i) + 6], [52, y(commit.i) - 12]], when(main[k].i), when(commit.i))));
  config.about.forEach((commit, i) => {
    if (!commit.branch) return;
    const before = Math.max(0, i - 1), after = Math.min(config.about.length - 1, i + 1);
    parts.push(dots([[56, y(before) + 14], [86, y(i) - 22], [86, y(i) - 14]], when(before), when(i)), dots([[86, y(i) + 8], [86, y(i) + 16], [56, y(after) - 18]], when(i), when(after)));
  });

  config.about.forEach((commit, i) => {
    const on = i ? 'card' : 'tile', hash = createHash('sha1').update(commit.message + commit.date).digest('hex').slice(0, 7), base = y(i) + 6;
    parts.push(group(cube(x(commit), y(i) - 6, 11, 11, i ? 3 : 4), m.pop(when(i))));
    parts.push(typed(m, when(i) + .1, 124, base, hash, 18, 'sub', { on }));
    let at = 124 + textWidth(hash, 18) + 20;
    if (!i) { parts.push(typed(m, when(i) + .2, at, base, '(HEAD -> main)', 18, 'accent', { bold: true, on })); at += textWidth('(HEAD -> main)', 18) + 14; }
    parts.push(typed(m, when(i) + .3, at, base, commit.message, 19, 'text', { bold: true, on, speed: .012 }));
    const end = width - 40 - textWidth(commit.date, 17);
    parts.push(group(leader(at + textWidth(commit.message, 19) + 22, end - 14, base - 7, 'l1') + text(end, base, commit.date, 17, 'sub'), m.appear(when(i) + .8)));
  });
  return { width, height, m, body: parts.join(''), label: `About: ${config.about.map(c => `${c.message} (${c.date})`).join('; ')}` };
}

/** A logo from simple-icons or, when it has none, the line icon of the same name. Drawn on a 24x24 square. */
function logo(name, x, y, size) {
  const icon = logos[`si${name[0].toUpperCase()}${name.slice(1)}`];
  if (!icon && !lineIcons[name]) throw new Error(`config.json: no icon called "${name}". Use a slug from simpleicons.org or add a line icon in art.mjs.`);
  const place = `transform="translate(${n(x)} ${n(y)}) scale(${n(size / 24)})"`;
  return icon ? path(icon.path, 'accent', place) : path(lineIcons[name], 'line', `${place} stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"`);
}

function stack() {
  const m = motion(14), next = random('stack'), width = 1280, tile = 93 * PX, pitch = 101 * PX, top = 86;
  const left = 23 * PX + Math.max(0, 8 - config.stack.length) * pitch / 2; // a single short row is centred
  const rows = Math.ceil(config.stack.length / 8), height = Math.round(top + rows * pitch + 14);
  const at = i => [left + i % 8 * pitch, top + Math.floor(i / 8) * pitch];
  const back = lattice(tile / 2 - 25 * PX, tile / 2 - 25 * PX, 18, 4);
  const parts = [title(m, 'stack', 'ls ~/stack'), `<defs><g id="back">${rect(0, 0, tile, tile, 'l0', { r: 12 })}${back.wrap([1, 2, 3].map(level =>
    path(back.d([[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]].filter((_, i) => [3, 1, 2, 1, 3, 1, 2, 1, 3][i] === level)), `l${level}`)).join(''))}</g></defs>`];
  config.stack.forEach(({ name, icon }, i) => {
    const [x, y] = at(i), size = Math.min(17, (tile - 12) / (name.length * .6)), start = .1 + i * .055;
    parts.push(group(rect(x, y, tile, tile, 'tile', { r: 12, attrs: 'stroke-width="1.5"' }) + logo(icon, x + tile / 2 - 28, y + 24, 56) +
      text(x + tile / 2, y + tile - 18, name, n(size), 'text', { bold: true, anchor: 'middle' }), m.front(start)));
    parts.push(group(`<use href="#back" x="${n(x)}" y="${n(y)}"/>`, m.back(start)));
  });
  // Like scrolling a hotbar: a selector hops over the tiles while the card rests.
  const count = config.stack.length, from = 2.6, step = Math.min(.5, (12.4 - from) / count);
  const hops = config.stack.map((_, i) => { const [x, y] = at(i); return [from + i * step, `opacity:1;transform:translate(${n(x - left)}px,${n(y - top)}px)`]; });
  parts.push(rect(left, top, tile, tile, `selector ${m.path('hop', [[0, 'opacity:0'], ...hops, [from + count * step, 'opacity:0'], [14, 'opacity:0']])}`, { r: 12, attrs: 'opacity="0" stroke-width="5"' }));
  return { width, height, m, css: '.selector{animation-timing-function:step-end!important}', body: parts.join(''), label: `Stack: ${config.stack.map(s => s.name).join(', ')}` };
}

function stats() {
  const m = motion(12), width = 630, height = 420, a = 34, h = 21, base = 338;
  const bars = [['commits', data.commits], ['PRs', data.pullRequests], ['issues', data.issues], ['stars', data.stars], ['repos', data.repos]];
  const blocks = towerBlocks(bars.map(([, value]) => value));
  const parts = [title(m, 'stats', 'each block doubles'), sampleLabel(data, width)];
  bars.forEach(([name, value], i) => {
    const x = 36 + a + i * 122.5, start = .25 + i * .2, top = base - blocks[i] * h, number = value.toLocaleString('en-US');
    // The outline of a full tower, like a building plan: the real blocks fall into it.
    const floors = Array.from({ length: 11 }, (_, k) => `M${x - a} ${base - k * h}l${a} ${a / 2}l${a} ${-a / 2}`).join('');
    parts.push(path(`${floors}M${x - a} ${base}v${-10 * h}l${a} ${-a / 2}l${a} ${a / 2}v${10 * h}M${x} ${base + a / 2}v${-10 * h}`, 'ghost', 'stroke-width="1.5"'));
    for (let k = 0; k < blocks[i]; k++) parts.push(group(cube(x, base - (k + 1) * h, a, h, blocks[i] === 1 ? 3 : 2 + Math.round(2 * k / (blocks[i] - 1))), m.drop(start + k * .15)));
    parts.push(group(text(x, top - a / 2 - 11, number, n(Math.min(28, 112 / (number.length * .6))), `${value ? 'text' : 'sub'} halo`, { bold: true, anchor: 'middle' }), m.pop(start + blocks[i] * .15 + .2)));
    parts.push(text(x, base + a / 2 + 32, name, 17, 'sub', { anchor: 'middle' }));
  });
  return { width, height, m, body: parts.join(''), label: `Stats${data.sample ? ' (sample data)' : ''}: ${bars.map(([name, value]) => `${name} ${value}`).join(', ')}` };
}

function languages() {
  const m = motion(12), width = 630, height = 420, a = 21, rise = 14, list = languageSquares(data.languages);
  const at = (row, col) => [width / 2 + (col - row) * a, 100 + (col + row) * a / 2];
  const colour = [3, 4, 1, 6, 2, 5], parts = [title(m, 'languages', '1 block = 1%'), sampleLabel(data, width)];
  const owner = list.flatMap((language, i) => Array(language.squares).fill(colour[i]));
  parts.push(path(Array.from({ length: 100 }, (_, i) => diamond(...at(Math.floor(i / 10), i % 10), a - 1.5)).join(''), 'l0'));
  // Back to front by diagonals, so near blocks cover far ones; a wave runs through them while the card rests.
  for (let s = 0; s < 19; s++) {
    let blocks = '';
    for (let row = Math.max(0, s - 9); row <= Math.min(9, s); row++) {
      const i = row * 10 + s - row, [x, y] = at(row, s - row);
      if (owner[i] !== undefined) blocks += group(cube(x, y - rise, a - 1, rise, owner[i]), m.drop(.2 + i * .022));
    }
    const up = [4, 7.6].flatMap(t => [[t + s * .06, 'transform:none'], [t + s * .06 + .28, 'transform:translateY(-9px)'], [t + s * .06 + .56, 'transform:none']]);
    if (blocks) parts.push(group(blocks, m.path(`wave${s}`, [[0, 'transform:none'], ...up, [12, 'transform:none']])));
  }
  const columns = Math.min(3, list.length), column = 190, startX = (width - columns * column) / 2 + 14;
  list.forEach(({ name, percent }, i) => {
    const x = startX + i % 3 * column, y = 360 + Math.floor(i / 3) * 30, share = `${+percent.toFixed(1)}%`;
    const size = Math.min(16, (column - 40) / ((name.length + share.length + 1) * .6)); // long names shrink to their column
    parts.push(group(rect(x, y - 12, 13, 13, `l${colour[i]}`, { r: 3 }) + text(x + 22, y, name, n(size), 'text', { bold: true }) + text(x + 22 + textWidth(`${name} `, size), y, share, n(size), 'sub'), m.appear(.6 + i * .25)));
  });
  if (!list.length) parts.push(text(width / 2, 372, 'No code in public repos yet', 17, 'sub', { anchor: 'middle' }));
  return { width, height, m, body: parts.join(''), label: `Languages${data.sample ? ' (sample data)' : ''}: ${list.map(l => `${l.name} ${+l.percent.toFixed(1)}%`).join(', ') || 'no code in public repos yet'}` };
}

const plural = (count, word) => `${count.toLocaleString('en-US')} ${word}${count === 1 ? '' : 's'}`;
const date = (day, year) => new Date(day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: year ? 'numeric' : undefined, timeZone: 'UTC' });
const span = (run, year) => !run.length ? 'none right now' : run.length === 1 ? date(run[0].date, year) : `${date(run[0].date, year)} - ${date(run.at(-1).date, year)}`;

function streak() {
  const m = motion(14), next = random('island'), width = 1280, height = 500, a = 11.6, b = a / 2, slab = 21;
  const { days } = data, { longest, current } = streaks(days);
  const first = new Date(days[0].date).getUTCDay(), weeks = Math.ceil((first + days.length) / 7), lastWeek = weeks - 1;
  // Weeks run up to the right, days down to the right: the year as an island seen from a corner.
  const at = (week, day) => [58 + (week + day) * a, 384 + (day - week) * b];
  const parts = [sampleLabel(data, width)];

  // Below the ground: columns of uneven depth, deeper in the middle.
  const [startX, startY] = at(0, 6), [endX, endY] = at(lastWeek, 6);
  let depth = 0;
  for (let week = lastWeek; week >= 0; week--) {
    const [x, y] = at(week, 6), wide = Math.sin(Math.PI * (week + 1) / (weeks + 1));
    depth = week && week < lastWeek ? Math.max(0, Math.min(5, Math.round(wide * 5 * next() + (depth - 2) * .4 + 1))) : 0;
    const drop = slab + depth * 9;
    if (depth) parts.push(path(`M${n(x - a)} ${n(y + slab - 1)}l${a} ${b}v${n(drop - slab + 1)}l${-a} ${-b}z`, 'b1') + path(`M${n(x)} ${n(y + b + slab - 1)}l${a} ${-b}v${n(drop - slab + 1)}l${-a} ${b}z`, 'c1'));
  }
  const [backX, backY] = at(0, 0), [topX, topY] = at(lastWeek, 0);
  parts.push(path(`M${n(startX)} ${n(startY + b)}L${n(endX + a)} ${n(endY)}v${slab}L${n(startX)} ${n(startY + b + slab)}z`, 'c1') +
    path(`M${n(backX - a)} ${n(backY)}L${n(startX)} ${n(startY + b)}v${slab}L${n(backX - a)} ${n(backY + slab)}z`, 'b1') +
    path(`M${n(backX - a)} ${n(backY)}L${n(topX)} ${n(topY - b)}L${n(endX + a)} ${n(endY)}L${n(startX)} ${n(startY + b)}z`, 'c0'));
  const cells = days.map((day, i) => ({ ...day, week: Math.floor((first + i) / 7), day: (first + i) % 7 }));
  // Every other month is a shade lighter.
  for (const odd of [0, 1]) parts.push(path(cells.filter(c => c.date.slice(5, 7) % 2 === odd).map(c => diamond(...at(c.week, c.day), a - 1)).join(''), odd ? 'land' : 'a0'));
  // Month names are carved into the side of the island.
  for (const c of cells.filter(c => c.date.endsWith('-01') && c.week < lastWeek - 1)) {
    const [x, y] = at(c.week, 6);
    parts.push(group(text(0, 0, date(c.date).slice(0, 3), 13, 'text'), '', `transform="matrix(.894 -.447 0 1 ${n(x + 2)} ${n(y + b + 15)})" opacity=".9"`));
  }

  // One tower per active day. The days of the longest streak light up in order, each with its beacon.
  const tall = count => 6 + Math.min(16, Math.round(3 * Math.log2(1 + count))) * 3, towers = new Set();
  const lights = new Map(longest.map((day, i) => [day.date, 2 + i * Math.min(.3, 2 / longest.length)]));
  const tower = (c, level) => { const [x, y] = at(c.week, c.day), h = tall(c.count); towers.add(`${level} ${h}`); return `<use href="#t${level}_${h}" x="${n(x)}" y="${n(y - h)}"/>`; };
  const land = [];
  for (let week = lastWeek; week >= 0; week--) {
    const active = cells.filter(c => c.week === week && c.count).map(c => {
      if (!lights.has(c.date)) return tower(c, c.level);
      const [x, y] = at(c.week, c.day), w = a * .55, light = lights.get(c.date);
      return tower(c, c.level) + group(tower(c, 7), m.appear(light)) +
        path(`M${n(x - w)} ${n(y - tall(c.count))}l${n(w)} ${n(w / 2)}l${n(w)} ${n(-w / 2)}v-170h${n(-2 * w)}z`, m.rise(light + .1), 'fill="url(#beam)"');
    });
    if (active.length) land.push(group(active.join(''), m.drop(.2 + week * .028)));
  }
  const shapes = [...towers].map(key => { const [level, h] = key.split(' ').map(Number); return `<g id="t${level}_${h}">${cube(0, 0, a - 1, h, level)}</g>`; }).join('');
  const strong = longest.length > 8 ? .4 : .75;
  parts.push(`<defs>${shapes}<linearGradient id="beam" x1="0" y1="1" x2="0" y2="0"><stop class="beam" offset="0" stop-opacity="${strong}"/><stop class="beam" offset="1" stop-opacity="0"/></linearGradient></defs>`, ...land, title(m, 'streak', 'the last year, one block a day'));
  parts.push(ender(next, 12, 80, 300, 640, 150));

  const facts = [
    [data.contributions.toLocaleString('en-US'), 'contributions in the last year', span(days, true), .5],
    [plural(current.length, 'day'), 'current streak', span(current), .8],
    [plural(longest.length, 'day'), 'longest streak', span(longest), lights.size ? Math.max(...lights.values()) : 1.1],
  ];
  facts.forEach(([value, what, when, start], i) => {
    const x = 860, y = 156 + i * 116;
    parts.push(group(text(x, y, value, 46, i === 2 ? 'accent' : 'text', { bold: true }), m.pop(start)));
    parts.push(typed(m, start + .15, x, y + 30, what, 18, 'text', { speed: .015 }), typed(m, start + .3, x, y + 54, when, 16, 'sub', { speed: .015 }));
  });
  return { width, height, m, css: enderCss, body: parts.join(''), label: `Streak${data.sample ? ' (sample data)' : ''}: ${facts.map(([value, what, when]) => `${value} ${what} (${when})`).join(', ')}` };
}

function projects() {
  const m = motion(12), width = 1280, height = 88;
  const from = 36 + 47 * 3 * PX + 20 + textWidth('gh repo list', 17) + 26, count = Math.floor((width - 36 - from) / (9 * PX));
  const strip = Array.from({ length: count }, (_, i) => {
    const x = width - 36 - (count - i) * 9 * PX + 3 * PX, light = .5 + i * .02;
    return rect(x, 41, 6 * PX, 6 * PX, 'l0', { r: 2 }) + rect(x, 41, 6 * PX, 6 * PX, `l${1 + Math.floor(4 * i / count)} ${m.pop(light)}`, { r: 2 });
  });
  return { width, height, m, body: title(m, 'projects', 'gh repo list') + strip.join(''), label: 'Projects' };
}

/** Breaks a sentence into lines of at most `max` letters. */
const wrap = (sentence, max) => sentence.split(' ').reduce((lines, word) => {
  const line = `${lines.at(-1)} ${word}`.trim();
  return line.length <= max ? [...lines.slice(0, -1), line] : [...lines, word];
}, ['']);

function project({ name, description, language, color, tags = [], art }) {
  const m = motion(12), width = 630, height = 216, next = random(name), textX = 200, room = width - textX - 28;
  const parts = [], grid = lattice(24 * PX, (height - 11 * 8 * PX) / 2 + PX, 8, 1);
  // The picture: squares form the first drawing, then move into the second. Without one, a pattern made from the name.
  const read = drawing => drawing.flatMap((line, row) => [...line].map((level, col) => [col, row, +level])).filter(([, , level]) => level > 0);
  const identicon = Array.from({ length: 11 }, () => { const half = Array.from({ length: 6 }, () => next() > .5 ? 1 + Math.floor(next() * 4) : 0); return [...half, ...half.slice(0, 5).reverse()].join(''); });
  const frames = (art ?? [identicon]).map(read), last = frames.at(-1), start = frames[0];
  const moving = Array.from({ length: Math.max(start.length, last.length) }, (_, i) => {
    const [col, row, level] = last[i % last.length], [c, r] = start[i % start.length], go = 2.4 + i * .016, from = `translate(${c - col}px,${r - row}px)`;
    const cls = frames.length === 1 ? m.pop(.2 + i * .012) : m.path(`morph${i}`, [[0, `opacity:0;transform:${from} scale(0)`], [.2 + i * .012, `opacity:0;transform:${from} scale(0)`], [.5 + i * .012, `opacity:1;transform:${from} scale(1)`],
      [go, `opacity:1;transform:${from} scale(1);animation-timing-function:cubic-bezier(.6,0,.2,1)`], [go + .7, 'opacity:1;transform:translate(0,0) scale(1)'], [10.9 + i * .008, 'opacity:1;transform:translate(0,0) scale(1)'], [11.3 + i * .008, 'opacity:0;transform:translate(0,0) scale(0)'], [12, 'opacity:0;transform:translate(0,0) scale(0)']]);
    return path(grid.d([[col, row]]), `l${level} box ${cls}`);
  });
  parts.push(grid.wrap(grid.field(11, 11, 'l0') + moving.join('')));

  parts.push(typed(m, .3, textX, 58, name, 24, 'accent', { bold: true }));
  const lines = wrap(description, Math.floor(room / (17 * .6)));
  if (lines.length > 3) console.warn(`The description of "${name}" is too long for its card: ${lines.length} lines, 3 fit.`);
  lines.slice(0, 3).forEach((line, i) => parts.push(typed(m, .6 + i * .25, textX, 90 + i * 25, line, 17, 'text', { speed: .01 })));
  const y = 184;
  let x = textX + textWidth(language, 16) + 40;
  parts.push(group(`<circle cx="${textX + 7}" cy="${y - 6}" r="7" fill="${color}"/>` + text(textX + 22, y, language, 16, 'text', { bold: true }), m.appear(1.2)));
  tags.forEach((tag, i) => {
    const w = textWidth(tag, 14) + 20;
    if (x + w > width - 20) return console.warn(`The tag "${tag}" of "${name}" does not fit on its card.`);
    parts.push(group(rect(x, y - 21, w, 29, 'tile', { r: 7, attrs: 'stroke-width="1.5"' }) + text(x + 10, y - 2, tag, 14, 'sub'), m.pop(1.35 + i * .12)));
    x += w + 9;
  });
  return { width, height, m, css: '.box{transform-box:fill-box;transform-origin:50% 50%}', body: parts.join(''), label: `${name}: ${description} ${[language, ...tags].join(', ')}` };
}

function link({ label, handle, icon }) {
  const m = motion(12), width = 294, height = 92, step = 6 * PX, parts = [];
  // A light runs around the button.
  const across = Math.floor((width - 16) / step), down = Math.floor((height - 16) / step), x0 = (width - across * step) / 2, y0 = (height - down * step) / 2;
  const ring = [...Array.from({ length: across }, (_, i) => [i, 0]), ...Array.from({ length: down }, (_, i) => [across, i]),
    ...Array.from({ length: across }, (_, i) => [across - i, down]), ...Array.from({ length: down }, (_, i) => [0, down - i])];
  ring.forEach(([col, row], i) => {
    const place = [x0 + col * step - 1.5 * PX, y0 + row * step - 1.5 * PX, 3 * PX, 3 * PX];
    parts.push(rect(...place, 'l0') + rect(...place, 'l4 run', { attrs: `opacity="0" style="animation-delay:${n(i * 4 / ring.length - 4)}s"` }));
  });
  parts.push(group(logo(icon, 26, 27, 38), m.pop(.2)), typed(m, .35, 80, 42, label, 19, 'text', { bold: true }));
  parts.push(typed(m, .5, 80, 65, handle, Math.min(15, (width - 98) / (handle.length * .6)), 'sub', { speed: .015 }));
  return { width, height, m, css: '@media (prefers-reduced-motion:no-preference){.run{animation:run 4s linear infinite}@keyframes run{0%{opacity:1}22%,to{opacity:0}}}', body: parts.join(''), label: `${label}: ${handle}` };
}

function footer() {
  const m = motion(14), next = random('portal'), width = 1280, height = 236, unit = 3 * PX, ground = 148;
  const push = .9, arrive = 3.7, parts = [text(36, 52, '$', 20, 'accent', { bold: true }), typed(m, .1, 58, 52, 'git push origin main', 20, 'text', { bold: true })];
  parts.push(text(width - 36, 52, 'origin/main', 16, 'sub', { anchor: 'end' }));

  // The bar: each square lights up when the block passes over it.
  const step = 12 * PX, count = Math.floor((width - 72 + 2 * PX) / step), from = 60, to = width - 176;
  for (let i = 0; i < count; i++) {
    const x = 36 + i * step, passes = push + Math.min(1, Math.max(0, (x - from - 11 * unit) / (to - from))) * (arrive - push);
    parts.push(rect(x, ground + 3, 10 * PX, 10 * PX, 'l0', { r: 3 }) + rect(x, ground + 3, 10 * PX, 10 * PX, `l3 ${m.pop(passes)}`, { r: 3 }));
  }

  // The remote is a portal at the end of the bar.
  const px = width - 36 - 14 * unit, py = ground - 18 * unit;
  const inside = Array.from({ length: 30 }, (_, i) => rect(px + (2 + i % 5 * 2) * unit, py + (3 + Math.floor(i / 5) * 2) * unit, 2 * unit, 2 * unit, `l${2 + Math.floor(next() * 3)} swirl`, { attrs: `style="animation-delay:${n(-next() * 2.4)}s"` }));
  parts.push(rect(px, py, 14 * unit, 18 * unit, 's1', { r: 2 }), rect(px + 2 * unit, py + 3 * unit, 10 * unit, 12 * unit, 'l1'), ...inside,
    rect(px + 2 * unit, py + 3 * unit, 10 * unit, 12 * unit, `l4 ${m.show(arrive + .1, arrive + 1, .25)}`));

  // Mini Yari pushes the commit, a square of the graph, until it goes through. Then he stops and hops.
  const colour = { h: 's2', H: 's3', f: 's5', g: 's0', b: 's0', p: 's3', w: 's6' };
  const sprite = frame => Object.keys(colour).map(key => path(pixels(
    frame.flatMap((line, row) => [...line].flatMap((char, col) => char === key ? [[col, row]] : [])), unit, unit + .3, 0, 0), colour[key])).join('');
  const back = `translateX(${n(from - to)}px)`, go = 'animation-timing-function:linear', size = 13 * unit;
  const travel = (key, end) => m.path(key, [[0, `opacity:0;transform:${back}`], [.3, `opacity:0;transform:${back}`], [.6, `opacity:1;transform:${back}`], [push, `opacity:1;transform:${back};${go}`], [arrive, 'opacity:1;transform:none'], ...end]);
  const jumps = m.path('jumps', [[0, 'transform:none'], ...[.5, 1, 1.5].flatMap(t => [[arrive + t, 'transform:none'], [arrive + t + .2, 'transform:translateY(-14px)'], [arrive + t + .4, 'transform:none']]), [14, 'transform:none']]);
  const running = m.path('running', [[0, 'opacity:1'], [arrive, 'opacity:1'], [arrive + .01, 'opacity:0'], [14, 'opacity:0']]), standing = m.path('standing', [[0, 'opacity:0'], [arrive, 'opacity:0'], [arrive + .01, 'opacity:1'], [14, 'opacity:1']]);
  const [stride, still] = pusher.map(sprite);
  parts.push(group(group(group(group(stride, 'step') + group(still, 'step other'), running, 'opacity="0"') + group(group(still, standing), jumps), travel('walk', [[12.9, 'opacity:1;transform:none'], [13.3, 'opacity:0;transform:none'], [14, 'opacity:0;transform:none']])), '', move(to, ground - 16 * unit)));
  const through = `opacity:0;transform:translateX(${n(px + 2 * unit - to - 11 * unit)}px) scale(.6)`;
  parts.push(group(group(rect(0, 0, size, size, 'side', { r: 8 }) + rect(0, -4, size, size - 2, 'edge', { r: 8 }) + rect(0, -2, size, size - 3, 'face', { r: 8 }),
    travel('commit', [[arrive + .45, through], [14, through]]), 'opacity="0"'), '', move(to + 11 * unit, ground - size)));
  parts.push(typed(m, arrive + .4, 36, 206, 'Everything up-to-date', 20, 'sub', { speed: .02 }));
  const css = '@media (prefers-reduced-motion:no-preference){.step{animation:step .3s steps(1) infinite}.other{animation-delay:-.15s}@keyframes step{0%{opacity:1}50%{opacity:0}}' +
    '.swirl{animation:swirl 2.4s ease-in-out infinite}@keyframes swirl{50%{opacity:.25}}}';
  return { width, height, m, css, body: parts.join(''), label: 'git push origin main: everything up-to-date' };
}

const slug = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const full = '100%', half = '49%', button = '23%';
const rows = [
  [{ name: 'header', draw: header, width: full }],
  [{ name: 'about', draw: about, width: full }],
  [{ name: 'stack', draw: stack, width: full }],
  [{ name: 'stats', draw: stats, width: half }, { name: 'languages', draw: languages, width: half }],
  [{ name: 'streak', draw: streak, width: full }],
  [{ name: 'projects', draw: projects, width: full }],
  config.projects.map((p, i) => ({ name: `project-${i + 1}-${slug(p.name)}`, draw: () => project(p), width: half, url: p.url })),
  config.links.map(l => ({ name: `link-${slug(l.label)}`, draw: () => link(l), width: button, url: l.url })),
  [{ name: 'footer', draw: footer, width: full }],
];

// Start from an empty folder, so cards of removed projects and links do not stay behind.
mkdirSync(file('cards/'), { recursive: true });
for (const old of readdirSync(file('cards/'))) if (old.endsWith('.svg')) rmSync(file(`cards/${old}`));

const readme = [];
for (const row of rows) {
  const cells = [];
  for (const { name, draw, width, url } of row) {
    const content = await draw(), drawn = await card(content), src = mode => `./profile/cards/${name}-${mode}.svg`;
    for (const mode of modes) writeFileSync(file(`cards/${name}-${mode}.svg`), drawn[mode]);
    const picture = `<picture><source media="(prefers-color-scheme: dark)" srcset="${src('dark')}"><source media="(prefers-color-scheme: light)" srcset="${src('light')}">` +
      `<img src="${src('light')}" width="${width}" alt="${escape(content.label)}"></picture>`;
    cells.push(url ? `<a href="${escape(url)}">${picture}</a>` : picture);
  }
  readme.push(`<p align="center">\n${cells.join('\n')}\n</p>\n`);
}
writeFileSync(file('../README.md'), '<!-- Written by profile/render.mjs. Edit profile/config.json instead. -->\n' + readme.join('\n'));
console.log(`${rows.flat().length * 2} cards, ${data.sample ? 'sample data' : 'real data'}.`);
