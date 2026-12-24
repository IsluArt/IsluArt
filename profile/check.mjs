// Fails if a card would not work on GitHub or the number work is wrong: node profile/check.mjs
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
import { languageSquares, streaks, towerBlocks } from './stats.mjs';

const file = name => new URL(name, import.meta.url);
const days = counts => [...counts].map((count, i) => ({ date: i, count: +count }));
const lengths = counts => { const { longest, current } = streaks(days(counts)); return [longest.length, current.length]; };
assert.deepEqual(lengths('0110111010'), [3, 1], 'an empty today keeps the current streak');
assert.deepEqual(lengths('01100'), [2, 0], 'an empty yesterday ends it');
assert.deepEqual(lengths('0000'), [0, 0]);
assert.deepEqual(towerBlocks([0, 1, 2, 9, 512]), [0, 1, 2, 4, 10]);
assert.deepEqual(towerBlocks([1e6, 1]), [10, 1], 'huge numbers shrink the scale, 1 still shows');
const many = languageSquares({ a: 50, b: 20, c: 10, d: 8, e: 6, f: 4, g: 2 });
assert.equal(many.reduce((sum, l) => sum + l.squares, 0), 100);
assert.deepEqual([many.length, many.at(-1).name], [6, 'Other']);
assert.deepEqual(languageSquares({}), []);

const readme = readFileSync(file('../README.md'), 'utf8');
const cards = readdirSync(file('cards/')).filter(name => name.endsWith('.svg'));
const used = new Set([...readme.matchAll(/\.\/profile\/cards\/([^"]+)/g)].map(([, name]) => name));
assert.deepEqual([...used].sort(), cards.sort(), 'README.md and profile/cards/ must list the same files');
assert.ok(![...readme.matchAll(/<img [^>]*>/g)].some(([img]) => !/ alt="[^"]+"/.test(img)), 'every image needs alt text');

for (const name of cards) {
  const svg = readFileSync(file(`cards/${name}`), 'utf8');
  const { width, height } = await sharp(Buffer.from(svg), { limitInputPixels: false }).metadata(); // libxml rejects broken XML
  assert.ok(width && height, `${name}: no size`);
  await sharp(Buffer.from(svg)).png().toBuffer();
  assert.doesNotMatch(svg, /<script|<foreignObject|\son\w+=|javascript:/i, `${name}: scripts do not run on GitHub`);
  assert.doesNotMatch(svg.replace('xmlns="http://www.w3.org/2000/svg"', ''), /https?:|@import|url\((?!#|data:)|href="(?!#)/, `${name}: outside files do not load on GitHub`);
  assert.doesNotMatch(svg, /NaN|undefined|Infinity/, `${name}: broken number`);
  const ids = new Set([...svg.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id));
  for (const [, id] of svg.matchAll(/(?:href="|url\()#([\w-]+)/g)) assert.ok(ids.has(id), `${name}: nothing has the id ${id}`);
  const classes = new Set([...svg.matchAll(/ class="([^"]+)"/g)].flatMap(([, list]) => list.split(' ')));
  const css = svg.match(/<style>(.*?)<\/style>/s)[1];
  for (const cls of classes) assert.ok(css.includes(`.${cls}{`) || css.includes(`.${cls},`), `${name}: the class ${cls} has no rule`);
  assert.match(css, /prefers-reduced-motion:no-preference/, `${name}: motion must be optional`);
}
console.log(`${cards.length} cards are fine.`);
