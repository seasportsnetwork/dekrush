import { build } from 'esbuild'; import fs from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'safari15', write: false });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', fs.readFileSync('src/index.html', 'utf8').replace('<!--GAME-->', () => '<script>' + js + '</script>'));
console.log((fs.statSync('dist/index.html').size / 1024 | 0) + ' KB');
