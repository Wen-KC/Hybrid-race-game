// node tests/run.js            the quick checks, about 15 seconds, only Node needed
// node tests/run.js browser    the same, then the real page in a browser on many screens, a few minutes, Playwright needed
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), { GAME } = require('./lib.js');
const quick = [['boundary.js'], ['rules.js'], ['trip.js'], ['stride.js'], ['hands.js']], page = [['ui.js', 'race', 390, 780], ['ui.js', 'keys', 1280, 700], ['ui.js', 'touch', 390, 780], ['ui.js', 'thumb', 390, 780], ['ui.js', 'leave', 390, 780], ['ui.js', 'keep', 390, 780], ['ui.js', 'camp', 390, 780], ['ui.js', 'fold', 344, 740], ['ui.js', 'reset', 390, 700],
  ['motion.js', 'men', 'run,ski,push,pull,burpee'], ['motion.js', 'men', 'row,carry,lunge,wall'], ['motion.js', 'women', 'run,ski,push,pull,burpee'], ['motion.js', 'women', 'row,carry,lunge,wall'],
  ['dev.js', 'phone,flipCov,landS,foldIn,tabP', 'menu,track,ski,pull,sim,pause'], ['dev.js', 'tabL,lap,lapS,winN,pixIn', 'menu,track,ski,pull,sim,pause']];
const one = a => new Promise(r => { let out = ''; const p = spawn(process.execPath, [path.join(__dirname, a[0]), ...a.slice(1).map(String)], { env: { NOPIC: '1', FAST: '1', ...process.env } }), t = setTimeout(() => p.kill(), 240e3); for (const s of [p.stdout, p.stderr]) s.on('data', d => out += d);
  p.on('close', c => { clearTimeout(t); const bad = c !== 0 || /^FAIL|\bERR\b|[1-9]\d* bad\b|off screen|touching:|[1-9]\d* went on differently/m.test(out); console.log((bad ? 'FAIL ' : 'pass ') + a.join(' ')); if (bad) console.log(out.split('\n').filter(l => /FAIL|ERR|rror|bad|off screen|touching/.test(l)).slice(0, 12).join('\n')); r(bad ? 1 : 0); }); });
(async () => {
  let bad = 0; for (const f of fs.readdirSync(GAME).filter(f => f.endsWith('.js'))) bad += await new Promise(r => spawn(process.execPath, ['--check', path.join(GAME, f)], { stdio: 'inherit' }).on('close', c => r(c ? 1 : 0)));
  const list = process.argv[2] === 'browser' ? [...quick, ...page] : quick, lane = async () => { while (list.length) bad += await one(list.shift()); }; await Promise.all([lane(), lane(), lane()]);
  console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
