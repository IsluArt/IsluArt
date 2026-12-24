// Shows README.md in light and dark, side by side, at the width GitHub gives a profile README: node profile/preview.mjs
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url), port = process.env.PORT ?? 4321;

// What GitHub sends with README images: a card that needs more than this would break there, so it has to break here too.
const github = { 'content-type': 'image/svg+xml', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox", 'x-content-type-options': 'nosniff' };

const page = readme => {
  // <picture> follows the system setting, so each column gets the plain image of its own mode.
  const column = mode => readme.replace(/<picture>.*?srcset="([^"]*-dark\.svg)".*?<img src="[^"]*"(.*?)><\/picture>/g,
    (_, dark, rest) => `<img src="${mode === 'dark' ? dark : dark.replace('-dark.svg', '-light.svg')}"${rest}>`);
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>README preview</title><style>
    body{margin:0;display:flex;flex-wrap:wrap;font:16px/1.5 system-ui,sans-serif}
    section{flex:1 0 896px;padding:24px 0;background:#fff;color:#1f2328}section.dark{background:#0d1117;color:#f0f6fc}
    article{width:846px;margin:auto;padding:24px;border:1px solid #d1d9e0;border-radius:6px}.dark article{border-color:#3d444d}
    p{margin:0 0 16px}img{max-width:100%;vertical-align:middle}</style>
    ${['light', 'dark'].map(mode => `<section class="${mode}"><article>${column(mode)}</article></section>`).join('')}</html>`;
};

createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  try {
    if (pathname === '/') return response.setHeader('content-type', 'text/html; charset=utf-8').end(page(await readFile(new URL('README.md', root), 'utf8')));
    if (!/^\/profile\/cards\/[\w-]+\.svg$/.test(pathname)) throw new Error('not a card');
    const svg = await readFile(new URL(`.${pathname}`, root));
    response.writeHead(200, { ...github, 'cache-control': 'no-store' }).end(svg);
  } catch {
    response.writeHead(404).end('Not found');
  }
}).listen(port, '127.0.0.1', () => console.log(`Preview: http://localhost:${port}`));
