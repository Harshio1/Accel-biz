// Copy the customer app (not the console, backend, tests or docs for the team) into www/ for the Android app.
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..', '..'), out = path.resolve(__dirname, '..', 'www');
const items = ['index.html', 'data.js', 'css', 'js', 'docs', 'demo-docs', 'vendor'];
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const it of items) fs.cpSync(path.join(root, it), path.join(out, it), { recursive: true });
fs.copyFileSync(path.resolve(__dirname, '..', 'offline.html'), path.join(out, 'offline.html'));   // shown when there is no internet
let bytes = 0; const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => { const p = path.join(d, e.name); e.isDirectory() ? walk(p) : bytes += fs.statSync(p).size; });
walk(out);
console.log('www ready:', (bytes / 1e6).toFixed(1), 'MB');
