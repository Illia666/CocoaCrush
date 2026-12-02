import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';

const files = [
  ['index.html', 'text/html; charset=utf-8'],
  ['style.css', 'text/css; charset=utf-8'],
  ['shop.js', 'text/javascript; charset=utf-8'],
  ...(await readdir('dist/images')).map((name) => [`images/${name}`, 'image/jpeg']),
];
const assets = Object.fromEntries(await Promise.all(files.map(async ([path, type]) => [
  `/${path}`, [type, (await readFile(`dist/${path}`)).toString('base64')],
])));
const source = await readFile('worker/index.mjs', 'utf8');
await mkdir('dist/server', { recursive: true });
await writeFile('dist/server/index.js', source.replace(
  "import { assets } from './assets.mjs';", () => `const assets = ${JSON.stringify(assets)};`,
));
