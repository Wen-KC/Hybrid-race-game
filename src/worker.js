/* The live server. It passes race messages between players in the same room and keeps nothing: no database, no logs, no
   accounts, and it never reads a player's internet address. Every message is rebuilt from known fields, so free text
   cannot pass from one player to another. The racer names are the same list as in site/play/host.azgame.js. */
import { DurableObject } from 'cloudflare:workers';

const NAMES = new Set(['Racer', 'Red Falcon', 'Blue Heron', 'Swift Fox', 'Iron Bear', 'Night Owl', 'Gold Lynx', 'Storm Wolf', 'River Otter', 'Quick Hare', 'Lone Eagle', 'Calm Tiger', 'Wild Goose', 'Brave Bison', 'Silver Puma', 'Desert Fox', 'Polar Bear', 'Sea Hawk', 'Rapid Deer', 'Stone Ram', 'Happy Panda', 'Lucky Crane', 'Bold Badger', 'Green Gecko', 'Mighty Moose',
  'Mira', 'Tess', 'Ines', 'Noor', 'Leo', 'Ravi', 'Emil', 'Kofi']);
// The words a penalty can be written with. Anything else is shown as "penalty".
const WORDS = new Set('run finish ski erg skierg sled push pull burpee broad jumps jump row rowing rower farmers farmer carry sandbag lunges lunge wall balls ball came in through the out arch too slow for fast lane carried a cup of water station left knee did not touch floor hit below target line stepped on front back white kettlebells returned upright ran ahead your partner lap laps few penalty over machine feet platform chest together squat was shallow went station clear line tangle before finishing it started without running'.split(' '));
const MAX = 6000, LOBBY = 100, TEAM = 8;

const num = v => typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'boolean' ? +v : 0;
const id = v => typeof v === 'string' && /^[a-z0-9/_-]{0,48}$/i.test(v) ? v : '';
const name = v => NAMES.has(v) ? v : 'Racer';
const nums = (v, depth = 3) => Array.isArray(v) ? depth ? v.slice(0, 64).map(x => nums(x, depth - 1)) : [] : v === null ? null : num(v);
const levels = v => v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).slice(0, 24).filter(([k]) => /^[a-z0-9]{1,12}$/i.test(k)).map(([k, x]) => [k, num(x)])) : null;
const words = v => typeof v === 'string' && v.length <= 60 && v.toLowerCase().split(/[^\p{L}\p{N}]+/u).every(w => !w || WORDS.has(w) || /^([a-z]|\d{1,2})$/.test(w)) ? v : 'penalty';
const state = v => Array.isArray(v) ? v.slice(0, 64).map(x => Array.isArray(x) ? state(x) : typeof x === 'string' ? x && words(x) : x === null ? null : typeof x === 'boolean' ? x : num(x)) : null;
const athlete = v => Array.isArray(v) ? v.slice(0, 64).map(x => Array.isArray(x) ? x.slice(0, 8).filter(Array.isArray).map(l => [num(l[0]), words(l[1]), words(l[2]), num(l[3])]) : num(x)) : null;
const FIELDS = {
  v: num, seat: num, ok: num, rdy: num, c: v => nums(v, 2), legs: v => nums(v, 1), r: state,
  a: v => typeof v === 'object' ? Object.fromEntries(['0', '1', '2', '3'].filter(k => k in v).map(k => [k, athlete(v[k])])) : null,
  q: q => typeof q === 'object' ? { v: num(q.v), t: num(q.t), K: num(q.K), e: id(q.e), c: id(q.c), f: id(q.f), d: id(q.d), sex: id(q.sex), b: id(q.b), n: name(q.n), l: levels(q.l), p: nums(q.p || [], 1) } : null,
  go: g => typeof g === 'object' && Array.isArray(g.s) ? { id: id(g.id), to: id(g.to), t: num(g.t), c: id(g.c), seed: num(g.seed), s: g.s.slice(0, 4).filter(Array.isArray).map(x => [id(x[0]), name(x[1]), id(x[2]), id(x[3]), levels(x[4])]) } : null
};
export function clean(o) {
  const out = {}; if (!o || typeof o !== 'object') return out;
  for (const k in FIELDS) if (Object.hasOwn(o, k)) out[k] = o[k] === null ? null : FIELDS[k](o[k]);
  return out;
}
const hex = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');

export class Room extends DurableObject {
  budget = new WeakMap();
  async fetch(request) {
    const cap = new URL(request.url).pathname.includes('/lobby-') ? LOBBY : TEAM;
    for (const ws of this.ctx.getWebSockets()) if (Date.now() - (ws.deserializeAttachment()?.since || Infinity) > 5000) try { ws.close(1008, 'No hello'); } catch {}   // a line that never said hello
    if (this.ctx.getWebSockets().length >= cap) return new Response('Full', { status: 503 });
    const { 0: client, 1: server } = new WebSocketPair(); this.ctx.acceptWebSocket(server); server.serializeAttachment({ since: Date.now() });
    return new Response(null, { status: 101, webSocket: client });
  }
  who(ws) { return ws.deserializeAttachment()?.id; }
  tell(message, from, to) {
    const text = JSON.stringify(message);
    for (const ws of this.ctx.getWebSockets()) { if (ws === from) continue; const w = this.who(ws); if (w && (!to || w === to)) try { ws.send(text); } catch {} }
  }
  spend(ws) {                                              // about 30 messages a second, with room for a short burst
    const now = Date.now(), b = this.budget.get(ws) || { n: 90, t: now }; b.n = Math.min(90, b.n + (now - b.t) * .03) - 1; b.t = now; this.budget.set(ws, b); return b.n > 0;
  }
  async webSocketMessage(ws, text) {
    if (typeof text !== 'string' || text.length > MAX || !this.spend(ws)) return ws.close(1008, 'Too much');
    let m; try { m = JSON.parse(text); } catch { return ws.close(1008, 'Bad message'); }
    if (!m || typeof m !== 'object') return ws.close(1008, 'Bad message');
    const mine = this.who(ws);
    if (!mine) {                                           // the page's random secret, hashed: others see the hash and cannot pose as this player
      if (typeof m.key !== 'string' || !/^[a-f0-9]{32}$/.test(m.key)) return ws.close(1008, 'No hello');
      const me = await hex(m.key);
      for (const old of this.ctx.getWebSockets()) if (old !== ws && this.who(old) === me) { old.serializeAttachment({}); try { old.close(1000, 'Replaced'); } catch {} }
      ws.serializeAttachment({ id: me }); ws.send(JSON.stringify({ you: me, now: Date.now() })); this.tell({ hi: me }, ws); return;
    }
    if (m.o) this.tell({ from: mine, o: clean(m.o), all: m.all ? 1 : 0 }, ws, typeof m.to === 'string' ? m.to : '');
  }
  webSocketClose(ws) { this.bye(ws); }
  webSocketError(ws) { this.bye(ws); }
  bye(ws) { const w = this.who(ws); if (!w) return; ws.serializeAttachment({}); this.tell({ bye: w }, ws); }
}

const plain = (text, status) => new Response(text, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-type': 'text/plain; charset=utf-8' } });
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/live/ok') return plain('ok', 200);
    const room = /^\/live\/((?:lobby-[a-z0-9-]{3,48})|(?:team-[a-z0-9]{4,12}))$/.exec(url.pathname)?.[1];
    if (!room) return plain('Not found', 404);
    if (request.headers.get('upgrade') !== 'websocket') return plain('Live rooms only', 426);
    let from = ''; try { from = new URL(request.headers.get('origin')).host; } catch {}
    if (from !== url.host) return plain('Not allowed', 403);      // only this website may open a room
    return env.ROOMS.get(env.ROOMS.idFromName(room)).fetch(request);
  }
};
