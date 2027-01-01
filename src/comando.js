// Comandos de jogo (gamepads): conduzir, menus, mapas, barreiras, vibracao e teclas a escolha.
// No Android, o Chrome so chama "standard" aos comandos que conhece pelo nome. Os outros (consolas portateis, por exemplo) vem com a mesma ordem de botoes mas sem essa marca, por isso aqui aceitam-se todos.
import { S, tr } from './state.js'
import * as U from './ui.js'
import * as O from './obst.js'

let X = null // o que o main.js empresta: cmd, A, sound, slide, drive
export const gp = { axis: 0, gas: 0, brake: 0, hand: 0, back: 0 }
const rest = () => { for (const k in gp) gp[k] = 0 }

// ---------- o que cada botao faz ----------
/** Acoes que se podem mudar. Uma ligacao e um botao {b} ou um eixo {a, from, to}, de parado a fundo. */
export const ACTIONS = [['gas', 'Gas', { b: 7 }], ['brake', 'Brake', { b: 6 }], ['steer', 'Steering', { a: 0, from: 0, to: 1 }], ['hand', 'Handbrake', { b: 0 }], ['recover', 'Back on the road', { b: 1 }], ['cam', 'Change the camera', { b: 2 }], ['map', 'Island map', { b: 3 }], ['back', 'Look back', { b: 4 }], ['pause', 'Pause', { b: 9 }]]
const KEY = 'volta.comando'; export let opt = { rumble: 'on', curve: 'mid', dead: 'mid', pads: {} }
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && typeof o.pads === 'object') opt = { ...opt, ...o } } catch {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(opt)) } catch {} }
export const setOpt = (k, v) => { opt[k] = v; store(); if (k === 'rumble' && v === 'on') rumble(200) }
let now = null, was = [], known = '' // comando em uso, botoes do quadro anterior e nome
const mine = () => (now && opt.pads[now.id]) || {}, bind = k => mine()[k] || ACTIONS.find(q => q[0] === k)[2]
const CURVE = { soft: 2, mid: 1.4, hard: 1 }, DEAD = { low: .04, mid: .1, high: .2 }
const XB = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', '↑', '↓', '←', '→', 'Home'], PS = ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options']
export const label = b => { const i = b.b; return i === undefined ? tr('Axis %s', b.a + 1) + (b.a > 3 || b.from ? '' : [' ↔', ' ↕'][b.a % 2]) : (now && /054c|dualsense|dualshock|playstation/i.test(now.id) && PS[i]) || XB[i] || tr('Button %s', i + 1) }
export const keyOf = k => label(bind(k)), key = i => label({ b: i })
export const name = () => now ? now.id.replace(/\s*\((?:standard gamepad|vendor|.*vendor:).*$/i, '').replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '').trim() || tr('Controller') : ''
export const resetKeys = () => { if (now) { delete opt.pads[now.id]; store() } }

const val = (g, b) => b.b !== undefined ? g.buttons[b.b]?.value || 0 : Math.max(0, Math.min(1, ((g.axes[b.a] || 0) - b.from) / (b.to - b.from || 1)))
const curve = x => { const d = DEAD[opt.dead] || .1, m = Math.abs(x); return m > d ? Math.sign(x) * ((Math.min(1, m) - d) / (1 - d)) ** (CURVE[opt.curve] || 1.4) : 0 }
const steer = (g, b) => b.b !== undefined ? 0 : curve(((g.axes[b.a] || 0) - b.from) / (b.to - b.from || 1))
const stick = (g, i) => { const x = g.axes[i] || 0, y = g.axes[i + 1] || 0, m = Math.hypot(x, y), k = m > .18 ? Math.min(1, (m - .18) / .8) ** 1.5 / m : 0; return [x * k, y * k] }

// ---------- escolher uma tecla ----------
let ear = null
/** Espera pelo proximo botao ou eixo e liga-o a acao k; se ja tinha outra, trocam. */
export function listen(k, done) { ear = now ? { k, done, rest: [...now.axes], up: false, end: performance.now() + 7000 } : null; if (!ear) done() }
export const deaf = () => { ear = null }
function hear(g) {
  const over = b => { const { k, done } = ear; ear = null; if (b) { const P = opt.pads[now.id] ||= {}, same = q => q.b !== undefined ? q.b === b.b : b.b === undefined && q.a === b.a && (q.to - q.from) * (b.to - b.from) > 0, old = bind(k), other = ACTIONS.find(q => q[0] !== k && same(bind(q[0]))); if (other && (other[0] !== 'steer' || old.b === undefined)) P[other[0]] = old; P[k] = b; store() } done() }
  if (performance.now() > ear.end) return over(null); const press = g.buttons.findIndex(q => q.value > .5); if (!ear.up) { if (press < 0) ear.up = true; return }
  if (press >= 0 && ear.k !== 'steer') return over({ b: press }); let a = -1, m = .6; g.axes.forEach((v, i) => { const d = Math.abs(v - ear.rest[i]); if (d > m) { m = d; a = i } }); if (a < 0) return
  const r = ear.rest[a], d = Math.sign(g.axes[a] - r); over(ear.k === 'steer' ? { a, from: Math.abs(r) < .3 ? 0 : r, to: 1 } : { a, from: r, to: Math.abs(r) < .3 ? d : -Math.sign(r) })
}

// ---------- vibrar ----------
/** Vibra o comando; se ele nao souber, vibra o aparelho. ms tambem diz a forca. */
export function rumble(ms) {
  if (!(ms > 0) || !S.pad || opt.rumble !== 'on') return; const v = now?.vibrationActuator, f = Math.min(1, .25 + ms / 160), own = () => { try { navigator.vibrate?.(Math.min(400, ms)) } catch {} }
  if (!v?.playEffect || v.effects && !v.effects.includes('dual-rumble')) return own(); try { v.playEffect('dual-rumble', { duration: Math.max(60, Math.min(500, ms * 1.6)), strongMagnitude: f, weakMagnitude: f * .7 }).catch(own) } catch { own() }
}

// ---------- andar nos menus ----------
let cur = null; const spots = new Map(), place = b => b.matches('.scrim') ? U.ui.top || 'fim' : b.id || 'nome' // botao marcado, e onde ele estava em cada folha aberta
const box = () => [...document.querySelectorAll('.scrim')].at(-1) || document.querySelector('.name') || document.getElementById('map') || document.getElementById('extra') || (S.mode === 'menu' ? document.getElementById('menu') : null)
const seen = b => [...b.querySelectorAll('button,input')].filter(e => !e.disabled && e.offsetParent), mid = r => [(r.left + r.right) / 2, (r.top + r.bottom) / 2], typing = e => e?.matches?.('input:not([type=range],[type=checkbox])')
function mark(e, b = box()) {
  if (cur !== e) { cur?.classList.remove('cur'); cur = e; e?.classList.add('cur') } if (!e) return; if (typing(document.activeElement) && document.activeElement !== e) document.activeElement.blur(); if (!typing(e)) e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (b) spots.set(place(b), mid(e.getBoundingClientRect()))
}
/** O menu refaz-se a cada escolha: volta-se a marcar o que ficou no mesmo sitio. */
function hold(free) {
  const b = box(); for (const k of spots.keys()) if (!['menu', 'nome'].includes(k) && !U.ui.kinds.includes(k)) spots.delete(k); if (!b) return mark(null); const w = document.activeElement; if (typing(w) && w !== cur && b.contains(w)) return mark(w, b); if (cur?.isConnected && b.contains(cur) && cur.offsetParent && !cur.disabled) return; const L = seen(b), p = spots.get(place(b)); if (!L.length || free) return mark(null)
  if (p) { const d = e => { const [x, y] = mid(e.getBoundingClientRect()); return Math.hypot(x - p[0], y - p[1]) }; return mark(L.reduce((a, e) => d(e) < d(a) ? e : a), b) } mark((b.matches('.scrim') && b.querySelector('.pick.on')) || (typing(L[0]) && !L[0].value && b.matches('.scrim') && L[0]) || (b.matches('.scrim') ? L.slice(0, 4) : L).find(e => e.matches('.go')) || L[0], b)
}
function move(dx, dy) {
  const b = box(); if (!b) return; if (!cur || !b.contains(cur)) return hold(false); if (dx && cur.type === 'range') { cur.value = +cur.value + dx; cur.dispatchEvent(new Event('input')); cur.dispatchEvent(new Event('change')); return }
  // dentro de um painel que desliza valem primeiro os vizinhos dele; de fora, so conta a parte dele que se ve
  const roll = e => e.closest('.in'), here = roll(cur), rect = e => { const r = e.getBoundingClientRect(), q = roll(e); if (!q || q === here) return r; const c = q.getBoundingClientRect(), y = v => Math.max(c.top, Math.min(c.bottom, v)); return { left: r.left, right: r.right, top: y(r.top) + (r.top - y(r.top)) * .001, bottom: y(r.bottom) + (r.bottom - y(r.bottom)) * .001 } }
  const a = cur.getBoundingClientRect(); let best = null, bs = 1e9; for (const e of seen(b)) {
    if (e === cur) continue; const r = rect(e), [x, y] = mid(r), [cx, cy] = mid(a), go = dx ? (x - cx) * dx : (y - cy) * dy; if (go < 4) continue
    const gap = Math.max(0, dx > 0 ? r.left - a.right : dx < 0 ? a.left - r.right : dy > 0 ? r.top - a.bottom : a.top - r.bottom), off = dx ? Math.max(0, r.top - a.bottom, a.top - r.bottom) : Math.max(0, r.left - a.right, a.left - r.right), s = gap + off * 3 + (dx ? Math.abs(y - cy) : Math.abs(x - cx)) * .3 + (dx && off > 0 ? 400 : 0) + (dy && here && roll(e) !== here ? 1e4 : 0); if (s < bs) { bs = s; best = e }
  }
  if (best) mark(best, b); else if (dy) b.querySelector('.sheet')?.scrollBy(0, dy * 90 * S.u)
}
function press() { hold(false); if (!cur) return; if (typing(cur)) return cur.focus(); const f = cur.form, e = cur; if (f && e.type === 'submit') f.requestSubmit(e); else e.click() }

// ---------- quadro ----------
export function padMode(v) { if (!!S.pad === v) return; S.pad = v; document.body.classList.toggle('pad', v); if (!v) { mark(null); O.hand.at = null } U.controls() }
function find() { // o comando em que se carregou por ultimo
  const L = [...(navigator.getGamepads?.() || [])].filter(q => q && q.connected && q.buttons.length + q.axes.length > 3), same = now && L.find(q => q.index === now.index && q.id === now.id), other = L.find(q => q !== same && q.buttons.some(b => b.value > .5)); return other || same || L.find(q => q.mapping === 'standard') || null
}
let woke = false, last = 0, next = 0, dir = '', spin = 0
function tick(t) {
  requestAnimationFrame(tick); const dt = Math.min(.05, (t - last) / 1000), g = find(); last = t; if (!g) { if (now) { now = null; rest() } return }
  if (!now || g.id !== now.id || g.index !== now.index) { now = g; was = []; known = name(); rest(); deaf() } now = g
  const b = i => g.buttons[i]?.value || 0, hit = i => b(i) > .5 && !(was[i] > .5), run = S.mode === 'run' && !U.ui.top, any = g.buttons.some((q, i) => hit(i))
  if (!S.pad && (any || Math.abs(steer(g, bind('steer'))) > .3 || Math.hypot(...stick(g, 0)) > .4)) { padMode(true); if (known) { U.toast(`${tr('Controller')}: ${known}`); known = '' } if (!run && [0, 12, 13, 14, 15].some(hit)) { hold(U.ui.map || S.mode === 'photo'); woke = true } } if (any) X.sound()
  const done = () => { was = g.buttons.map(q => q.value) }; if (woke) { woke = g.buttons.some(q => q.value > .5); return done() } // o botao que acorda o comando so mostra onde se esta
  if (ear) { hear(g); return done() } if (!S.pad) return done()
  if (run) { mark(null); drive(g) } else { rest(); menus(g, b, hit, dt, t) } done()
}
let held = {}
function drive(g) {
  const pad = b => g.buttons[b]?.value || 0, used = i => ACTIONS.some(q => bind(q[0]).b === i); gp.axis = steer(g, bind('steer')) || (used(15) ? 0 : pad(15)) - (used(14) ? 0 : pad(14)); for (const k of ['gas', 'brake', 'hand', 'back']) gp[k] = val(g, bind(k))
  for (const [k, f] of [['recover', () => X.cmd('recover')], ['cam', () => X.cmd('cam')], ['map', () => S.free && U.openMap()], ['pause', () => X.cmd('pause', true)]]) { const on = val(g, bind(k)) > .5; if (on && held[k] === false) f(); held[k] = on }
}
function menus(g, b, hit, dt, t) {
  held = {}; const sheet = U.ui.top || document.querySelector('.scrim,.name'), map = !sheet && U.ui.map, shot = !sheet && !map && (S.mode === 'photo' || S.mode === 'replay'), menu = !sheet && !map && S.mode === 'menu', aim = map || shot, hand = shot && S.look && O.hand.on, [lx, ly] = stick(g, 0), [rx, ry] = stick(g, 2), zoom = b(7) - b(6)
  if (S.mode === 'load' || S.mode === 'boot' && !sheet) return; hold(aim); const J = aim ? [0, 0] : [lx, ly], d = b(13) > .5 || J[1] > .35 ? '01' : b(12) > .5 || J[1] < -.35 ? '0-1' : b(15) > .5 || J[0] > .35 ? '10' : b(14) > .5 || J[0] < -.35 ? '-10' : ''
  if (d !== dir) { dir = d; next = t + 380 } else if (d && t > next) next = t + 95; else dir = d || dir; if (d && (next === t + 380 || next === t + 95)) move(d === '10' ? 1 : d === '-10' ? -1 : 0, d === '01' ? 1 : d === '0-1' ? -1 : 0)
  if (aim && cur && Math.hypot(lx, ly) > .2) mark(null) // ao mexer a vista, o A volta a ser para o meio do ecra
  if (map) {
    if (lx || ly || rx || ry) { const k = 700 * S.u * dt / map.s; map.x += (lx + rx) * k; map.z += (ly + ry) * k; map.fix() } if (Math.abs(zoom) > .05) map.zoom(Math.exp(zoom * dt * 2.2)); if (hit(0)) return cur ? press() : map.go(map.x, map.z)
    if (map.editing) { if (hit(4)) map.editing.tool(-1); if (hit(5)) map.editing.tool(1); if (hit(3)) map.editing.undo(); if (hit(9)) map.editing.save(); if (hit(1)) map.editing.quit() } else if (hit(1) || hit(3)) U.back(); return
  }
  if (shot) {
    if (S.mode === 'photo' && Math.abs(zoom) > .05) X.cmd('pzoom', Math.exp(-zoom * dt * 1.6)); if (hand && hit(1) && U.drop()) return; if (hit(1) || hit(9)) return U.leave()
    if (hand) { O.hand.at = [.5, .5]; const k = O.perPixel() * 620 * S.u * dt; if (lx || ly || rx || ry) X.slide((lx + rx) * k, -(ly + ry) * k); const s = b(4) > .5 ? 1 : b(5) > .5 ? -1 : 0; if (!s) spin = 0; else if (!spin || t > spin) { spin = t + (spin ? 220 : 450); U.turn(s) } if (hit(3)) U.undo(); if (hit(2)) U.remove(); if (hit(0)) cur ? press() : U.put(.5, .5, true); return }
    if (S.mode === 'photo') { const x = lx + rx, y = ly + ry; if (x || y) X.cmd('orbit', x * 420 * dt, y * 260 * dt) } if (hit(0)) cur ? press() : S.mode === 'photo' && !S.look && X.A.snap(false); return
  }
  if (sheet && ry) document.querySelector('.scrim:last-of-type .sheet')?.scrollBy(0, ry * 1100 * S.u * dt)
  if (menu) { if (rx || ry) { if (!spin) { spin = 1; X.cmd('touch') } X.cmd('pan', -rx * 520 * dt, -ry * 520 * dt) } else spin = 0; if (hit(4)) U.step(-1); if (hit(5)) U.step(1); if (hit(6)) U.tab(-1); if (hit(7)) U.tab(1); if (hit(9)) return U.start() }
  if (hit(9) && S.mode === 'pause' && U.ui.top === 'pause') return X.A.resume(); if (hit(1)) { if (typing(document.activeElement)) return document.activeElement.blur(); return X.back() } if (hit(0)) press()
}
export function setup(x) {
  X = x; addEventListener('gamepaddisconnected', e => { if (now && e.gamepad.index === now.index) { now = null; rest(); if (S.pad && S.mode === 'run') { X.cmd('pause', true); U.toast(tr('The controller was disconnected.')) } } }); requestAnimationFrame(tick)
}
/** Valores ao vivo, para a folha do comando. */
export const live = () => now ? [steer(now, bind('steer')), val(now, bind('gas')), val(now, bind('brake'))] : null
