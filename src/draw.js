// O que se desenha em 2D por cima do jogo: mostradores, mapas e polegares. Mesmas medidas da app Android, em unidades "u".
import { S, tr, time } from './state.js'
import { N, here } from './net.js'
import { bars } from './obst.js'
import { TONE } from './pecas.js'
export const C = { paper: '#fff7e9', acc: '#ff8b1e', ink: '#33081a', bad: '#ff9a88', good: '#8dffb0' }
const FONT = { c8: s => `italic 800 ${s}px BC`, c7: s => `700 ${s}px BC`, c7i: s => `italic 700 ${s}px BC`, c6: s => `600 ${s}px BC`, c6i: s => `italic 600 ${s}px BC`, b4: s => `400 ${s}px B` }
const $ = id => document.getElementById(id), num = v => !Number.isNaN(v)
let I = { l: 0, t: 0, r: 0, b: 0 }, dpr = 1
export const insets = () => I
export function fit(cv, w, h) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); return c }
let hud, W = 1, H = 1, key = ''
export function layout(ins) { I = ins; dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; hud = fit($('hud'), W, H); key = ''; pad.fit(); mini.fit() }

// ---------- mostradores ----------
let msg = null, place = null
export const flash = (a, b, t) => { msg = { a, b, end: performance.now() + t * 1000 }; key = '' }, showPlace = (a, b) => { place = { a, b, end: performance.now() + 4200 }; key = '' }, resetHud = () => { msg = place = null; key = '' }
function say(s, x, y, size, font, color = C.paper, align = 'left', max = 0) { const c = hud; c.font = FONT[font](size * S.u); c.textAlign = align; if (max && c.measureText(s).width > max) { while (s.length > 1 && c.measureText(s + '…').width > max) s = s.slice(0, -1); s += '…' } c.shadowColor = '#000000aa'; c.shadowBlur = 3 * S.u * dpr; c.shadowOffsetY = S.u * dpr; c.fillStyle = color; c.fillText(s, x, y); c.shadowColor = 'transparent' }
export function tickHud() {
  const v = S.hud, now = performance.now(); if (msg && now > msg.end) msg = null; if (place && now > place.end) place = null
  const aim = num(v[16]) ? bearing(v) : 0
  const k = [Math.round(v[1]), v[2], S.free ? Math.round(v[9]) : Math.floor(v[4] * 10), v[6], v[5], v[13], msg?.a, msg?.b, place?.a, S.notesId, S.where.a, S.where.b, S.touch || Math.floor(v[3] * 60) + ',' + Math.floor(v[7] * 200), num(v[16]) && Math.floor(v[16] / 10) + ',' + Math.floor(aim * 20) + ',' + Math.floor(v[17]), num(v[18]) && Math.round(v[18] * 10), num(v[19]) && Math.floor(v[19] * 12), S.stageHud.t].join('|')
  if (k !== key) { key = k; drawHud(v, aim) }
}
export function clearHud() { if (hud && key !== '-') { hud.clearRect(0, 0, W, H); key = '-' } }
const bearing = v => { const dx = v[14] - v[10], dz = v[15] - v[11], s = Math.sin(v[12]), c = Math.cos(v[12]); return Math.atan2(-dx * c + dz * s, dx * s + dz * c) }, sign = x => (x >= 0 ? '+' : '') + x.toFixed(1)
function drawHud(v, aim) {
  const c = hud, u = S.u, { l, t, r, b } = I, cine = v[13] > 0, free = S.free, touch = S.touch, w = W, h = H; c.clearRect(0, 0, w, h)
  const gear = v[2] < 0 ? 'R' : v[2] === 0 ? 'N' : String(v[2] | 0), speed = String(Math.round(v[1]))
  if (!cine) {
    if (touch) { const x = free ? w / 2 : w - r - 200 * u, y = t + 40 * u; say(speed, x + 14 * u, y, 52, 'c8', C.paper, 'right'); say(gear, x + 22 * u, y, 26, 'c7', C.acc) }
    else { say(gear, w - r, h - b - 118 * u, 44, 'c7', C.acc, 'right'); say(speed, w - r, h - b - 44 * u, 92, 'c8', C.paper, 'right'); say('km/h', w - r, h - b - 22 * u, 16, 'b4', C.paper, 'right'); c.fillStyle = '#0006'; c.fillRect(w - r - 230 * u, h - b - 10 * u, 230 * u, 10 * u); c.fillStyle = v[3] > .9 ? '#ff3b30' : C.paper; c.fillRect(w - r - 230 * u, h - b - 10 * u, 230 * u * v[3], 10 * u) }
  }
  if (free) {
    const x = l + 102 * u, room = touch ? w / 2 - 76 * u - x : 420 * u; say(S.where.a || 'Madeira', x, t + 30 * u, 24, 'c8', C.paper, 'left', room)
    say((S.where.b ? S.where.b + ', ' : '') + Math.max(0, Math.round(v[9])) + ' m' + (num(v[19]) ? `, ${Math.floor(v[19]) % 24}:${String(Math.floor(v[19] % 1 * 60)).padStart(2, '0')}` : ''), x, t + 50 * u, 14, 'b4', C.paper, 'left', room)
    if (!cine && num(v[16])) {
      const x0 = l + 13 * u, y = t + 114 * u; c.save(); c.translate(x0, y); c.rotate(aim); c.beginPath(); c.moveTo(0, -12 * u); c.lineTo(8 * u, 9 * u); c.lineTo(0, 4 * u); c.lineTo(-8 * u, 9 * u); c.closePath(); c.fillStyle = C.acc; c.fill(); c.restore()
      say(v[16] > 995 ? (v[16] / 1000).toFixed(1) + ' km' : Math.round(v[16] / 10) * 10 + ' m', x0 + 17 * u, y + 7 * u, 21, 'c7'); if (num(v[17])) { const s = Math.trunc(v[17]), a = Math.abs(s); say((s < 0 ? '-' : '') + (a / 60 | 0) + ':' + String(a % 60).padStart(2, '0'), x0 + 88 * u, y + 7 * u, 21, 'c7', s < 10 ? C.bad : C.paper) }
    }
  } else {
    say(S.stageHud.t || '', l, t + 11 * u, 13, 'b4'); say(time(v[4]), l, t + 41 * u, 32, 'c7')
    if (num(v[18]) && !cine) say((S.ghost || tr('Ghost')) + ' ' + sign(v[18]), l + 96 * u, t + 40 * u, 17, 'c7', v[18] > 0 ? C.bad : C.good)
    if (num(v[6])) say(sign(v[6]), l, t + 61 * u, 18, 'c7', v[6] > 0 ? C.bad : C.good); else if (v[5] > 0) say(`+${Math.round(v[5])} s`, l, t + 61 * u, 18, 'c7', C.bad)
    if (!cine) notes(); if (!cine && place) { say(place.a, l, t + 100 * u, 24, 'c8'); say(place.b, l, t + 118 * u, 14, 'b4') }
    if (!touch) strip(v)
    if (S.course && !cine && num(v[16])) { c.save(); c.translate(l + 122 * u, t + 118 * u); c.rotate(aim); c.scale(1.7 * u, 1.7 * u); c.beginPath(); c.moveTo(0, -12); c.lineTo(8, 9); c.lineTo(0, 4); c.lineTo(-8, 9); c.closePath(); c.fillStyle = C.acc; c.fill(); c.strokeStyle = '#2f0815'; c.lineWidth = 1.4; c.stroke(); c.restore() }
  }
  if (msg) { let y = h * (cine ? .74 : .36); if (msg.a) say(msg.a, w / 2, y + 14 * u, 44, 'c8', C.paper, 'center'); else y -= 24 * u; if (msg.b) say(msg.b, w / 2, y + 40 * u, 18, 'c6', C.paper, 'center') }
}
function strip(v) {
  const y = S.stageHud.prof; if (!y || y.length < 2) return; const c = hud, u = S.u, { l, b } = I, n = y.length, lo = Math.min(...y), range = Math.max(Math.max(...y) - lo, 60), w = 330 * u, top = H - b - 84 * u, hh = 64 * u, at = i => top + hh - 4 * u - (y[i] - lo) / range * (hh - 12 * u)
  const line = new Path2D(); y.forEach((_, i) => i ? line.lineTo(l + w * i / (n - 1), at(i)) : line.moveTo(l, at(0))); const area = new Path2D(line); area.lineTo(l + w, top + hh); area.lineTo(l, top + hh); area.closePath()
  c.fillStyle = '#2f0815bb'; c.fill(area); c.save(); c.clip(area); c.fillStyle = '#ffb53a52'; c.fillRect(l, top, w * v[7], hh); c.restore(); c.strokeStyle = C.paper; c.lineWidth = 2 * u; c.stroke(line); c.fillStyle = '#ffb53a'; c.beginPath(); c.arc(l + w * v[7], at(Math.floor(v[7] * (n - 1))), 5 * u, 0, 7); c.fill()
  say(v[8].toFixed(1) + ' ' + tr('km to go'), l, H - b, 15, 'b4'); say(Math.round(v[9]) + ' m', l + w, H - b, 15, 'b4', C.paper, 'right')
}
function notes() {
  const n = Math.min(S.notes.length, S.touch ? 3 : 4); if (!n) return; const c = hud, u = S.u, t = I.t, big = (S.touch ? 66 : 92) * u, small = (S.touch ? 46 : 62) * u, gap = 8 * u, all = big + (n - 1) * (small + gap); let x = W / 2 - all / 2; if (S.touch) x = Math.min(x, W - I.r - 290 * u - all)
  for (let i = 0; i < n; i++) {
    const { g, d, m } = S.notes[i], s = i ? small : big, ic = s * .7, f = (i ? 13 : 16) * (S.touch ? 1 : 1.3); c.fillStyle = i ? '#2f0815a7' : '#2f0815cc'; c.fillRect(x, t, s, ic + (f + 19) * u)
    c.save(); c.translate(x + (s - ic) / 2, t + 3 * u); c.scale(ic / 60, ic / 60); icon(c, g, d); c.restore(); const word = { H: 'hairpin', Q: 'square', C: 'crest', J: 'jump', X: 'chicane' }[g] || g, long = word.length > 2
    say(long && i ? tr(word).slice(0, 7) : tr(word), x + s / 2, t + ic + (f + 3) * u, long ? f * .85 : f, 'c7i', C.paper, 'center'); if (m) say(tr(m), x + s / 2, t + ic + (f + 15) * u, 11, 'c6', C.paper, 'center'); x += s + gap
  }
}
const COL = { H: '#ff3b30', Q: '#ff3b30', 1: '#ff5a36', 2: '#ff8a2a', 3: '#ffb020', 4: '#ffb53a', 5: '#b9e34b', 6: '#7ddb7a', C: '#8ea2ff', J: '#8ea2ff', X: '#fff7e9' }, ANG = { H: 178, Q: 92, 1: 112, 2: 86, 3: 64, 4: 44, 5: 28, 6: 14 }
function icon(c, g, f) {
  c.strokeStyle = c.fillStyle = COL[g] || C.paper; c.lineJoin = 'round'; c.lineCap = 'butt'; c.beginPath()
  if (g === 'C' || g === 'J') { c.lineWidth = 8; c.moveTo(4, 48); c.quadraticCurveTo(30, g === 'J' ? -8 : 10, 56, 48); c.stroke(); if (g === 'J') { c.beginPath(); c.moveTo(22, 14); c.lineTo(30, 4); c.lineTo(38, 14); c.strokeStyle = '#fff'; c.lineWidth = 5; c.stroke() } return }
  c.lineWidth = 7; if (g === 'X') { for (const [x, y] of [[30, 58], [30, 44], [16, 34], [44, 20], [30, 12], [30, 4]]) c.lineTo(x, y); c.stroke(); return }
  const hp = g === 'H', a = (ANG[g] || 30) / 57.3, rr = hp ? 11 : g === 'Q' ? 5 : 15, x = 30 - f * (hp ? 11 : 7), cy = hp ? 24 : 38, cx = x + f * rr; c.moveTo(x, 58); c.lineTo(x, cy); for (let k = 1; k <= 8; k++) { const q = a * k / 8; c.lineTo(cx - f * Math.cos(q) * rr, cy - Math.sin(q) * rr) }
  const dx = f * Math.sin(a), dy = -Math.cos(a), len = hp ? 16 : 17, hx = cx - f * Math.cos(a) * rr + dx * len, hy = cy - Math.sin(a) * rr + dy * len; c.lineTo(hx, hy); c.stroke(); c.beginPath(); c.moveTo(hx + dx * 9, hy + dy * 9); c.lineTo(hx - dy * 9, hy + dx * 9); c.lineTo(hx + dy * 9, hy - dx * 9); c.fill()
}

// ---------- mapas ----------
const RW = [3.4, 3, 2.6, 1.8, 2.2, 1.9, 1.4, 1, 1, .8], RC = ['#ffd21f', '#ffd21f', '#ffb45c', '#ffd98a', '#fff7e9', '#fff7e9', '#fff7e9', '#fff7e9', '#e9dcc4', '#c9ab84']
function arrow(c, x, y, a, k, col = '#ff3b30') { c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); c.beginPath(); c.moveTo(0, -13); c.lineTo(9, 10); c.lineTo(0, 5); c.lineTo(-9, 10); c.closePath(); c.fillStyle = col; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); c.restore() }
const BLUE = '#3aa0ff'
/** Barreiras vistas de cima: um traco as riscas do eixo para a berma (as livres, ao centro), nunca mais curto do que min pixeis. */
function marks(c, L, sx, sz, s, u, min = 9) {
  for (const [x, z, a, , w] of L.filter(q => q.length === 5)) { const X = sx(x), Z = sz(z), r = min * .5 * u; if (w * s > r) { const dx = -Math.cos(a) * w * s, dz = Math.sin(a) * w * s; for (const [k, col] of [[5, '#33081a'], [3, '#ff2f3d']]) { c.beginPath(); c.moveTo(X - dx, Z - dz); c.lineTo(X + dx, Z + dz); c.lineCap = 'butt'; c.strokeStyle = col; c.lineWidth = k * u; c.stroke() } } for (const [k, col] of [[r * 1.3, '#fff'], [r, '#e0182d']]) { c.fillStyle = col; c.beginPath(); c.arc(X, Z, k, 0, 7); c.fill() } c.fillStyle = '#fff'; c.fillRect(X - r * .62, Z - r * .2, r * 1.24, r * .4) } // estrada fechada: sinal de sentido proibido
  for (const [x, z, a, , w, k] of L.filter(q => q.length === 8 && q[5])) { const n = Math.max(w * s, min * .45 * u), dx = -Math.cos(a) * n, dz = Math.sin(a) * n, X = sx(x), Z = sz(z); for (const [t, col] of [[6.4, '#33081a'], [5, '#fff'], [3.2, TONE[k]]]) { c.beginPath(); c.moveTo(X - dx, Z - dz); c.lineTo(X + dx, Z + dz); c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = t * u; c.stroke() } }
  L = L.filter(q => q.length < 5 || q.length === 8 && !q[5]); for (const [k, w, col] of [[0, 5.5, '#33081a'], [0, 3.6, '#fff'], [1, 3.6, '#ff2f3d']]) { c.beginPath(); for (const [x, z, a, y, w] of L) { const n = Math.max((w ? 2 * w : 3) * s, (y === undefined ? min : min * .8) * u), dx = -Math.cos(a) * n, dz = Math.sin(a) * n, f = y === undefined ? 0 : .5; c.moveTo(sx(x) - dx * f, sz(z) - dz * f); c.lineTo(sx(x) + dx * (1 - f), sz(z) + dz * (1 - f)) } c.setLineDash(k ? [2.6 * u, 2.6 * u] : []); c.lineCap = 'butt'; c.strokeStyle = col; c.lineWidth = w * u; c.stroke() } c.setLineDash([])
}
export const mini = {
  L: [], ox: 0, oz: 0, k: '',
  fit() { const e = $('mini'); if (e) { this.c = fit(e, 92 * S.u, 92 * S.u); this.k = '' } },
  roads(a) { this.L = Array.from({ length: 10 }, () => null); this.ox = a[1] || 0; this.oz = a[2] || 0; for (let i = 0; i + 4 < a.length; i += 5) { const p = this.L[Math.max(0, Math.min(9, a[i] | 0))] ||= new Path2D(); p.moveTo(a[i + 1] - this.ox, a[i + 2] - this.oz); p.lineTo(a[i + 3] - this.ox, a[i + 4] - this.oz) } this.k = '' },
  tick() {
    const v = S.hud, c = this.c; if (!c) return; const [x, z, th] = [v[10], v[11], v[12]], near = [...N.peers.values()].filter(here), k = `${Math.round(x)} ${Math.round(z)} ${th.toFixed(2)} ${near.map(p => Math.round(p.x) + '.' + Math.round(p.z))}`; if (k === this.k) return; this.k = k
    const h = 46 * S.u, s = h / 330; c.clearRect(0, 0, 2 * h, 2 * h); c.save(); c.beginPath(); c.arc(h, h, h - 1, 0, 7); c.clip(); c.fillStyle = '#2f0815cc'; c.fillRect(0, 0, 2 * h, 2 * h); c.save(); c.translate(h, h * 1.25); c.rotate(Math.PI + th); c.scale(s, s); c.translate(this.ox - x, this.oz - z); c.lineCap = 'round'
    for (let r = 9; r >= 0; r--) if (this.L[r]) { c.globalAlpha = r > 7 ? .5 : 1; c.strokeStyle = RC[r]; c.lineWidth = RW[r] * 5.1; c.stroke(this.L[r]) } c.globalAlpha = 1
    if (S.route) { c.save(); c.translate(S.route.x - this.ox, S.route.z - this.oz); c.lineJoin = 'round'; c.strokeStyle = '#ff5a1e'; c.lineWidth = 26; c.stroke(S.route.p); c.restore() }
    const spot = (a, b, col, rad) => { const dx = a - x, dz = b - z, m = Math.min(1, 225 / Math.max(1, Math.hypot(dx, dz))); for (const [q, f] of [[rad * 1.4, '#fff'], [rad, col]]) { c.fillStyle = f; c.beginPath(); c.arc(x - this.ox + dx * m, z - this.oz + dz * m, q, 0, 7); c.fill() } }
    for (const p of near) if (Math.hypot(p.x - x, p.z - z) < 4000) spot(p.x, p.z, BLUE, 19); if (num(v[14]) && !S.course) spot(v[14], v[15], C.acc, 21); if (S.route) spot(S.route.ex, S.route.ez, '#ffd21f', 21); if (S.course && bars.length) marks(c, bars.map(b => b.road), q => q - this.ox, q => q - this.oz, 1, 7); c.restore(); arrow(c, h, h * 1.25, 0, .62 * S.u); c.restore()
  }
}
/** Linha do percurso, em metros da ilha. */
export function routePath(a) { if (a.length < 4) return null; const p = new Path2D(); for (let i = 0; i < a.length; i += 2) p[i ? 'lineTo' : 'moveTo'](a[i] - a[0], a[i + 1] - a[1]); return { p, a, x: a[0], z: a[1], ex: a[a.length - 2], ez: a[a.length - 1] } }
const box = a => { let q = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < a.length; i += 2) q = [Math.min(q[0], a[i]), Math.min(q[1], a[i + 1]), Math.max(q[2], a[i]), Math.max(q[3], a[i + 1])]; return q }
const img = {}; export function mapImages(man) { for (const k of ['sea', 'land']) { img[k] = new Image(); img[k].src = '/app/' + man[k] } }
/** Imagem pequena de uma etapa vista de cima: a ilha, o percurso e os obstaculos. */
export async function thumb(cv, a, obs) {
  await Promise.all([img.sea, img.land].map(q => q.decode().catch(() => {}))); const w = cv.clientWidth, h = cv.clientHeight, r = a && routePath(a); if (!w || !r) return; const c = fit(cv, w, h), u = S.u, [x0, z0, x1, z1] = box(a), s = Math.min((w - 18 * u) / Math.max(700, x1 - x0), (h - 18 * u) / Math.max(450, z1 - z0)), sx = x => (x - (x0 + x1) / 2) * s + w / 2, sz = z => (z - (z0 + z1) / 2) * s + h / 2
  c.fillStyle = '#0d2a44'; c.fillRect(0, 0, w, h); for (const q of [img.sea, img.land]) if (q.naturalWidth) c.drawImage(q, sx(-8), sz(-27640), 57344 * s, 27648 * s)
  c.save(); c.translate(sx(r.x), sz(r.z)); c.scale(s, s); c.lineJoin = c.lineCap = 'round'; for (const [k, col] of [[5.5, '#33081a'], [3, '#ff8b1e']]) { c.strokeStyle = col; c.lineWidth = k * u / s; c.stroke(r.p) } c.restore(); marks(c, obs.flat(), sx, sz, s, u * .7, 7)
  for (const [x, z, col] of [[r.x, r.z, '#39c46a'], [r.ex, r.ez, '#ffd21f']]) for (const [k, f] of [[4.6, '#fff'], [3.2, col]]) { c.fillStyle = f; c.beginPath(); c.arc(sx(x), sz(z), k * u, 0, 7); c.fill() }
}
export class IslandMap {
  constructor(cv, cmd, go, edit) {
    this.edit = edit; this.cv = cv; this.cmd = cmd; this.go = go; this.c = fit(cv, W, H); const v = S.hud; this.car = [v[10], v[11], v[12]]; this.x = edit ? 28672 : v[10]; this.z = edit ? -13000 : v[11]; this.s = edit ? 0 : W / 26e3; this.L = []; this.got = null; this.asked = 0; this.pts = new Map(); this.moved = 0
    this.places = [...(S.init.places || [])].sort((a, b) => a[3] - b[3]); cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); this.pts.set(e.pointerId, [e.clientX, e.clientY]); if (this.pts.size > 1) this.moved = 999; else this.moved = 0 }
    cv.onpointermove = e => { const p = this.pts.get(e.pointerId); if (!p) return; const old = [...this.pts.values()].map(q => [...q]); const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (this.pts.size > 1) { const n = [...this.pts.values()], d = q => Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]); this.zoom(d(n) / Math.max(1, d(old)), (n[0][0] + n[1][0]) / 2, (n[0][1] + n[1][1]) / 2) } else { this.moved += Math.abs(dx) + Math.abs(dy); if (this.moved > 8 * S.u) { this.x -= dx / this.s; this.z -= dy / this.s; this.fix() } } }
    cv.onpointerup = cv.onpointercancel = e => { const one = this.pts.size === 1; this.pts.delete(e.pointerId); if (one && e.type === 'pointerup' && this.moved <= 8 * S.u) this.go(this.x + (e.clientX - W / 2) / this.s, this.z + (e.clientY - H / 2) / this.s) }
    cv.onwheel = e => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * .0016), e.clientX, e.clientY) }; this.fix(); this.timer = setInterval(() => this.draw(), 500)
  }
  close() { clearInterval(this.timer); clearTimeout(this.again) }
  /** Enquadra um percurso, com espaco para os botoes. */
  frame(a) { const [x0, z0, x1, z1] = box(a); this.x = (x0 + x1) / 2; this.z = (z0 + z1) / 2; this.s = Math.min(W * .84 / Math.max(400, x1 - x0), (H - 190 * S.u) / Math.max(250, z1 - z0)); this.fix() }
  low() { return Math.min(W / 57e3, H / 27e3) * .95 }
  fix() { const cl = (v, a, b) => Math.max(a, Math.min(b, v)); this.s = cl(this.s, this.low(), .9 * S.u); this.x = cl(this.x, 0, 57344); this.z = cl(this.z, -27648, 0); this.request(); if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw() }) }
  zoom(f, a = W / 2, b = H / 2) { const px = this.x + (a - W / 2) / this.s, pz = this.z + (b - H / 2) / this.s; this.s = Math.max(this.low(), Math.min(.9 * S.u, this.s * f)); this.x = px - (a - W / 2) / this.s; this.z = pz - (b - H / 2) / this.s; this.fix() }
  request() {
    const { s, x, z, got: g } = this, w = W / 2 / s, h = H / 2 / s; if (g && x - w >= g.a && x + w <= g.b && z - h >= g.c && z + h <= g.d && g.s / s < 1.35 && s / g.s < 1.35) return
    const now = performance.now(); clearTimeout(this.again); if (now - this.asked < 160) { this.again = setTimeout(() => this.request(), 170); return } this.asked = now; const k = s / S.u; this.got = { a: x - 2 * w, b: x + 2 * w, c: z - 2 * h, d: z + 2 * h, s }
    this.cmd('map', this.got.a, this.got.b, this.got.c, this.got.d, k < .045 ? 2 : k < .08 ? 4 : k < .14 ? 6 : 9, Math.max(1, Math.round(1.6 / (k * 4))), k > .2)
  }
  data(a, h) { // o motor manda linhas (classe, n, pontos) e casas (n, pontos)
    this.bx = (this.got.a + this.got.b) / 2; this.bz = (this.got.c + this.got.d) / 2; const L = this.L = Array.from({ length: 10 }, () => null); for (let i = 0; i < a.length;) { const p = L[a[i]] ||= new Path2D(), n = a[i + 1]; for (let j = 0; j < n; j++) p[j ? 'lineTo' : 'moveTo'](a[i + 2 + j * 2] - this.bx, a[i + 3 + j * 2] - this.bz); i += 2 + n * 2 }
    this.homes = h.length ? new Path2D() : null; for (let i = 0; i < h.length;) { const n = h[i]; for (let j = 0; j < n; j++) this.homes[j ? 'lineTo' : 'moveTo'](h[i + 1 + j * 2] - this.bx, h[i + 2 + j * 2] - this.bz); this.homes.closePath(); i += 1 + n * 2 } this.draw()
  }
  draw() {
    const c = this.c, { x, z, s } = this, u = S.u, k = s / u, sx = a => (a - x) * s + W / 2, sz = a => (a - z) * s + H / 2; c.fillStyle = '#0d2a44'; c.fillRect(0, 0, W, H)
    for (const q of [img.sea, img.land]) if (q?.complete && q.naturalWidth) c.drawImage(q, sx(-8), sz(-27640), 57344 * s, 27648 * s)
    const cells = S.goals.cells; if (cells && !this.edit) { c.fillStyle = '#ffc42e3d'; cells.forEach((n, i) => { if (n) for (let b = 0; b < 30; b++) if (n >> b & 1) { const q = i * 30 + b; c.fillRect(sx(q % 224 * 256), sz(-(q / 224 | 0) * 256 - 256), 256 * s + .5, 256 * s + .5) } }) }
    if (this.bx !== undefined) {
      c.save(); c.translate(sx(this.bx), sz(this.bz)); c.scale(s, s); c.lineCap = c.lineJoin = 'round'; if (k > .2 && this.homes) { c.globalAlpha = Math.min(1, (k - .2) / .1); c.fillStyle = '#e58a5e'; c.fill(this.homes); c.globalAlpha = 1 } let f = Math.max(0, Math.min(1, (k - .03) / .47)); f = f * f * (3 - 2 * f)
      for (let r = 9; r >= 0; r--) if (this.L[r]) { const lw = RW[r] * (.55 + f * 2.1) * u; if (r < 7) { c.strokeStyle = '#33081aaa'; c.lineWidth = (lw + 1.6 * u) / s; c.stroke(this.L[r]) } c.strokeStyle = RC[r]; c.lineWidth = lw / s; c.stroke(this.L[r]) } c.restore()
    }
    const mw = k < .045 ? 2 : k < .08 ? 4 : k < .16 ? 6 : k < .34 ? 7 : 99, used = []; c.textAlign = 'center'; c.lineJoin = 'round'
    const label = (n, a, b, size, font, col = C.paper) => { c.font = FONT[font](size); c.strokeStyle = '#2f0815dd'; c.lineWidth = 4 * u; c.strokeText(n, a, b); c.fillStyle = col; c.fillText(n, a, b) }
    for (const [n, px, pz, w] of this.places) { if (w > mw || used.length > 60) break; const a = sx(px), b = sz(pz); if (a < 0 || a > W || b < 0 || b > H) continue; const size = (w <= 2 ? 21 : w <= 5 ? 17 : 15) * u, l = n.length * size * .23 + 6 * u; if (used.some(q => Math.abs(q[0] - a) < q[2] + l && Math.abs(q[1] - b) < q[3] + size * .6)) continue; used.push([a, b, l, size * .6]); label(n, a, b + size * .32, size, w <= 5 ? 'c8' : 'c6i') }
    const vr = (k < .05 ? 3 : 5.5) * u, dot = (a, b, r, col) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(a, b, r * 1.35, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(a, b, r, 0, 7); c.fill() }
    if (S.route) { c.save(); c.translate(sx(S.route.x), sz(S.route.z)); c.scale(s, s); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = '#33081a'; c.lineWidth = 8 * u / s; c.stroke(S.route.p); c.strokeStyle = '#ff5a1e'; c.lineWidth = 5 * u / s; c.stroke(S.route.p); c.restore() }
    if (this.edit) { const P = this.edit(); marks(c, (this.obs?.() || []).flat(), sx, sz, s, u, k < .045 ? 5 : k < .1 ? 8 : 13); const pk = this.pick?.(); if (pk) for (const [w, col] of [[6, '#33081a'], [3, '#ffd21f']]) { c.beginPath(); c.arc(sx(pk[0]), sz(pk[1]), 20 * u, 0, 7); c.strokeStyle = col; c.lineWidth = w * u; c.stroke() } P.forEach(([px, pz], i) => { const a = sx(px), b = sz(pz), last = i === P.length - 1 && i > 0; dot(a, b, (i && !last ? 5 : 9) * u, i === 0 ? '#39c46a' : last ? '#ffd21f' : C.acc); if (i === 0 || last) label(tr(i ? 'Finish' : 'Start'), a, b - 16 * u, 18 * u, 'c7') }); return }
    for (const [, px, pz, seen] of S.goals.views || []) dot(sx(px), sz(pz), vr, seen ? '#39c46a' : C.acc)
    for (const p of N.peers.values()) if (here(p)) { dot(sx(p.x), sz(p.z), 7 * u, BLUE); label(p.name, sx(p.x), sz(p.z) - 13 * u, 16 * u, 'c7', '#cfe8ff') }
    arrow(c, sx(this.car[0]), sz(this.car[1]), Math.PI - this.car[2], u)
  }
}

// ---------- polegares ----------
export const pad = {
  steer: 0, gas: 0, brake: 0, hand: 0, live: false, left: -1, held: new Map(), x0: 0, kx: 0, ky: 0, knob: 0, buzz() {},
  get two() { return S.set.st === 'two' }, get auto() { return S.set.gas === 'auto' },
  fit() { this.c = fit($('pad'), W, H); this.arrange() },
  arrange() { const u = S.u, h = H - I.b, e = W - I.r, l = I.l; this.B = this.auto ? { b: [e - 104 * u, h - 138 * u, e, h], h: [e - 200 * u, h - 84 * u, e - 116 * u, h] } : { g: [e - 92 * u, h - 150 * u, e, h], b: [e - 194 * u, h - 112 * u, e - 102 * u, h], h: [e - 288 * u, h - 84 * u, e - 204 * u, h] }; this.s1 = [l, h - 112 * u, l + 98 * u, h]; this.s2 = [l + 108 * u, h - 112 * u, l + 206 * u, h]; this.rest(); this.draw() },
  rest() { this.kx = I.l + 112 * S.u; this.ky = H - I.b - 60 * S.u; this.knob = 0 }, off() { this.held.clear(); this.left = -1; this.steer = this.gas = this.brake = this.hand = 0; this.rest(); this.draw() },
  draw() {
    const c = this.c, u = S.u; if (!c) return; c.clearRect(0, 0, W, H); const box = (q, r, f) => { c.beginPath(); c.roundRect(q[0] + u, q[1] + u, q[2] - q[0] - 2 * u, q[3] - q[1] - 2 * u, r); c.fillStyle = f; c.fill(); c.strokeStyle = '#fff7e94d'; c.lineWidth = 2 * u; c.stroke() }, tri = (x, y, d, s) => { c.beginPath(); c.moveTo(x + d * s * .55, y); c.lineTo(x - d * s * .45, y - s); c.lineTo(x - d * s * .45, y + s); c.closePath(); c.fillStyle = C.paper; c.fill() }
    if (this.two) for (const [q, d] of [[this.s1, -1], [this.s2, 1]]) { box(q, 16 * u, this.steer * d > 0 ? '#fff7e9a6' : '#2f081573'); tri((q[0] + q[2]) / 2, (q[1] + q[3]) / 2, d, 20 * u) }
    else { c.globalAlpha = this.left >= 0 ? 1 : .62; const { kx, ky } = this; box([kx - 95 * u, ky - 39 * u, kx + 95 * u, ky + 39 * u], 39 * u, '#2f081573'); tri(kx - 81 * u, ky, -1, 11 * u); tri(kx + 81 * u, ky, 1, 11 * u); c.beginPath(); c.arc(kx + this.knob, ky, 31 * u, 0, 7); c.fillStyle = '#fff7e9d9'; c.fill(); c.strokeStyle = C.paper; c.lineWidth = 5 * u; c.stroke(); c.globalAlpha = 1 }
    for (const [k, q] of Object.entries(this.B)) { const on = { g: this.gas, b: this.brake, h: this.hand }[k], r = (k === 'h' ? 42 : 16) * u, x = (q[0] + q[2]) / 2; box(q, r, on ? { g: '#39c46a8c', b: '#ff5a4a8c', h: '#ff8b1e8c' }[k] : '#2f081561'); c.fillStyle = C.paper; c.textAlign = 'center'; if (k === 'h') { c.font = FONT.c7(17 * u); const y = (q[1] + q[3]) / 2; c.fillText(tr('Hand'), x, y - u); c.fillText(tr('brake'), x, y + 15 * u) } else { c.font = FONT.c7(19 * u); c.fillText(tr(k === 'g' ? 'Gas' : 'Brake'), x, q[3] - 14 * u) } }
  },
  which(x, y, was) { let best = 90 * S.u, k = null; for (const [n, q] of Object.entries(this.B)) { const d = Math.hypot(Math.max(q[0] - x, 0, x - q[2]), Math.max(q[1] - y, 0, y - q[3])) - (n === was ? 10 * S.u : 0); if (d < best) { best = d; k = n } } return k },
  sum() { const L = [...this.held.values()], h = L.includes('h') ? 1 : 0; if (h && !this.hand) this.buzz(12); this.gas = L.includes('g') ? 1 : 0; this.brake = L.includes('b') ? 1 : 0; this.hand = h },
  event(e) {
    const { pointerId: id, clientX: x, clientY: y } = e, u = S.u, side = () => { this.steer = x < this.s2[0] - 5 * u ? -1 : 1 }
    if (e.type === 'pointerdown') { if (y < 58 * u) return; this.live = true; if (x < W / 2) { if (this.left < 0) { this.left = id; if (this.two) side(); else { this.x0 = x; this.kx = Math.max(100 * u, Math.min(W / 2 - 60 * u, x)); this.ky = Math.max(103 * u, Math.min(H - 45 * u, y)); this.knob = this.steer = 0 } } } else { const k = this.which(x, y); if (k) this.held.set(id, k); this.sum() } }
    else if (e.type === 'pointermove') { if (id === this.left) { if (this.two) side(); else { const lock = 58 * u; let d = x - this.x0; if (Math.abs(d) > lock) { this.x0 = x - Math.sign(d) * lock; d = Math.sign(d) * lock } const s = d / lock, a = Math.abs(s); this.steer = a < .05 ? 0 : Math.sign(s) * ((a - .05) / .95) ** 1.3; this.knob = d } } else if (this.held.has(id) || e.pointerType === 'touch' && x >= W / 2) { const k = this.which(x, y, this.held.get(id)); if (k) this.held.set(id, k); else this.held.delete(id); this.sum() } else return }
    else { if (id === this.left) { this.left = -1; this.steer = 0; this.rest() } this.held.delete(id); this.sum() } this.draw()
  }
}
export function profile(cv, s) { // perfil do troco no menu
  const w = cv.clientWidth, h = cv.clientHeight; if (!w) return; const c = fit(cv, w, h), u = S.u, y = s.prof, n = y.length, lo = Math.min(...y), range = Math.max(Math.max(...y) - lo, 60), at = i => h - 2 - (y[i] - lo) / range * (h - 16 * u - 4), line = new Path2D(); y.forEach((_, i) => line[i ? 'lineTo' : 'moveTo'](w * i / (n - 1), at(i))); const area = new Path2D(line); area.lineTo(w, h); area.lineTo(0, h)
  c.fillStyle = '#fff7e938'; c.fill(area); c.strokeStyle = C.acc; c.lineWidth = 2 * u; c.stroke(line); c.font = FONT.c6(12 * u); c.fillStyle = C.paper; let end = -9; for (const [f0, name] of s.pl || []) { const f = Math.max(0, Math.min(1, f0)), tw = c.measureText(name).width, x = Math.max(0, Math.min(w - tw, w * f - tw / 2)); if (x < end + 8 * u) continue; const yy = at(Math.floor(f * (n - 1))); c.fillText(name, x, Math.max(11 * u, yy - 7 * u)); c.beginPath(); c.arc(w * f, yy, 2.6 * u, 0, 7); c.fill(); end = x + tw }
}
