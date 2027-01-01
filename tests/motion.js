// Do the athletes move like people? Plays each station in the real page and measures the skeleton: feet that should stand still do, nothing goes through the floor, no arm snaps.
// node tests/motion.js men ski,push,wall
const { chromium, GAME } = require('./lib.js'), http = require('http'), fs = require('fs'), [who = 'men', list = 'run,ski,push,pull,burpee,row,carry,lunge,wall'] = process.argv.slice(2), NAMES = ['ski', 'push', 'pull', 'burpee', 'row', 'carry', 'lunge', 'wall'];
http.createServer((q, r) => { const u = q.url.split('?')[0]; fs.readFile(GAME + (u === '/' ? '/index.html' : u), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': u.endsWith('js') ? 'text/javascript' : 'text/html' }); r.end(d); }); }).listen(0, async function () {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await (await b.newContext({ viewport: { width: 200, height: 300 } })).newPage(); p.on('pageerror', e => console.log('ERR', e.message)); await p.addInitScript(() => { window.HOLD_LOOP = 1; });
  await p.goto(`http://localhost:${this.address().port}/`); await p.waitForFunction(() => window.Game, null, { timeout: 60000 });
  const out = await p.evaluate(([who, list, NAMES]) => {
    const REAL = World.draw, bot = new Bot({ seed: 3, err: .05 }), V = () => new THREE.Vector3(), rows = []; Game.start({ venue: 'birmingham', format: 'solo', division: who, K: 8, event: 'city' }); Game.shut(); Game.w.r.render = () => {};
    const one = () => { if (!document.getElementById('card').hidden) Game.shut(); const s = Game.s, i = Bot.thumbs(s, s.team[s.me], bot.input(s, s.me, 1 / 60)), h = Game.held; Game.stick.x = i.x; Game.stick.y = i.y; h.A = i.A; h.U = i.U; h.D = i.D; for (const [a, b] of [['pA', 'A'], ['pL', 'L'], ['pR', 'R'], ['pC', 'C']]) if (i[a]) Game.edge[b] = 1; Game.frame(1 / 60); };
    for (const k of list) {
      const n = NAMES.indexOf(k), due = s => n < 0 ? s.team[0].run === 0 && s.team[0].dist > 60 : s.phase === 'station' && s.i === n && busy(s) && s.q.done > (n === 0 || n === 4 ? 100 : 6); const sled = n === 1 || n === 2, busy = s => !sled || s.q.on && !s.q.turn; let g = 0; World.draw = () => {}; while (!due(Game.s) && g++ < 2e5) one(); World.draw = REAL; for (let i = 0; i < 60; i++) one();
      const at = () => { const h = Game.w.team[0], o = {}; h.root.updateMatrixWorld(true); for (const j of ['ball_l', 'ball_r', 'calf_l', 'calf_r', 'hand_l', 'hand_r', 'lowerarm_l', 'lowerarm_r', 'upperarm_l', 'upperarm_r']) o[j] = h.B[j].getWorldPosition(V()); return o; };
      const bend = (o, s) => o['upperarm_' + s].clone().sub(o['lowerarm_' + s]).angleTo(o['hand_' + s].clone().sub(o['lowerarm_' + s])) * 57.3, slip = []; let was = at(), hand = 9, knee = 9, ball = 9, arm = 0, frames = 0;
      for (let i = 0; i < 240 && (n < 0 || Game.s.i === n && busy(Game.s)); i++) { one(); if (n >= 0 && !(Game.s.i === n && busy(Game.s))) break; const o = at(), v = s => n !== 4 && Math.min(o['ball_' + s].y, was['ball_' + s].y) > .035 ? 99 : Math.hypot(o['ball_' + s].x - was['ball_' + s].x, o['ball_' + s].z - was['ball_' + s].z) * 60; frames++; { const d = Math.min(v('l'), v('r')); if (d < 99) slip.push(d); }      // a foot in the air may move
        for (const s of ['l', 'r']) { hand = Math.min(hand, o['hand_' + s].y); knee = Math.min(knee, o['calf_' + s].y); ball = Math.min(ball, o['ball_' + s].y); arm = Math.max(arm, Math.abs(bend(o, s) - bend(was, s)) * 60); } was = o; }
      slip.sort((a, b) => a - b); rows.push({ k, n: frames, slip: slip[slip.length >> 1], hand, knee, ball, arm });
    }
    return rows;
  }, [who, list.split(','), NAMES]);
  for (const r of out) { const bad = [r.n < 60 && 'too few pictures', r.slip > .35 && 'feet slide', r.hand < .02 && 'hand in the floor', r.knee < .03 && 'knee in the floor', r.ball < -.01 && 'foot in the floor', r.arm > 2500 && 'arm snaps'].filter(Boolean); console.log(`${bad.length ? 'FAIL' : 'ok'} ${who} ${r.k}: steadier foot moves ${r.slip.toFixed(2)} m/s, lowest hand ${r.hand.toFixed(2)} knee ${r.knee.toFixed(2)} foot ${r.ball.toFixed(3)} m, fastest elbow ${r.arm.toFixed(0)} deg/s ${bad.join(', ')}`); }
  await b.close(); process.exit(0);
});
