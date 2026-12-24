// Turns a photo into profile/photo.png, the header's 40x40 portrait: node profile/photo.mjs path/to/photo.jpg
// It crops to photo.crop in config.json, makes the background transparent and keeps 7 greys. Only that tiny picture
// belongs in the repo: the photo itself is never copied. The current one was then touched up by hand (glasses, eyes, jaw).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const file = name => new URL(name, import.meta.url);
const { crop: { left, top, size } } = JSON.parse(readFileSync(file('config.json'))).photo;
const cells = 40, sub = 6, width = cells * sub, pixels = width * width;
if (!process.argv[2]) throw new Error('Usage: node profile/photo.mjs path/to/photo.jpg');

const cropped = await sharp(process.argv[2]).rotate().extract({ left, top, width: size, height: size }).resize(width, width).removeAlpha().png().toBuffer();
const lab = async blur => {
  const image = blur ? sharp(cropped).blur(blur) : sharp(cropped);
  const { buffer, byteOffset } = await image.toColourspace('lab').raw({ depth: 'float' }).toBuffer();
  return new Float32Array(buffer.slice(byteOffset, byteOffset + pixels * 12));
};
const [sharpLab, smooth, soft] = await Promise.all([lab(0), lab(2.2), lab(7)]);

// Background: whatever connects to the top and side edges through colours seen on those edges.
const edge = [];
for (let i = 0; i < width; i += 2) { edge.push(i); if (i < width * .86) edge.push(i * width, i * width + width - 1); }
const colour = i => [smooth[3 * i] * .45, smooth[3 * i + 1] * 2, smooth[3 * i + 2]]; // lightness counts less than hue: walls have shadows
const wall = edge.map(colour);
const isWall = i => { const c = colour(i); return wall.some(w => Math.hypot(w[0] - c[0], w[1] - c[1], w[2] - c[2]) < 7); };
const background = new Uint8Array(pixels), queue = [...edge];
for (const i of edge) background[i] = 1;
while (queue.length) {
  const i = queue.pop(), x = i % width;
  for (const next of [x > 0 && i - 1, x < width - 1 && i + 1, i - width, i + width])
    if (next !== false && next >= 0 && next < pixels && !background[next] && isWall(next)) { background[next] = 1; queue.push(next); }
}

// Each cell: thin dark lines (glasses, brows, lips) are exaggerated first, or they would vanish at this size.
const light = i => sharpLab[3 * i] + 2.6 * (sharpLab[3 * i] - soft[3 * i]);
const tones = Array.from({ length: cells * cells }, (_, cell) => {
  const inside = [];
  for (let k = 0; k < sub * sub; k++) {
    const i = (Math.floor(cell / cells) * sub + Math.floor(k / sub)) * width + cell % cells * sub + k % sub;
    if (!background[i]) inside.push(light(i));
  }
  if (inside.length <= sub * sub / 2) return null;
  inside.sort((a, b) => a - b);
  return (inside.reduce((sum, v) => sum + v, 0) / inside.length + inside[inside.length >> 2]) / 2;
});
const sorted = tones.filter(t => t !== null).sort((a, b) => a - b);
if (sorted.length < 200) throw new Error('Almost everything was taken for background: check photo.crop in config.json.');
const low = sorted[Math.floor(sorted.length * .02)], high = sorted[Math.floor(sorted.length * .985)];
const output = Buffer.alloc(cells * cells * 2);
tones.forEach((tone, i) => {
  if (tone === null) return;
  const rank = sorted.findIndex(t => t >= tone) / sorted.length, level = Math.min(1, Math.max(0, (tone - low) / (high - low)));
  output.set([Math.round(Math.min(6, Math.floor(7 * (.6 * rank + .4 * level))) * 255 / 6), 255], i * 2);
});
await sharp(output, { raw: { width: cells, height: cells, channels: 2 } }).png().toFile(fileURLToPath(file('photo.png')));
console.log('Portrait ready. Render the cards to see it. If the face has no glasses, empty photo.lenses in config.json.');
