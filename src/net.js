// Online: quem anda na ilha e os tempos das etapas. Sem rede, o jogo segue na mesma.
import { S, emit } from './state.js'
import { store, me, sessionLost, C } from './conta.js'
export { store }
export const N = { on: false, id: 0, name: C.user || store.get('volta.nome') || '', room: roomOf(), at: '', peers: new Map(), scope: '-', car: 0 }
let ws = null, as = '', wait = 1000, tries = 1, wanted = false, lastSend = 0, seq = 0, ping = 0

function roomOf() { return (new URLSearchParams(location.search).get('sala') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24) }
export const roomLink = r => location.origin + '/' + (r ? '?sala=' + r : '')
export const cleanName = s => s.normalize('NFC').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16)

export function join(name) { N.name = C.user || cleanName(name); store.set('volta.nome', N.name); wanted = true; if (!ws) return open(); if (as === N.name + me()) return; wait = 100; ws.close() } // o servidor confirma o nome ao entrar
/** O nome esta livre? Sem rede, deixa-se jogar; o servidor volta a ver quando houver ligacao. */
export async function nameFree(n) { if (C.user) return true; try { const r = await fetch('/api/nome?nome=' + encodeURIComponent(cleanName(n)), { headers: { 'x-jogador': me() }, signal: AbortSignal.timeout(5000) }); return !r.ok || (await r.json()).livre !== false } catch { return true } }
export function setRoom(r) { N.room = r; globalThis.history.replaceState(null, '', r ? '?sala=' + r : '/'); tries = 1; wait = 300; if (ws) ws.close(); else open() }
function open() {
  if (!wanted || ws) return; clearInterval(ping)
  const room = N.room ? 'p-' + N.room : 'ilha-' + tries, q = new URLSearchParams({ sala: room, nome: N.name, carro: N.car })
  const s = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/ws?${q}`, ['volta', me()]); as = N.name + me()
  s.onopen = () => { ping = setInterval(() => s.readyState === 1 && s.send('p'), 25000) }
  s.onmessage = e => { if (e.data !== 'o') got(JSON.parse(e.data)) }
  s.onclose = () => { if (ws !== s) return; ws = null; N.on = false; N.peers.clear(); emit('net'); setTimeout(open, wait); wait = Math.min(30000, wait * 1.7) }
}
function got(m) {
  const [k, id] = m
  if (k === 'w') { N.on = true; N.id = id; wait = 1000; N.peers.clear(); for (const [i, n, c] of m[2]) add(i, n, c); lastSend = 0; if (m[3]) N.name = m[3]; emit('net') }
  else if (k === 'full') { if (!N.room) tries++; wait = N.room ? 15000 : 100; emit('toast', N.room ? 'Esta sala está cheia.' : '') }
  else if (k === 'j') { add(id, m[2], m[3]); emit('net'); emit('joined', m[2]) }
  else if (k === 'l') { N.peers.delete(id); emit('net') }
  else if (k === 'n') { const p = N.peers.get(id); if (p) p.name = m[2]; emit('net') }
  else if (k === 's') {
    const p = N.peers.get(id); if (!p) return; const now = performance.now(), [t, scope, car, x, y, z, th, pit, rol, v, d, f] = m.slice(2)
    if (scope !== p.scope) { p.buf.length = 0; p.off = null }
    p.scope = scope; p.car = car; p.seen = now; p.x = x; p.z = z
    // relogio do outro jogador: a chegada mais rapida define a diferenca, que so relaxa devagar
    const o = now - t; p.off = p.off === null ? o : Math.min(p.off + .4, o); p.gap = p.gap * .8 + Math.min(1000, t - (p.buf.at(-1)?.t ?? t - 100)) * .2
    p.buf.push({ t, x, y, z, th, pit, rol, v, d, f }); if (p.buf.length > 20) p.buf.shift()
  }
}
const add = (id, name, car) => N.peers.set(id, { id, name, car, scope: '-', buf: [], off: null, gap: 100, seen: 0, x: 0, z: 0 })
export const here = p => p.scope === N.scope && p.scope !== '-' && performance.now() - p.seen < 9000

const mix = (a, b, f) => a + (b - a) * f, ang = (a, b, f) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * f
/** Posicoes ja suavizadas, do mais perto para o mais longe: 12 numeros por carro. */
export function poses(x, z, max) {
  const now = performance.now(), L = []
  for (const p of N.peers.values()) {
    if (!here(p) || !p.buf.length) continue; const T = now - p.off - Math.max(130, Math.min(260, p.gap * 1.6)), B = p.buf; let i = B.length - 1; while (i > 0 && B[i].t > T) i--
    const a = B[i], b = B[i + 1]; let q
    if (b && T >= a.t) { const f = (T - a.t) / Math.max(1, b.t - a.t), far = Math.hypot(b.x - a.x, b.z - a.z) > 60; q = far ? b : { x: mix(a.x, b.x, f), y: mix(a.y, b.y, f), z: mix(a.z, b.z, f), th: ang(a.th, b.th, f), pit: mix(a.pit, b.pit, f), rol: mix(a.rol, b.rol, f), v: mix(a.v, b.v, f), d: mix(a.d, b.d, f), f: b.f } }
    else { const e = Math.max(0, Math.min(.35, (T - a.t) / 1000)); q = { ...a, x: a.x + Math.sin(a.th) * a.v * e, z: a.z + Math.cos(a.th) * a.v * e } }
    p.x = q.x; p.z = q.z; p.th = q.th; const d = Math.hypot(q.x - x, q.z - z); if (d < 700) L.push([d, p.id, p.car, q.x, q.y, q.z, q.th, q.pit, q.rol, q.v, q.d, q.f & 1, q.f >> 1 & 1])
  }
  return new Float32Array(L.sort((a, b) => a[0] - b[0]).slice(0, max).flatMap(q => q.slice(1)))
}
/** Dez vezes por segundo se ha alguem perto; sozinho, uma vez a cada dois segundos. */
export function send(me, moving) {
  if (!N.on || ws.readyState !== 1) return; const now = performance.now(); let near = false
  for (const p of N.peers.values()) if (here(p) && Math.hypot(p.x - me[0], p.z - me[2]) < 1500) { near = true; break }
  if (now - lastSend < (near && moving ? 100 : 2000)) return; lastSend = now
  const r = (v, n) => +v.toFixed(n); ws.send(JSON.stringify(['s', Math.round(now), N.scope, N.car, r(me[0], 2), r(me[1], 2), r(me[2], 2), r(me[3], 3), r(me[4], 3), r(me[5], 3), r(me[6], 1), r(me[7], 2), (me[8] ? 1 : 0) | (me[9] ? 2 : 0)]))
}
export function scope(s) { if (s === N.scope) return; N.scope = s; lastSend = 0; if (s === '-' && N.on && ws.readyState === 1) ws.send(JSON.stringify(['s', Math.round(performance.now()), '-', N.car, 0, 0, 0, 0, 0, 0, 0, 0, 0])) }

// ---------- tempos ----------
const api = async (path, body) => { const r = await fetch('/api/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json', 'x-jogador': me() }, body: JSON.stringify(body) } : { headers: { 'x-jogador': me() } }); const j = await r.json().catch(() => ({})); if (r.status === 401) sessionLost(); if (!r.ok) throw new Error(j.erro || r.status); return j }
let ticket = null
export function startRun(key, obs) { ticket = { key, p: api('start', { key, obs, v: 2 }).catch(() => null) } }
export async function finishRun(f, wx) {
  const k = ticket; ticket = null; if (!k || k.key !== f.key) return null; const t = await k.p; if (!t) throw new Error('rede')
  return api('finish', { run: t.run, nome: N.name, carro: f.car, t: f.t, pen: f.pen, wx, rali: f.rally || 0 })
}
// percurso do recordista: diferencas de 16 bits, comprimidas (1 a 20 KB por etapa)
const pipe = (b, s) => new Response(new Blob([b]).stream().pipeThrough(s))
export async function sendGhost(key, g) {
  const n = g.length, d = new DataView(new ArrayBuffer(16 + (n - 4) * 2)); for (let i = 0; i < n; i++) if (i < 4) d.setInt32(i * 4, g[i], true); else { const v = g[i] - g[i - 4]; if (v < -32768 || v > 32767) return; d.setInt16(16 + (i - 4) * 2, v, true) }
  const b = await pipe(d.buffer, new CompressionStream('deflate')).arrayBuffer(); await fetch(`/api/ghost?key=${key}`, { method: 'POST', headers: { 'x-jogador': me() }, body: b })
}
export async function getGhost(key) {
  const r = await fetch('/api/ghost?key=' + encodeURIComponent(key)); if (!r.ok) return null; const R = r.body.pipeThrough(new DecompressionStream('deflate')).getReader(), L = []; let size = 0
  for (;;) { const { done, value } = await R.read(); if (done) break; size += value.length; if (size > 40000) { R.cancel(); return null } L.push(value) }
  if (size < 32 || size % 8) return null; const d = new DataView(await new Blob(L).arrayBuffer()), n = (size - 16) / 2 + 4, g = []; for (let i = 0; i < n; i++) g.push(i < 4 ? d.getInt32(i * 4, true) : g[i - 4] + d.getInt16(16 + (i - 4) * 2, true)); return g
}
export const times = key => api('times?key=' + encodeURIComponent(key))
export const history = () => api('history', {})
export const ownStages = () => api('etapas'), makeStage = (nome, p, len, o, de) => api('etapas', { nome, p, len, o, de, autor: N.name }), dropStage = (id, all) => api('etapas', { apagar: id, todos: all ? 1 : 0 })
export const records = () => api('times')
