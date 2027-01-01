// The game must not know which platform or AI product it runs in. Only a file named host.<name>.js may.
const fs = require('fs'), path = require('path'), { GAME } = require('./lib.js'); let bad = 0; const no = x => { console.log('FAIL ' + x); bad++; };
const read = f => fs.readFileSync(path.join(GAME, f), 'utf8'), html = read('index.html'), files = [...html.matchAll(/<script src="([\w.]+)"/g)].map(m => m[1]);
const PRODUCTS = /claude|anthropic|openai|chatgpt|gemini|copilot|mistral|deepseek|llama/i, BRANDS = new RegExp(['hy' + 'rox', 'rox' + 'zone', 'ski' + 'erg', 'elite ' + '15', 'concept ?' + '2', 'pu' + 'ma'].join('|'), 'i'), CALLS = /\bfetch\(|XMLHttpRequest|new WebSocket|sendBeacon|importScripts/;
for (const f of files) if (!fs.existsSync(path.join(GAME, f))) no(`index.html loads ${f}, which is not there`);
for (const f of files.filter(f => f !== 'three.min.js' && f !== 'bodies.js' && f !== 'gear.js' && !/^host\.\w+\.js$/.test(f))) read(f).split('\n').forEach((l, i) => {
  if (PRODUCTS.test(l)) no(`${f}:${i + 1} names ${l.match(PRODUCTS)[0]}; that belongs in a host.<name>.js file`);
  if (BRANDS.test(l)) no(`${f}:${i + 1} says "${l.match(BRANDS)[0]}"`); if (CALLS.test(l)) no(`${f}:${i + 1} calls the network; go through host.js`); });
if (PRODUCTS.test(html)) no('index.html names ' + html.match(PRODUCTS)[0]); if (BRANDS.test(html)) no('index.html says ' + html.match(BRANDS)[0]);
const { CITIES } = require(path.join(GAME, 'venues.js')); if (!process.env.G) for (const c of CITIES) if (c.src !== 'estimate' || !/^est-/.test(c.floor)) no(`${c.id} uses a floor that is not our own; never publish a traced one`);
for (const n of ['room', 'keep', 'ready', 'invite']) if (!new RegExp(`\\b${n}\\(`).test(read('host.js'))) no(`host.js has no ${n}`);
if (files.indexOf('host.js') < 0 || files.indexOf('host.js') > files.indexOf('live.js')) no('host.js must load before live.js');
console.log(bad ? bad + ' problems' : 'pass the game stands on its own, and names no platform or AI product'); process.exit(bad ? 1 : 0);
