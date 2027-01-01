// Obstaculos das etapas dos jogadores: aqui guardam-se e desenham-se na cena do motor. As paredes sao dele: recebe-as no comando "bars" e trata dos choques na fisica do carro.
// Um obstaculo e uma lista de barreiras [x, z, rumo]: uma so (barreira) ou tres desencontradas (chicane). Cada uma tapa a metade direita da estrada, vista nesse rumo.
// As que se poem a mao na vista real sao [x, z, rumo, altura]: ficam exatamente ali, com tres metros.
// As que fecham uma estrada lateral sao [x, z, rumo, altura, meia largura]: tapam-na toda. Contam a parte, porque uma etapa comprida tem muitas.
// Tudo o que se poe agora tem oito numeros, com o tipo, o tamanho e a inclinaçao do chao: ver pecas.js. As de cima sao de etapas mais antigas e continuam a valer.
import { S } from './state.js'
import { KINDS, depth, walls, prepare, paint as draw3d } from './pecas.js'
export { KINDS }
export const MAX = 250, SEALS = 600, EDGE = 40, GAP = 15
const IN = .4, OUT = .7, HT = .95, DEEP = .3, STEP = 14, FREE = 1.5, CLEAR = 15, ROAM = 160 // folga ao eixo, o que entra pela berma, altura e meia espessura da barreira, metros entre as de uma chicane; meia largura das livres, distancia delas as pontas e ate onde se desliza a vista

// ---------- percurso: pontos seguidos [x, z, x, z...] ----------
/** Ponto do percurso mais perto de (x, z): distancia d, metros desde a partida s, rumo a e lado (1 direita, -1 esquerda). */
export function along(L, x, z) {
  let best = { d: Infinity }, s = 0
  for (let i = 0; i + 3 < L.length; i += 2) {
    const dx = L[i + 2] - L[i], dz = L[i + 3] - L[i + 1], n = Math.hypot(dx, dz); if (!n) continue
    const f = Math.max(0, Math.min(1, ((x - L[i]) * dx + (z - L[i + 1]) * dz) / (n * n))), px = L[i] + dx * f, pz = L[i + 1] + dz * f, d = Math.hypot(x - px, z - pz)
    if (d < best.d) best = { d, s: s + n * f, x: px, z: pz, a: Math.atan2(dx, dz), side: (z - pz) * dx - (x - px) * dz >= 0 ? 1 : -1 }; s += n
  }
  best.len = s; return best
}
export function at(L, s) {
  let i = 0; for (; i + 5 < L.length; i += 2) { const n = Math.hypot(L[i + 2] - L[i], L[i + 3] - L[i + 1]); if (s <= n) break; s -= n }
  const dx = L[i + 2] - L[i], dz = L[i + 3] - L[i + 1], f = Math.max(0, Math.min(1, s / (Math.hypot(dx, dz) || 1))); return [L[i] + dx * f, L[i + 1] + dz * f, Math.atan2(dx, dz)]
}
const piece = ([x, z, a], side) => { if (side < 0) a += Math.PI; return [+x.toFixed(1), +z.toFixed(1), +Math.atan2(Math.sin(a), Math.cos(a)).toFixed(3)] }
const norm = a => +Math.atan2(Math.sin(a), Math.cos(a)).toFixed(3), clamp = (v, a, b) => Math.max(a, Math.min(b, v))
/** Peca nova, com as casas decimais que se guardam. gx e gz: quanto sobe o chao por metro, para leste e para sul. */
const item = (x, z, a, y, w, k, gx = 0, gz = 0) => { const c = Math.cos(a), s = Math.sin(a), q = v => +clamp(v, -1.5, 1.5).toFixed(3); return [+x.toFixed(2), +z.toFixed(2), norm(a), +y.toFixed(2), +clamp(w, KINDS[k].lo, KINDS[k].hi).toFixed(2), k, q(gz * s - gx * c), q(gx * s + gz * c)] }
const climb = ([, , a, , , , r, p]) => [p * Math.sin(a) - r * Math.cos(a), p * Math.cos(a) + r * Math.sin(a)]
/** Uma peca antiga passada a nova, no sitio onde ja estava; as que fecham estradas ficam como sao. */
export function modern(q) {
  if (q.length === 8 || q.length === 5) return q; const [x, z, a, y] = q, g = y === undefined ? ground(x, z, a) : { ...road(x, z, y), y }; if (!g) return null
  if (y !== undefined) return item(x, z, a, y, FREE, 0, g.gx, g.gz); const h = (g.w + OUT - IN) / 2, m = IN + h; return item(x - Math.cos(a) * m, z + Math.sin(a) * m, a, g.y, h, 0, g.gx, g.gz)
}
/** Peca de um tipo no ponto p do percurso: as da berma vao para fora da estrada, viradas para ela; as outras tapam a metade onde se tocou. w: meia largura, se nao for a da estrada. */
export function make(kind, L, p, w) {
  if (kind === 'chicane') { const q = [-1, 0, 1].map(k => modern(piece(at(L, p.s + k * STEP), k ? p.side : -p.side))); return q.includes(null) ? null : w ? wide(q, w, L) : q }
  const g = ground(p.x, p.z, p.a), K = KINDS[kind], rx = -Math.cos(p.a), rz = Math.sin(p.a), put = (u, a, w) => item(p.x + rx * u, p.z + rz * u, a, g.y + (g.gx * rx + g.gz * rz) * u, w, kind, g.gx, g.gz); if (!g) return null
  if (K.id === 'flags') return [put(0, p.a, w || g.w + 1.2)]; if (!K.side) { const h = w || (g.w + OUT - IN) / 2; return [put(p.side * (g.w + OUT - h), p.side > 0 ? p.a : p.a + Math.PI, h)] }
  w ||= K.w; if (K.id === 'arrow') { const n = at(L, p.s + 45)[2], turn = Math.sin(n - p.a); return [put(p.side * (g.w + .6 + w), p.a + (turn > 0 ? Math.PI : 0), w)] } // a seta aponta para onde a estrada vira
  return [put(p.side * (g.w + 1 + depth(kind, w) + (K.id === 'stall' ? .8 : 0)), p.a - p.side * Math.PI / 2 + Math.PI, w)]
}
/** Muda o tamanho. Numa chicane a ponta da berma nao mexe: ela cresce para o meio da estrada. */
export function wide(o, w, L) {
  return o.map(q => { if (q.length === 5) return [...q.slice(0, 4), +clamp(w, 1, 12).toFixed(1)]; q = modern(q); if (!q) return null; const [x, z, a, y, h, k] = q, [gx, gz] = climb(q), n = clamp(w, KINDS[k].lo, KINDS[k].hi); if (o.length < 2) return item(x, z, a, y, n, k, gx, gz)
    const p = along(L, x, z), d = p.d || 1, f = (h - n) / d, dx = (x - p.x) * f, dz = (z - p.z) * f; return item(x + dx, z + dz, a, y + gx * dx + gz * dz, n, k, gx, gz) })
}
/** Roda uma peca sobre o chao onde esta. */
export function turned(q, da) { if (q.length === 5) return [q[0], q[1], norm(q[2] + da), q[3], q[4]]; q = modern(q); return q && item(q[0], q[1], q[2] + da, q[3], q[4], q[5], ...climb(q)) }
/** Leva uma peca para outro sitio, com o chao de la. */
export const moved = (q, x, z, g) => item(x, z, q[2], g.y, q[4], q[5], g.gx, g.gz)
/** Limites da meia largura. */
export const range = o => isSeal(o) ? [1, 12, .5] : o.length > 1 ? [.6, 4, .1] : [KINDS[o[0][5] || 0].lo, KINDS[o[0][5] || 0].hi, .1]
export const sizeOf = o => { const q = o.length > 1 || o[0].length < 5 ? modern(o[0]) : o[0]; return q ? q[4] : FREE }
export const middle = o => o[o.length >> 1]
export const isSeal = o => o[0].length === 5
/** Ocupa a estrada? As da berma podem ficar tao juntas quanto se quiser. */
export const blocks = o => !isSeal(o) && !KINDS[o[0][5] || 0].side
/** Se o percurso mudou, ficam so os obstaculos que ainda estao nele. */
export const keep = (O, L) => O.filter(o => { const [x, z, , y] = middle(o), p = along(L, x, z); if (isSeal(o)) return p.d < 130 && fits(L, o[0]); if (y !== undefined && o.length < 2) return p.d < ROAM && [0, L.length - 2].every(i => Math.hypot(L[i] - x, L[i + 1] - z) > CLEAR); return p.d < 8 && p.s >= EDGE && p.s <= p.len - EDGE })

// ---------- estradas: altura e meia largura, do mesmo ficheiro que o motor usa ----------
let raw = null, R = null, fixes = null, send = () => {}
/** Como falar com o motor: o comando bars poe as paredes, heights pede as alturas que ele corrigiu, put muda o carro de sitio (so em modo foto). */
export const wire = f => { send = f }
/** Alturas que o motor acertou nos cruzamentos, em pares [ponto, altura]. */
export const heights = a => { fixes = a; fix() }
const fix = () => { if (!R || !fixes) return; for (let i = 0; i < fixes.length; i += 2) R.y[fixes[i]] = fixes[i + 1]; fixes = null }
export const roads = b => { raw = b }
const load = () => { R = decode(); fix() }
function decode() { // quatro series (x, z, altura, meia largura) em passos de 5 cm: diferencas em varint, duplas nas tres primeiras
  const D = new DataView(raw.buffer, raw.byteOffset, raw.byteLength), h = Array.from({ length: 7 }, (_, i) => D.getInt32(i * 4, true)), t = 28 + h[2] + h[1] * 8, last = []; let n = 0
  for (let i = 0; i < h[0]; i++) last.push(n += D.getUint16(t + i * 3, true) + 1)
  let o = t + h[0] * 3; const out = []
  for (let k = 0; k < 4; k++) {
    const v = new Float32Array(n); let w = 0, end = 0, a = 0, d = 0
    for (let i = 0; i < n; i++) { let q = 0, sh = 0, c; do { c = raw[o++]; q |= (c & 127) << sh; sh += 7 } while (c & 128); q = q >>> 1 ^ -(q & 1); if (i === end) { a = q; d = 0; end = last[w++] } else { d = k < 3 ? d + q : q; a += d } v[i] = a * (k === 1 ? -.05 : .05) }
    out.push(v)
  }
  const stop = new Uint8Array(n); for (const i of last) stop[i - 1] = 1; raw = null; return { x: out[0], z: out[1], y: out[2], w: out[3], stop }
}
/** Altura e meia largura da estrada em (x, z) com este rumo (o rumo distingue as que passam por cima ou por baixo). */
export function ground(x, z, a) {
  if (!R) { if (!raw) return null; load() } const { x: X, z: Z, y: Y, w, stop } = R, sx = Math.sin(a), sz = Math.cos(a); let best = null, bd = 6
  for (let i = 0; i < X.length - 1; i++) {
    if (Math.abs(X[i] - x) > 20 || Math.abs(Z[i] - z) > 20 || stop[i]) continue; const dx = X[i + 1] - X[i], dz = Z[i + 1] - Z[i], n = Math.hypot(dx, dz); if (!n || Math.abs(dx * sx + dz * sz) < n * .8) continue
    const f = Math.max(0, Math.min(1, ((x - X[i]) * dx + (z - Z[i]) * dz) / (n * n))), d = Math.hypot(x - X[i] - dx * f, z - Z[i] - dz * f); if (d < bd) { bd = d; const k = (Y[i + 1] - Y[i]) / (n * n); best = { y: Y[i] + (Y[i + 1] - Y[i]) * f, w: w[i], gx: dx * k, gz: dz * k } }
  }
  return best
}

/** Estrada mais perto de (x, z), em qualquer rumo, a uma altura parecida com y: altura, meia largura e distancia ao eixo. */
let patch = { x: 1e9, z: 0, L: [] }
export function nearRoad(x, z, y) {
  if (!R) { if (!raw) return null; load() } const { x: X, z: Z, y: Y, w, stop } = R
  if (Math.hypot(x - patch.x, z - patch.z) > 80) { patch = { x, z, L: [] }; for (let i = 0; i < X.length - 1; i++) if (!stop[i] && Math.abs(X[i] - x) < 130 && Math.abs(Z[i] - z) < 130) patch.L.push(i) }
  let best = null; for (const i of patch.L) {
    const dx = X[i + 1] - X[i], dz = Z[i + 1] - Z[i], n = dx * dx + dz * dz; if (!n) continue; const f = Math.max(0, Math.min(1, ((x - X[i]) * dx + (z - Z[i]) * dz) / n)), h = Y[i] + (Y[i + 1] - Y[i]) * f; if (Math.abs(h - y) > 15) continue
    const d = Math.hypot(x - X[i] - dx * f, z - Z[i] - dz * f); if (!best || d - w[i] < best.d - best.w) { const k = (Y[i + 1] - Y[i]) / n; best = { y: h, w: w[i], d, gx: dx * k, gz: dz * k } }
  }
  return best
}

// ---------- fechar as estradas laterais ----------
const CELL = 32, key = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(-z / CELL)
let grid = null // troços de estrada por quadrado de 32 m
function index() {
  if (!R) { if (!raw) return false; load() } if (grid) return true; const { x: X, z: Z, stop } = R; grid = new Map(); let r = 0; R.road = new Uint16Array(X.length); R.from = [0]
  for (let i = 0; i < X.length; i++) { R.road[i] = r; if (stop[i]) { r++; R.from.push(i + 1); continue } for (const k of new Set([key(X[i], Z[i]), key(X[i + 1], Z[i + 1])])) { const c = grid.get(k); c ? c.push(i) : grid.set(k, [i]) } } return true
}
const around = (g, x, z) => { const o = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const c = g.get(key(x + i * CELL, z + j * CELL)); if (c) o.push(c) } return o }
/** Estrada mais perto de (x, z), ate 30 m: ponto do eixo, altura, meia largura e rumo. Se passam varias por cima umas das outras, a que estiver mais perto da altura y. */
export function road(x, z, y) {
  if (!index()) return null; const { x: X, z: Z, y: Y, w } = R; let best = null, bv = 30
  for (const c of around(grid, x, z)) for (const i of c) { const dx = X[i + 1] - X[i], dz = Z[i + 1] - Z[i], n = dx * dx + dz * dz; if (!n) continue; const f = Math.max(0, Math.min(1, ((x - X[i]) * dx + (z - Z[i]) * dz) / n)), px = X[i] + dx * f, pz = Z[i] + dz * f, h = Y[i] + (Y[i + 1] - Y[i]) * f, v = Math.hypot(x - px, z - pz) + (y === undefined ? 0 : Math.min(8, Math.abs(h - y) * .5)); if (v < bv) { bv = v; const k = (Y[i + 1] - Y[i]) / n; best = { x: px, z: pz, y: h, w: w[i], a: Math.atan2(dx, dz), gx: dx * k, gz: dz * k } } }
  return best
}
/** Percurso com altura e largura de 4 em 4 metros, arrumado em quadrados para se medir depressa a distancia ate ele. */
let line = null
function survey(L) {
  if (line?.L === L) return line; if (!index()) return null; const { x: X, z: Z, y: Y, w } = R, P = []; let s = 0, y, hw = 3
  for (let i = 0; i + 3 < L.length; i += 2) {
    const dx = L[i + 2] - L[i], dz = L[i + 3] - L[i + 1], n = Math.hypot(dx, dz); if (!n) continue; const m = Math.max(1, Math.round(n / 4))
    for (let k = 0; k < m || k === m && i + 5 >= L.length; k++) {
      const x = L[i] + dx * k / m, z = L[i + 1] + dz * k / m; let bv = 1e9, by, bw
      for (const c of around(grid, x, z)) for (const j of c) { const ex = X[j + 1] - X[j], ez = Z[j + 1] - Z[j], e = Math.hypot(ex, ez); if (!e || Math.abs(ex * dx + ez * dz) < e * n * .75) continue; const f = Math.max(0, Math.min(1, ((x - X[j]) * ex + (z - Z[j]) * ez) / (e * e))), d = Math.hypot(x - X[j] - ex * f, z - Z[j] - ez * f); if (d > 5) continue; const h = Y[j] + (Y[j + 1] - Y[j]) * f, v = d + (y === undefined ? 0 : Math.abs(h - y) * 2); if (v < bv) { bv = v; by = h; bw = w[j] } }
      if (bv < 1e9) { y = by; hw = bw } P.push({ x, z, y, w: hw, s: s + n * k / m })
    }
    s += n
  }
  for (let i = P.length - 2; i >= 0; i--) if (P[i].y === undefined) P[i].y = P[i + 1].y
  const g = new Map(); for (let i = 0; i + 1 < P.length; i++) { const k = key(P[i].x, P[i].z), c = g.get(k); c ? c.push(i) : g.set(k, [i]) } return line = { L, P, g, len: s }
}
/** Folga de um ponto ate a borda do percurso (negativa la dentro) e a quantos metros da partida fica. O que passa por cima ou por baixo nao conta. */
function gap(V, x, z, y) {
  let c = Infinity, s = 0; for (const q of around(V.g, x, z)) for (const i of q) { const a = V.P[i], b = V.P[i + 1]; if (Math.abs(a.y - y) > 3.5) continue; const dx = b.x - a.x, dz = b.z - a.z, f = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - a.x - dx * f, z - a.z - dz * f) - a.w; if (d < c) { c = d; s = a.s + (b.s - a.s) * f } } return { c, s }
}
const SPARE = .9 // o que fica livre entre a berma do percurso e uma estrada fechada
/** Cabe sem entrar no percurso? */
export function fits(L, [x, z, a, y, h]) { const V = survey(L); if (!V) return true; const fx = Math.cos(a), fz = -Math.sin(a); for (let t = -h; ; t = Math.min(h, t + .8)) { if (gap(V, x + fx * t, z + fz * t, y).c < SPARE) return false; if (t >= h) return true } }
export const seal = (g, a = g.a) => [+g.x.toFixed(2), +g.z.toFixed(2), +Math.atan2(Math.sin(a), Math.cos(a)).toFixed(3), +g.y.toFixed(1), +(g.w + OUT).toFixed(1)]
/** Onde as pontas das estradas se ligam a outras: on, por ponta, os sitios [troço, fraçao]; to, por troço, as pontas [ponta, fraçao]. */
let joints = null
function join() {
  if (joints) return joints; const { x: X, z: Z, y: Y, w, stop, from, road: N } = R, on = new Map(), to = new Map(), put = (m, k, v) => { const c = m.get(k); c ? c.push(v) : m.set(k, [v]) }
  for (let r = 0; r + 1 < from.length; r++) for (const e of [from[r], from[r + 1] - 1]) { const best = new Map()
    for (const c of around(grid, X[e], Z[e])) for (const i of c) { if (N[i] === r || stop[i]) continue; const dx = X[i + 1] - X[i], dz = Z[i + 1] - Z[i], n = dx * dx + dz * dz; if (!n) continue; const f = Math.max(0, Math.min(1, ((X[e] - X[i]) * dx + (Z[e] - Z[i]) * dz) / n)), d = Math.hypot(X[e] - X[i] - dx * f, Z[e] - Z[i] - dz * f); if (d > w[i] + 2 || Math.abs(Y[i] + (Y[i + 1] - Y[i]) * f - Y[e]) > 3) continue; const b = best.get(N[i]); if (!b || d < b[2]) best.set(N[i], [i, f, d]) }
    for (const [k, f] of best.values()) { put(on, e, [k, f]); put(to, k, [e, f]) } }
  return joints = { on, to }
}
/** Todas as saidas do percurso: segue cada estrada, e as que nela entroncam, ate haver espaco para a tapar. A que continua antes da partida e depois da meta fica aberta. Nao repete as que ja la estao (have). */
export function sealAll(L, have) {
  const V = survey(L); if (!V) return []; const { x: X, z: Z, y: Y, w } = R, { on, to } = join(), roads = new Set(), out = [], old = have.flat(), G = new Map(), seen = new Set(), Q = []
  const g = i => { let q = G.get(i); if (!q) G.set(i, q = gap(V, X[i], Z[i], Y[i])); return q }, touch = i => g(i).c < 1, tip = s => s < 2 || s > V.len - 2
  const go = (k, d, f, went) => { const r = R.road[k], id = k * 2 + (d > 0); if (went < 150 && !seen.has(id)) { seen.add(id); Q.push([k, d, f, went, R.from[r], R.from[r + 1] - 1]) } } // do ponto k para o lado d, ja a fraçao f do troço
  for (const p of V.P) for (const c of around(grid, p.x, p.z)) for (const i of c) roads.add(R.road[i])
  for (const r of roads) { const a = R.from[r], b = R.from[r + 1] - 1; for (let i = a; i <= b; i++) if (touch(i) && !tip(g(i).s)) { for (const d of [-1, 1]) if (i + d >= a && i + d <= b && !touch(i + d)) go(i, d, 0, 0); if (i < b) for (const [e] of to.get(i) || []) if (!touch(e)) go(e, e === R.from[R.road[e]] ? 1 : -1, 0, 0) } }
  while (Q.length) {
    const [k, d, f0, went, a, b] = Q.shift(), m = k + d
    if (d > 0 ? k >= b : k <= a) { for (const [i, f] of on.get(k) || []) { go(i, 1, f, went); go(i + 1, -1, 1 - f, went) } continue } // acabou: segue por onde ela liga
    const dx = X[m] - X[k], dz = Z[m] - Z[k], n = Math.hypot(dx, dz); let stop = 2, done = false
    for (let t = n * f0; t < n; t++) {
      const f = t / n, q = seal({ x: X[k] + dx * f, z: Z[k] + dz * f, y: Y[k] + (Y[m] - Y[k]) * f, w: w[k], a: Math.atan2(dx, dz) }); if (!fits(L, q)) continue; stop = f; done = true; const near = gap(V, q[0], q[1], q[3]); if (tip(near.s) && near.c < 30) break
      let rest = n - t, end = m; for (; end !== (d > 0 ? b : a) && rest < 20; end += d) rest += Math.hypot(X[end + d] - X[end], Z[end + d] - Z[end]); if (rest < 9 && !on.get(end)) break // um acesso de poucos metros nao leva a lado nenhum
      if (![...old, ...out].some(o => Math.hypot(o[0] - q[0], o[1] - q[1]) < (o[4] === undefined ? 6 : 2.5) && (o[3] === undefined || Math.abs(o[3] - q[3]) < 4))) out.push(q); break
    }
    for (const [e, f] of to.get(Math.min(k, m)) || []) { const h = d > 0 ? f : 1 - f; if (h >= f0 && h <= stop && !touch(e)) go(e, e === R.from[R.road[e]] ? 1 : -1, 0, went + n * h) }
    if (!done && !touch(m)) go(m, d, 0, went + n)
  }
  return out.map(q => [q])
}

// ---------- em jogo ----------
export let bars = []
/** Uma peca como se desenha: centro, direçao, meia largura, tipo e inclinaçao. */
function shape(q, o) {
  let r = 0, p = 0, k = 0; const n = q.length === 5 ? q : modern(q); if (!n) return null; if (q.length === 5) { const g = road(q[0], q[1], q[3]); if (g) [, , , , , , r, p] = item(q[0], q[1], q[2], 0, 1, 0, g.gx, g.gz) } else [, , , , , k, r, p] = n
  return { o, road: q, x: n[0], z: n[1], y: n[3], fx: Math.sin(n[2]), fz: Math.cos(n[2]), h: n[4], k, r, p }
}
/** Poe de pe as pecas de uma etapa; sem lista, tira-as. */
export function start(list) { const had = bars.length; bars = (list || []).flatMap(o => o.map(q => shape(q, o)).filter(Boolean)); if (had || bars.length) send('bars', ...bars.flatMap(walls).flat()) }

// ---------- por pecas a mao, na vista real ----------
/** on: a editar; a: rumo da proxima; kind e w: o que se vai por; ghost: a que se ve por baixo do rato; over: a que esta debaixo dele; sel: o obstaculo escolhido. */
export const hand = { on: false, a: 0, kind: 0, w: KINDS.map(k => k.w), ghost: null, over: null, sel: null, last: null, home: null, ends: [], ok: false }
export function openHand(a, home, ends) { Object.assign(hand, { on: true, a, ghost: null, over: null, sel: null, last: null, home, ends, ok: false, car: null }); eye = null }
export const shutHand = () => { hand.on = false; hand.car = hand.ghost = hand.over = hand.sel = hand.last = null; eye = null }
let eye = null, look = null // a camara do ultimo quadro, com a profundidade guardada; quem a sabe ler
const camera = (V = G.v) => [0, 1, 2].map(i => -(V[i * 4] * V[12] + V[i * 4 + 1] * V[13] + V[i * 4 + 2] * V[14]))
/** Chao debaixo de um ponto do ecra (0 a 1): sitio, altura e quanto sobe para cada lado. Le-se da profundidade da propria cena, por isso serve em bermas, taludes e praças; onde uma copa ou um telhado tapam a estrada, vale a altura da estrada. */
export function under(sx, sy, w = 1, d = .5, a = 0) {
  if (!eye || !look) return null; const D = look(sx, sy, Math.max(1.8, Math.hypot(w, d))); if (!D) return null; const { P, hit } = D; if (!hit) return null
  const [X, Y, Z] = hit, g = nearRoad(X, Z, hand.home[2]), c = Math.cos(a), s = Math.sin(a), near = P.filter(q => Math.abs(-(q[0] - X) * c + (q[2] - Z) * s) <= w + .2 && Math.abs((q[0] - X) * s + (q[2] - Z) * c) <= d + .2); let f = flat(near, X, Z, Y)
  const off = g ? Math.max(0, g.d - g.w) : 0; if (g && f.y - g.y > 1.5 + off * .8) { if (off > 2) return { x: X, z: Z, y: f.y, gx: 0, gz: 0, g, no: true }; // por cima da estrada: deita-se o raio ate a altura dela
    const e = camera(eye.v), k = (g.y - e[1]) / (Y - e[1]), wx = e[0] + eye.org[0], wz = e[2] + eye.org[1], x = wx + (X - wx) * k, z = wz + (Z - wz) * k, n = nearRoad(x, z, g.y) || g; return { x, z, y: n.y, gx: n.gx, gz: n.gz, g: n } }
  if (off > 2) { const R = P.filter(q => Math.hypot(q[0] - X, q[2] - Z) < 1.8), m = flat(R, X, Z, Y), e = R.map(q => Math.abs(q[1] - m.y - m.gx * (q[0] - X) - m.gz * (q[2] - Z))).sort((p, q) => p - q); if (e[e.length >> 1] > .35) return { x: X, z: Z, ...f, g, no: true } } // o chao e liso, uma copa nao
  return { x: X, z: Z, ...f, g }
}
/** Plano que melhor assenta nos pontos, sem os que saltam dele (muros, plantas, carros). */
function flat(P, X, Z, Y) {
  let L = P.filter(q => Math.abs(q[1] - Y) < .4 + 1.1 * Math.hypot(q[0] - X, q[2] - Z)), f = { y: Y, gx: 0, gz: 0 }
  for (let t = 0; t < 4 && L.length > 5; t++) {
    let n = 0, a = 0, b = 0, c = 0, aa = 0, ab = 0, bb = 0, ac = 0, bc = 0; for (const q of L) { const u = q[0] - X, v = q[2] - Z, h = q[1] - Y; n++; a += u; b += v; c += h; aa += u * u; ab += u * v; bb += v * v; ac += u * h; bc += v * h }
    aa -= a * a / n; ab -= a * b / n; bb -= b * b / n; ac -= a * c / n; bc -= b * c / n; const det = aa * bb - ab * ab; if (det < 1e-4 * n * n) break; const gx = (ac * bb - bc * ab) / det, gz = (bc * aa - ac * ab) / det; f = { y: Y + (c - gx * a - gz * b) / n, gx, gz }
    const e = L.map(q => Math.abs(q[1] - f.y - gx * (q[0] - X) - gz * (q[2] - Z))), m = Math.max(.08, [...e].sort((p, q) => p - q)[e.length >> 1] * 2.5); L = L.filter((_, i) => e[i] <= m)
  }
  return f
}
/** Leva a peca escolhida, ou a proxima, para debaixo do ponto do ecra. pick: escolher tambem a que la estiver. */
export function point(sx, sy, pick = true) {
  hand.ghost = hand.over = null; hand.ok = hand.hid = false; const s = hand.sel?.[0], seal = s?.length === 5, k = s ? s[5] || 0 : hand.kind, w = s ? sizeOf(hand.sel) : hand.w[k], a = s ? s[2] : hand.a, p = under(sx, sy, w, depth(k, w), a); if (!p) return
  if (pick) { let bd = 1e9; for (const b of bars) { if (b.o === hand.sel) continue; const u = Math.abs((p.x - b.x) * b.fx + (p.z - b.z) * b.fz), v = Math.abs(-(p.x - b.x) * b.fz + (p.z - b.z) * b.fx), e = Math.hypot(p.x - b.x, p.z - b.z); if (Math.abs(p.y - b.y) < 8 && u < Math.max(.8, depth(b.k, b.h) + .3) && v < b.h + .2 && e < bd) { bd = e; hand.over = b } } if (hand.over) return }
  hand.hid = !!p.no; hand.ok = !p.no && !seal && hand.sel?.length !== 3 && !!p.g && p.g.d < p.g.w + 40 && Math.hypot(p.gx, p.gz) < .8 && hand.ends.every(([x, z]) => Math.hypot(x - p.x, z - p.z) > CLEAR); if (seal || hand.sel?.length === 3) return
  const q = item(p.x, p.z, a, p.y, w, k, p.gx, p.gz); hand.ghost = { ...shape(q), q }
}
export const free = () => [hand.ghost.q]
/** Metros de estrada que cabem num pixel do ecra. */
export const perPixel = () => 2 * Math.max(5, camera()[1] - hand.home[2]) / (G.p[5] * innerHeight || 1)
/** Desliza a vista: a camara segue o carro, por isso e ele que anda (right e up em metros, no sentido do ecra). */
export function pan(M, right, up) {
  if (hand.car && !right && !up) return; if (!hand.car) { const q = M._webMe() >> 2, F = M.HEAPF32; if (!F[q]) return; hand.car = [F[q], F[q + 2]]; hand.pos = hand.car } const V = G.v, n = Math.hypot(V[1], V[9]) || 1, m = Math.hypot(V[0], V[8]) || 1, H = hand.home; let x = hand.pos[0] + V[0] / m * right + V[1] / n * up, z = hand.pos[1] + V[8] / m * right + V[9] / n * up
  const d = Math.hypot(x - H[0], z - H[1]); if (d > ROAM) { x = H[0] + (x - H[0]) * ROAM / d; z = H[1] + (z - H[1]) * ROAM / d } const g = nearRoad(x, z, H[2]); if (g) H[2] = g.y
  hand.pos = [x, z]; send('put', x, H[2] + .6, z)
}

// ---------- desenho em 3D, dentro da cena do motor ----------
const G = { v: new Float32Array(16), p: new Float32Array(16), org: [0, 0], sun: [0, 1, 0] }
/** Escuta o contexto WebGL do motor: aprende a camara e desenha as barreiras no fim da cena, com a profundidade ja feita. */
export function hook(cv) {
  const get = cv.getContext; cv.getContext = function (...a) { const g = get.apply(this, a); if (g && !g.volta) { g.volta = true; listen(g) } return g }
}
function listen(g) {
  const real = k => g[k].bind(g), loc = real('getUniformLocation'), mat = real('uniformMatrix4fv'), bind = real('bindFramebuffer'), names = { viewMatrix: 'v', projectionMatrix: 'p', uOrg: 'org', uSun: 'sun', modelViewMatrix: 'mv', m: 'm' }, none = new Float32Array(16); let fb = null, due = false, prog = null
  g.getUniformLocation = (p, n) => { const l = loc(p, n); if (l && names[n]) l.volta = names[n]; return l }
  /** Peca do carro parado? Com o jogo em pausa o desenho dele fica onde estava. Enquanto se poem barreiras nao aparece, para nao tapar a estrada. */
  const parked = (k, d, o) => { const V = G.v, a = d[o + 12], b = d[o + 13], c = d[o + 14], p = i => k === 'm' ? d[o + 12 + i] : V[i * 4] * (a - V[12]) + V[i * 4 + 1] * (b - V[13]) + V[i * 4 + 2] * (c - V[14]); return Math.hypot(p(0) + G.org[0] - hand.car[0], p(2) + G.org[1] - hand.car[1]) < 3 && p(1) !== 0 }
  g.uniformMatrix4fv = (l, t, d, o = 0, n) => { const k = l?.volta; if (k === 'mv' || k === 'm') { if (hand.car && parked(k, d, o)) return mat(l, t, none) } else if (k) { for (let i = 0; i < 16; i++) G[k][i] = d[o + i]; if (k === 'v' && fb && (bars.length || hand.on)) due = true } n === undefined ? mat(l, t, d, o) : mat(l, t, d, o, n) }
  for (const [f, n] of [['uniform2f', 2], ['uniform3f', 3]]) { const r = real(f); g[f] = (l, ...a) => { if (l?.volta) G[l.volta] = a; r(l, ...a) }; const rv = real(f + 'v'); g[f + 'v'] = (l, d, o = 0, m) => { if (l?.volta) G[l.volta] = Array.from({ length: n }, (_, i) => d[o + i]); m === undefined ? rv(l, d, o) : rv(l, d, o, m) } }
  g.bindFramebuffer = (t, f) => { if (due) { due = false; if (G.p[11] === -1) paint() } bind(t, f); if (t !== g.READ_FRAMEBUFFER) fb = f }
  /** Guarda o estado do motor, faz o trabalho e repoe-no. */
  function aside(f) {
    const p = k => g.getParameter(k), use = p(g.CURRENT_PROGRAM), vao = p(g.VERTEX_ARRAY_BINDING), dm = p(g.DEPTH_WRITEMASK), df = p(g.DEPTH_FUNC), cm = p(g.COLOR_WRITEMASK), vp = p(g.VIEWPORT), rf = p(g.READ_FRAMEBUFFER_BINDING), wf = p(g.DRAW_FRAMEBUFFER_BINDING), au = p(g.ACTIVE_TEXTURE), caps = [g.DEPTH_TEST, g.CULL_FACE, g.BLEND, g.POLYGON_OFFSET_FILL, g.SCISSOR_TEST].map(c => [c, g.isEnabled(c)]); g.activeTexture(g.TEXTURE0); const tx = p(g.TEXTURE_BINDING_2D), sm = p(g.SAMPLER_BINDING); g.bindSampler(0, null)
    try { return f() } finally { bind(g.READ_FRAMEBUFFER, rf); bind(g.DRAW_FRAMEBUFFER, wf); g.bindTexture(g.TEXTURE_2D, tx); g.bindSampler(0, sm); g.activeTexture(au); g.useProgram(use); g.bindVertexArray(vao); g.depthMask(dm); g.depthFunc(df); g.colorMask(...cm); g.viewport(...vp); for (const [c, on] of caps) on ? g.enable(c) : g.disable(c) }
  }
  // a profundidade da cena copia-se para uma textura e dela le-se um quadrado de N por N pontos a volta do rato
  const N = 33; let Z = null
  function keepDepth() {
    const [, , w, h] = g.getParameter(g.VIEWPORT); if (!Z) { const P = g.createProgram(); for (const [t, c] of [[g.VERTEX_SHADER, `#version 300 es\nvoid main(){ gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0.,1.); }`], [g.FRAGMENT_SHADER, `#version 300 es\nprecision highp float; uniform highp sampler2D d; uniform ivec3 c; out uvec4 o; void main(){ ivec2 s=textureSize(d,0),q=c.xy+(ivec2(gl_FragCoord.xy)-${N >> 1})*c.z; bool ok=q.x>=0&&q.y>=0&&q.x<s.x&&q.y<s.y; o=uvec4(ok?floatBitsToUint(texelFetch(d,q,0).r):floatBitsToUint(1.),0u,0u,0u); }`]]) { const s = g.createShader(t); g.shaderSource(s, c); g.compileShader(s); g.attachShader(P, s) } g.linkProgram(P); if (!g.getProgramParameter(P, g.LINK_STATUS)) { console.error(g.getProgramInfoLog(P)); Z = { bad: true }; return } Z = { P, c: loc(P, 'c'), fb: g.createFramebuffer(), out: g.createFramebuffer(), t: null, o: g.createTexture(), vao: g.createVertexArray() }; g.bindTexture(g.TEXTURE_2D, Z.o); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA32UI, N, N); bind(g.FRAMEBUFFER, Z.out); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, Z.o, 0); look = read }
    if (Z.bad) return; if (Z.w !== w || Z.h !== h) { if (Z.t) g.deleteTexture(Z.t); Z.t = g.createTexture(); Z.w = w; Z.h = h; g.bindTexture(g.TEXTURE_2D, Z.t); g.texStorage2D(g.TEXTURE_2D, 1, g.DEPTH_COMPONENT24, w, h); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.NEAREST], [g.TEXTURE_MAG_FILTER, g.NEAREST], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); bind(g.FRAMEBUFFER, Z.fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, Z.t, 0); g.drawBuffers([g.NONE]) }
    bind(g.READ_FRAMEBUFFER, fb); bind(g.DRAW_FRAMEBUFFER, Z.fb); g.disable(g.SCISSOR_TEST); g.blitFramebuffer(0, 0, w, h, 0, 0, w, h, g.DEPTH_BUFFER_BIT, g.NEAREST); eye = { v: G.v.slice(), p: G.p.slice(), org: [...G.org] }
  }
  /** Pontos do mundo a volta de (sx, sy), ate r metros. */
  function read(sx, sy, r) {
    const { v: V, p, org } = eye, cx = Math.floor(sx * Z.w), cy = Math.floor((1 - sy) * Z.h), e = camera(V), wide = Math.max(4, e[1] - hand.home[2]) * 2 / (p[5] * Z.h), step = Math.max(1, Math.ceil(r / wide / (N >> 1))), D = new Uint32Array(N * N * 4), F = new Float32Array(D.buffer)
    aside(() => { bind(g.FRAMEBUFFER, Z.out); g.viewport(0, 0, N, N); for (const c of [g.DEPTH_TEST, g.CULL_FACE, g.BLEND, g.SCISSOR_TEST]) g.disable(c); g.colorMask(true, true, true, true); g.useProgram(Z.P); g.bindVertexArray(Z.vao); g.bindTexture(g.TEXTURE_2D, Z.t); g.uniform3i(Z.c, cx, cy, step); g.drawArrays(g.TRIANGLES, 0, 3); g.readPixels(0, 0, N, N, g.RGBA_INTEGER, g.UNSIGNED_INT, D) })
    const P = []; let hit = null; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const d = F[(j * N + i) * 4]; if (d >= 1) continue; const nx = (cx + (i - (N >> 1)) * step + .5) / Z.w * 2 - 1, ny = (cy + (j - (N >> 1)) * step + .5) / Z.h * 2 - 1, z = -p[14] / (d * 2 - 1 + p[10]), x = nx * -z / p[0], y = ny * -z / p[5], q = [0, 1, 2].map(k => e[k] + V[k * 4] * x + V[k * 4 + 1] * y + V[k * 4 + 2] * z); q[0] += org[0]; q[2] += org[1]; P.push(q); if (i === N >> 1 && j === N >> 1) hit = q }
    return { P, hit }
  }
  function paint() {
    const w = g.getParameter(g.VIEWPORT); aside(() => {
      if (hand.on) { keepDepth(); bind(g.FRAMEBUFFER, fb); g.viewport(...w) } if (!prog) { try { prog = prepare(g, loc) } catch (e) { console.error(e); prog = { bad: true } } } if (prog.bad) return
      const cam = camera(), far = S.set.wx === 'mist' ? 300 : 700, move = hand.ghost && hand.sel, show = bars.filter(b => !(move && hand.ok && b.o === hand.sel)); if (hand.ghost) show.push({ ...hand.ghost, tint: hand.ok ? [.35, .9, .5, .35] : [.15, .02, .03, .7] })
      const near = show.map(b => [b, Math.hypot(b.x - G.org[0] - cam[0], b.y - cam[1], b.z - G.org[1] - cam[2])]).filter(q => q[1] < far); if (!near.length) return; const U = prog.U
      for (const c of [g.CULL_FACE, g.BLEND, g.POLYGON_OFFSET_FILL]) g.disable(c); g.enable(g.DEPTH_TEST); g.depthMask(true); g.depthFunc(g.LEQUAL); g.colorMask(true, true, true, true); g.useProgram(prog.P); g.bindVertexArray(prog.vao); mat(U.v, false, G.v); mat(U.p, false, G.p); g.uniform1f(U.t, performance.now() / 1000 % 3600); g.uniform4f(U.sun, ...G.sun, Math.max(.22, Math.min(1, .3 + G.sun[1] * 2.5)))
      for (const [b, d] of near) { g.uniform4f(U.tint, ...(b.o && b.o === hand.sel ? [1, .85, .1, .45] : b === hand.over || b.o && b.o === hand.last ? [1, .85, .1, .3] : b.tint || [0, 0, 0, 0])); g.uniform1f(U.haze, Math.min(1, (d / far) ** 2)); draw3d(g, prog, b, b.x - G.org[0], b.y, b.z - G.org[1]) }
    })
  }
}
