// Hand-drawn data: the 5x7 pixel alphabet, line icons for logos simple-icons does not have, and the footer sprite.

// Seven rows per letter, one base-32 digit each: its five bits are the squares of that row.
const alphabet = {
  A: 'ehhvhhh', B: 'uhhuhhu', C: 'ehggghe', D: 'uhhhhhu', E: 'vgguggv', F: 'vgguggg', G: 'ehgnhhf', H: 'hhhvhhh', I: 'e44444e',
  J: '72222ic', K: 'hikokih', L: 'ggggggv', M: 'hrllhhh', N: 'hhpljhh', O: 'ehhhhhe', P: 'uhhuggg', Q: 'ehhhlid', R: 'uhhukih',
  S: 'fgge11u', T: 'v444444', U: 'hhhhhhe', V: 'hhhhha4', W: 'hhhllla', X: 'hha4ahh', Y: 'hhha444', Z: 'v1248gv',
  0: 'ehjlphe', 1: '4c4444e', 2: 'eh1248v', 3: 'v2421he', 4: '26aiv22', 5: 'vgu11he', 6: '68guhhe', 7: 'v124888', 8: 'ehhehhe', 9: 'ehhf12c',
  '-': '000v000', '.': '00000cc', _: '000000v',
};

/** Cells [column, row] lit by `text` in the pixel font. Accents are dropped, unknown characters stay blank. */
export function pixelText(text) {
  const letters = [...text.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase()];
  return letters.flatMap((letter, i) => [...(alphabet[letter] ?? '')].flatMap((digit, row) =>
    [0, 1, 2, 3, 4].filter(col => parseInt(digit, 32) >> (4 - col) & 1).map(col => [i * 6 + col, row])));
}

// 24x24, drawn as strokes, with no fill.
export const lineIcons = {
  csharp: 'M12 2l8.7 5v10L12 22l-8.7-5V7zM11.6 14.6a3.7 3.7 0 1 1 0-5.2M14.4 9.4v5.2M17 9.4v5.2M13.2 10.9h5M13.2 13.1h5',
  java: 'M5 10.5h11V15a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 12h1.6a2.4 2.4 0 0 1 0 4.8h-2M8.4 7.6C7 5.8 9.8 5 8.4 3M12.4 7.6C11 5.8 13.8 5 12.4 3M4.5 22.5h12',
  vscode: 'M17 2.8L7.6 11.4 4.2 8.8 2.8 9.9 5.4 12l-2.6 2.1 1.4 1.1 3.4-2.6L17 21.2l4.2-2V4.8zM17 7.6L11.2 12l5.8 4.4z',
  minecraft: 'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M3 10.4l3 1.7v1.7l3 1.6v-1.6l3 1.7 3-1.7v1.6l3-1.6v-1.7l3-1.7',
  paper: 'M21.5 2.5L2.5 9.6l7.6 4.3 4.3 7.6zM21.5 2.5L10.1 13.9M10.1 13.9v6.4l3-3.4',
  modelengine: 'M12 2l9 5v10l-9 5-9-5V7zM9.6 8.2v7.6l6.4-3.8z',
  itemsadder: 'M21 3h-4.4L8.2 11.4l4.4 4.4L21 7.4zM6 10.4l7.6 7.6M8.8 14.6L3 20.4M17.5 14.5v6.5M14.2 17.8h6.6',
  skillcreator: 'M3 21L13.4 10.6M11.6 8.8l3.6 3.6M18 2.5v5M15.5 5h5M20.5 11.5v3.4M18.8 13.2h3.4M8.5 3v3M7 4.5h3',
  stablediffusion: 'M3 3h18v18H3zM3 16.5l5-5 4.6 4.6 3-3L21 18.4M7 6.5v.01M10.5 6.5v.01M7 9.6v.01M14 6.5v.01M10.5 9.6v.01M17.4 6.5v.01M14 9.6v.01',
  email: 'M2.5 5h19v14h-19zM2.5 6l9.5 7.5L21.5 6',
};

// The footer's mini Yari, seen from the side. h/H hair, f skin, g glasses, b shirt, p trousers, w shoes.
const body = `
..hhhhh.....
.hhHhhHh....
hhHhhhhhh...
hhhhhhfff...
hhhfgggggg..
hhffffgfg...
.hffffffff..
..ffffff....
...fff......
..bbbbb.....
.bbbbbbffff.
.bbbbbbffff.
.bbbbb......`;
export const pusher = [
  `${body}\n..ppppp.....\n.pp...pp....\nww.....ww...`,
  `${body}\n..pppp......\n...ppp......\n...wwww.....`,
].map(frame => frame.trim().split('\n'));
