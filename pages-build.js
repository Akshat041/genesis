// GitHub Pages mounts the artifact root at /genesis/. Never nest another genesis/ in it.
const fs = require('node:fs')
const assert = require('node:assert/strict')
const root = new URL('https://akshat041.github.io/genesis/')
const assets = ['style.css', 'engine.js', 'map.js', 'app.js']
const html = fs.readFileSync('index.html', 'utf8')
const links = Array.from(html.matchAll(/(?:href|src)=["']([^"']+)["']/g), m => m[1])
assert.deepEqual(links.map(link => new URL(link, root).href), assets.map(file => root.href + file))
fs.mkdirSync('_site', {recursive: true})
for (const file of ['index.html', ...assets]) fs.copyFileSync(file, '_site/' + file)
assert.deepEqual(fs.readdirSync('_site').sort(), ['index.html', ...assets].sort())
console.log('Verified production assets:', links.map(link => new URL(link, root).pathname))
