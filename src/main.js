// Arranque, ciclo principal, comandos e som.
import man from '../build/manifest.json'
import { S, on, emit, tr, lang } from './state.js'
import { N, store, join, poses, send, scope, startRun, finishRun, sendGhost, getGhost, times, here } from './net.js'
import { pull, saved, flushSave } from './conta.js'
import * as D from './draw.js'
import * as U from './ui.js'
import * as O from './obst.js'
import { gp, padMode, rumble, keyOf, setup as pads } from './comando.js'
const $ = id => document.getElementById(id), gl = $('gl'), pad = D.pad
let M = null, prog = { net: 0, eng: 0 }, period = 16.67, probe, act = null

// ---------- medidas ----------
probe = document.createElement('div'); probe.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body.append(probe)
function measure() {
  const w = innerWidth, h = innerHeight, s = getComputedStyle(probe), p = k => parseFloat(s[k]) || 0; S.u = Math.max(.78, Math.min(S.touch ? 1.7 : 1.3, Math.max(w, h) / 860, Math.min(w, h) / 400)); const r = document.documentElement; r.style.fontSize = 10 * S.u + 'px'
  act = { l: p('paddingLeft'), t: p('paddingTop'), r: p('paddingRight'), b: p('paddingBottom') }; for (const k in act) r.style.setProperty('--' + k, act[k] + 'px')
  const d = Math.min(devicePixelRatio || 1, S.touch ? 3 : 2); gl.width = Math.round(w * d); gl.height = Math.round(h * d); if (M) M._webConf(period, Math.min(1, Math.max(.25, .7 / d)), Math.min(1, Math.max(.4, (S.touch ? 2 : 1.6) / d)))
}
const edges = () => { const u = S.u; return { l: act.l + 12 * u, t: act.t + 9 * u, r: act.r + 12 * u, b: act.b + 9 * u } }
let rz; function resize() { clearTimeout(rz); const f = document.activeElement; if (S.touch && f?.matches?.('input.field')) return f.addEventListener('blur', resize, { once: true }) // o teclado do telemovel nao desfaz o que se escreve
  rz = setTimeout(() => { const m = S.mode; measure(); U.build(); D.layout(edges()); if (m === 'pause') U.paused(); else if (m === 'result') U.result() }, 80) }

// ---------- motor ----------
const str = (f, ...a) => { const p = a.map(x => M.stringToNewUTF8(x)); f(...p); p.forEach(x => M._free(x)) }
const cmd = (c, ...a) => { if (M) str(M._webCmd, c, JSON.stringify(a)) }
const A = {
  cmd, begin(c, ...a) { sound(); hour(); cmd('netback', gapBehind(0)); cmd(c, ...a) }, resume() { U.close(); hour(); cmd('pause', false) }, controls: U.controls, volume(v) { M?._webVolume(v) }, insets: () => act, progress: () => Math.min(1, prog.net * .45 + prog.eng * .55), voice: l => voices(l)?.name || '',
  set(k, v) { S.set[k] = v; if (k === 'vol') A.volume(v); if (k === 'car') N.car = +v; if (k === 'tod') hour(); cmd('set', k, v) }, driveTo(x, z) { S.mode = 'run'; cmd('hold', false); cmd('netback', gapBehind(1)); cmd('goto', x, z) }, snap(report) { shot = { report } },
  /** Pede um percurso ao motor, que responde pela ordem dos pedidos. */
  route(pts, f) { asked.push(f); cmd('route', pts) },
  fullscreen() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape').catch(() => {}), () => {}) }
}
let shot = null, asked = [], line = [], slide = [0, 0]
/** Hora da ilha no ciclo dia-noite: sai do relogio, para ser a mesma em todos os computadores. 17 minutos de dia, 7 de noite. */
const hour = () => { const m = Date.now() / 6e4 % 24; cmd('hour', m < 17 ? 6 + m * 15 / 17 : (21 + (m - 17) * 9 / 7) % 24) }
/** Vai buscar o percurso do recordista enquanto a etapa carrega. */
async function ghost(key) {
  if (!N.on || S.set.gho === 'off' || S.set.gho === 'own') return
  try { const [g, t] = await Promise.all([getGhost(key), times(key)]), f = t.top[0]; if (!g || !f || S.stageHud.key !== key || S.set.gho === 'off' || S.set.gho === 'own') return; cmd('ghost', { key, g, car: f.car, n: f.name }); S.ghost = f.name } catch {}
}
/** Metros atras do ponto de partida, para dois jogadores nao nascerem no mesmo sitio. */
const gapBehind = k => N.peers.size ? ([...N.peers.keys()].filter(i => i < N.id).length % 6 + k) * 9 : 0
/** Com ligacao, o jogo mede-se contra jogadores reais; sem ela, contra os rivais inventados. */
let realWas = ''; function real() { if (!M || !S.ready) return; const recs = {}; if (N.on) for (const L of [U.recs, U.ownRecs]) for (const k in L) recs[k] = L[k][1]; const s = JSON.stringify([N.on, recs]); if (s !== realWas) { realWas = s; cmd('real', N.on, recs) } }
on('net', () => { if (N.on) { U.loadRecs(); U.loadOwn() } real(); if (S.mode === 'menu') U.refresh() }); on('recs', real)
const onUi = {
  init(d) { S.init = d }, state(d) { S.state = d; S.set = d.set; N.car = +S.set.car; A.volume(S.set.vol); if (S.mode === 'menu') U.refresh() }, notes(d) { S.notes = d; S.notesId = (S.notesId || 0) + 1 }, where(d) { S.where = d }, stageHud(d) { S.stageHud = d; S.course = d.course || 0; S.ghost = ''; O.start(d.course ? S.obs : null); if (!S.look) ghost(d.key); S.notes = []; S.notesId = (S.notesId || 0) + 1 }, tag(d) { S.tag = d },
  ready() { S.ready = true; cmd('heights'); if (S.mode === 'boot') S.mode = 'menu'; emit('ready'); U.show(); U.loadRecs(true); real(); idle() }, error() { U.fatal('The game stopped', 'Your times are safe. Reload to go on.', true) },
  route(d) { asked.shift()?.(d, line) }, load(d) { O.start(null); asked = []; S.load = d; S.mode = 'load'; S.route = null; S.course = 0; scope('-'); D.resetHud(); U.loading() }, screen(d) { U.close(); if (d.s === 'menu') { if (S.ready) S.mode = 'menu'; scope('-') } else if (S.look) return cmd('pause', true); else { S.mode = 'run'; S.free = d.free } U.show(); if (S.look && d.s === 'menu') U.lookDone() },
  pause(d) { if (S.look) { if (d.on) cmd('photo', 1); return } if (d.on) { S.pause = d; S.mode = 'pause'; U.paused() } else if (S.mode === 'pause') { S.mode = 'run'; U.close() } U.show() },
  begin(d) { if (S.look) return; S.online = null; scope(d.key || 'livre'); if (d.key) startRun(d.key, S.course && S.obs?.length || 0) },
  finish(d) { if (!d.ok) return; S.online = 'wait'; const wx = d.rally ? 'real' : S.set.wx; finishRun(d, wx).then(r => { S.online = r || 'fail'; U.loadRecs(true); if (r?.better && r.mine.rank === 1 && d.g?.length > 9) sendGhost(d.key, d.g).catch(() => {}) }, () => { S.online = 'fail' }).then(U.paintOnline) },
  result(d) { S.result = d; S.mode = 'result'; U.show(); U.result() }, goals(d) { S.goals = d; if (!U.ui.map) U.goals(); else U.ui.map.fix() }, photo(d) { if (S.look && d.on) { cmd('orbit', 0, 2000); cmd('pzoom', 100); if (O.hand.on) cmd('pzoom', .65) } S.mode = d.on ? 'photo' : 'pause'; U.close(); U.show(); if (!d.on) U.paused() }, replay(d) { S.mode = d.on ? 'replay' : 'result'; U.close(); U.show(); if (!d.on) U.result() },
  flash(d) { let b = d.b || ''; if (S.pad && /polegar|left thumb/.test(b)) b = tr('%s accelerates, %s brakes and %s is the handbrake.', keyOf('gas'), keyOf('brake'), keyOf('hand')); else if (!S.touch && /polegar|left thumb/.test(b)) b = tr('Arrows or WASD to drive, space for the handbrake.'); D.flash(d.a, b, d.t ?? 1.2) }, place(d) { D.showPlace(d.a, d.b) }
}
const names = new Map()
const hooks = {
  /** Letreiro com um texto que nao vem nos recursos (etapas ao contrario e dos jogadores). */
  drawLabel(j) {
    if (!j) return null; const [t, bg, fg, w, h] = JSON.parse(j), c = document.createElement('canvas'), x = c.getContext('2d'); c.height = 128; c.width = Math.max(64, Math.min(1024, Math.round(128 * w / h))); x.translate(0, 128); x.scale(1, -1); // o motor le as texturas de baixo para cima
    x.fillStyle = bg; x.fillRect(0, 0, c.width, 128); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'
    let s = 92; do x.font = `700 ${s}px BC`; while (x.measureText(t).width > c.width - 24 && (s -= 4) > 16); x.fillText(t, c.width / 2, 68); return c
  },
  onEvent(t, a, b, x, y) {
    if (t === 0) { const f = onUi[a]; if (f) f(JSON.parse(b)) } else if (t === 1) speak(a, b, x); else if (t === 2) hush(); else if (t === 3) { if (x > 0) pad.buzz(Math.min(400, x)) } else if (t === 4) saved(a); else if (t === 5) a.startsWith('ERRO') ? console.error(a) : console.info(a); else if (t === 6) awake(!!x)
  },
  onFloats(w, a, b) { if (w === 0) D.mini.roads(a); else if (w === 1) U.ui.map?.data(a, b); else if (w === 3) { if (asked.length) { line = a; return } S.route = D.routePath(a); D.mini.k = ''; U.ui.map?.fix() } else if (w === 4) O.heights(a); else label(a) }
}
/** Nome por cima de cada carro: numero, x, y (0 a 1) e distancia. */
function label(a) {
  for (const e of names.values()) e.on = false; const W = innerWidth, H = innerHeight
  for (let i = 0; i < a.length; i += 4) { const p = N.peers.get(a[i]); if (!p || a[i + 3] > 500) continue; let e = names.get(p.id); if (!e) { e = document.createElement('div'); e.className = 'tagn'; $('names').append(e); names.set(p.id, e) } e.on = true; const k = Math.round(a[i + 3] / 10) * 10, s = p.name + (k > 40 ? `|${k} m` : ''); if (e.s !== s) { e.s = s; e.textContent = p.name; if (k > 40) { const m = document.createElement('small'); m.textContent = k + ' m'; e.append(m) } } e.style.transform = `translate(${a[i + 1] * W}px,${a[i + 2] * H}px) translate(-50%,-100%)`; e.style.opacity = Math.max(.25, Math.min(1, 1.3 - a[i + 3] / 450)) }
  for (const [k, e] of names) if (!e.on) { e.remove(); names.delete(k) }
}

// ---------- quadro ----------
let odd = false, peersOn = false, lastT = 0
function frame() {
  requestAnimationFrame(frame); if (M._webSkip() > 1 && (odd = !odd)) return; const t = performance.now(), m = S.mode
  if (m === 'run') input()
  const v = S.hud, driving = N.scope !== '-', live = driving && m !== 'menu' && m !== 'load' && m !== 'boot'
  if (live && N.peers.size) { const P = poses(v[10], v[11], S.touch ? 6 : 12); if (P.length || peersOn) { const q = M._malloc(P.byteLength || 4); M.HEAPF32.set(P, q >> 2); M._webPeers(q, P.length); M._free(q); peersOn = P.length > 0 } } else if (peersOn) { M._webPeers(0, 0); peersOn = false; label([]) }
  if (M._webFrame(gl.width, gl.height) < 0) return
  if (shot) { const s = shot; shot = null; photo(s) } if (!S.ready) { prog.eng = M._webProgress() / 100; U.tick(); return }
  const n = M._webHudN(), p = M._webHud() >> 2; if (n === 20 || (m === 'menu' && n === 3)) v.set(M.HEAPF32.subarray(p, p + 20))
  if (m === 'photo' && S.look && O.hand.on) { const k = O.perPixel() * innerHeight * .012; O.pan(M, (K('ArrowRight', 'KeyD') - K('ArrowLeft', 'KeyA')) * k + slide[0], (K('ArrowUp', 'KeyW') - K('ArrowDown', 'KeyS')) * k + slide[1]); slide = [0, 0]; if (O.hand.at) O.point(...O.hand.at) }
  if (m === 'menu' || m === 'load') U.tick(); else if (n === 20) { D.tickHud(); if (S.free || S.course) D.mini.tick(); const f = M._webFade(), o = +$('shade').style.opacity || 0; if (Math.abs(f - o) > .004) $('shade').style.opacity = o + (f - o) * .2 }
  if (live && N.on && m !== 'replay') { const q = M._webMe() >> 2, me = M.HEAPF32.slice(q, q + 10); if (me[0]) send(me, m === 'run' && Math.abs(me[6]) > .3) }
}

// ---------- comandos ----------
const down = new Set(); let mute = 0, spun = 0
const K = (...c) => c.some(x => down.has(x)) ? 1 : 0, touchMode = v => { if (S.touch !== v) { S.touch = v; U.controls() } }
function input() { const dir = K('ArrowRight', 'KeyD') - K('ArrowLeft', 'KeyA'), auto = pad.auto && pad.live && S.touch && !S.pad && !pad.brake && !pad.hand ? 1 : 0; M._webInput(gp.axis || dir || pad.steer, Math.max(K('ArrowUp', 'KeyW'), pad.gas, auto, gp.gas), Math.max(K('ArrowDown', 'KeyS'), pad.brake, gp.brake), Math.max(K('Space'), pad.hand, gp.hand), Math.max(K('KeyB'), gp.back)) }
function goBack() { if (S.mode === 'photo' && U.drop()) return; if (S.mode === 'photo' || S.mode === 'replay') return U.leave(); if (!U.back() && S.mode === 'run') cmd('pause', true) }
const DRIVE = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyB'])
addEventListener('keydown', e => {
  if (!e.target.matches?.('input')) padMode(false)
  if (e.target.tagName === 'INPUT' && e.target.type !== 'range' || e.ctrlKey || e.metaKey || e.altKey) { if (e.code === 'Escape') goBack(); return } const c = e.code, run = S.mode === 'run'
  if (S.look && O.hand.on && S.mode === 'photo') { if (c === 'KeyQ' || c === 'KeyE') { if (e.repeat && e.timeStamp - spun < 220) return; spun = e.timeStamp; return U.turn(c === 'KeyQ' ? 1 : -1) } if (c === 'KeyZ') return U.undo(); if (c === 'KeyR' || c === 'KeyF') return U.grow(c === 'KeyR' ? 1 : -1); if (c === 'KeyX' || c === 'Delete' || c === 'Backspace') return U.remove(); if (/^Digit[1-9]$/.test(c)) return U.kind(+c[5] - 1); if (c === 'Enter' && !e.target.matches?.('button,input')) return U.drop(); if (DRIVE.has(c)) { e.preventDefault(); down.add(c); return } }
  if (run && DRIVE.has(c)) { e.preventDefault(); down.add(c); if (!e.repeat) touchMode(false); return } if (e.repeat) return
  if (c === 'KeyM') { const s = S.set; if (s.vol > 0) { mute = s.vol; A.set('vol', 0) } else A.set('vol', mute || .8); return }
  if (run) { const f = { KeyR: () => cmd('recover'), KeyC: () => cmd('cam'), KeyP: () => cmd('pause', true), Escape: () => cmd('pause', true), Tab: U.openMap }[c]; if (f) { e.preventDefault(); touchMode(false); f() } }
  else if (c === 'Escape' || (c === 'Tab' && U.ui.map)) { e.preventDefault(); goBack() } else if (c === 'KeyP' && S.mode === 'pause') A.resume()
})
addEventListener('keyup', e => down.delete(e.code)); addEventListener('blur', () => down.clear()); addEventListener('contextmenu', e => { if (e.target.tagName !== 'INPUT') e.preventDefault() })
addEventListener('pointerdown', e => { padMode(false); if (e.pointerType === 'touch') touchMode(true); sound() }, true)
for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) $('pad').addEventListener(t, e => { e.preventDefault(); if (t === 'pointerdown') $('pad').setPointerCapture(e.pointerId); pad.event(e) })
pad.buzz = n => { if (S.pad) return rumble(n); try { navigator.vibrate?.(n) } catch {} }
pads({ cmd, A, sound, back: goBack, slide(x, y) { slide[0] += x; slide[1] += y } })
// a ilha do menu e o modo foto: arrastar, tocar, dois dedos ou a roda do rato
// no menu, um dedo ou o botao esquerdo desloca a ilha; dois dedos deslocam, rodam e aproximam; o botao direito roda
const F = new Map(); let moved = 0, side = false
const two = () => { const [a, b] = [...F.values()]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1]), Math.atan2(b[1] - a[1], b[0] - a[0])] }
gl.addEventListener('contextmenu', e => e.preventDefault())
gl.addEventListener('pointerdown', e => { gl.setPointerCapture(e.pointerId); F.set(e.pointerId, [e.clientX, e.clientY]); if (F.size > 1) moved = 999; else { moved = 0; side = e.button === 2 || e.shiftKey; if (S.mode === 'menu') cmd('touch') } })
gl.addEventListener('pointermove', e => {
  const p = F.get(e.pointerId); if (!p) return; const ph = S.mode === 'photo', g = F.size > 1 ? two() : null, dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (!ph && S.mode !== 'menu') return
  if (g) { const n = two(), f = g[2] / Math.max(1, n[2]); if (ph) return cmd('pzoom', f); cmd('pan', (n[0] - g[0]) / S.u, (n[1] - g[1]) / S.u); cmd('spin', Math.atan2(Math.sin(n[3] - g[3]), Math.cos(n[3] - g[3]))); return cmd('zoom', f, n[0] / S.u, n[1] / S.u) }
  moved += Math.abs(dx) + Math.abs(dy); if (ph && S.look && O.hand.on) { if (moved > 8 * S.u) { const k = O.perPixel(); slide[0] -= dx * k; slide[1] += dy * k } return }
  if (ph) cmd('orbit', dx / S.u, dy / S.u); else if (moved > 8 * S.u) { gl.classList.add('drag'); cmd(side ? 'drag' : 'pan', dx / S.u, dy / S.u) }
})
for (const t of ['pointerup', 'pointercancel']) gl.addEventListener(t, e => { const one = F.size === 1; F.delete(e.pointerId); gl.classList.remove('drag'); if (one && !side && S.mode === 'menu' && moved > 8 * S.u) cmd('fling'); if (t === 'pointerup' && one && !side && S.mode === 'photo' && S.look && O.hand.on && moved <= 8 * S.u) U.put(e.clientX / innerWidth, e.clientY / innerHeight, e.pointerType === 'mouse'); if (t === 'pointerup' && one && !side && S.mode === 'menu' && moved <= 8 * S.u) cmd('tap', e.clientX / S.u, e.clientY / S.u) })
gl.addEventListener('pointermove', e => { if (O.hand.on && e.pointerType === 'mouse') O.hand.at = [e.clientX / innerWidth, e.clientY / innerHeight] }); gl.addEventListener('pointerleave', () => { O.hand.at = O.hand.ghost = O.hand.over = null })
gl.addEventListener('wheel', e => { e.preventDefault(); const f = Math.exp(e.deltaY * .0012); if (S.mode === 'menu') cmd('zoom', f, e.clientX / S.u, e.clientY / S.u); else if (S.mode === 'photo') cmd('pzoom', f) }, { passive: false })

// ---------- som e voz ----------
let ctx = null
async function sound() {
  if (!M || !S.ready) return; if (ctx) { if (ctx.state === 'suspended' && !document.hidden) ctx.resume(); return }
  try { ctx = new AudioContext({ latencyHint: 'interactive' }); const c = ctx; await c.audioWorklet.addModule('/app/' + man.ring); const at = M._webSound(c.sampleRate), n = new AudioWorkletNode(c, 'volta', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { sab: M.wasmMemory.buffer, at, n: M._webRing() } }); n.connect(c.destination); c.resume() } catch (e) { console.warn('som', e) }
}
const synth = globalThis.speechSynthesis; let talk = 0
function voices(l) { const L = (synth?.getVoices() || []).filter(v => v.lang.toLowerCase().startsWith(l)), want = l === 'pt' ? 'pt-pt' : 'en-gb', norm = v => v.lang.toLowerCase().replace('_', '-'); return L.sort((a, b) => (norm(b) === want) - (norm(a) === want) || b.localService - a.localService)[0] }
function told() { M._webSpeaking(talk > 0 ? 1 : 0) }
function speak(text, l, urgent) { const v = synth && voices(l); if (!v) { talk = 0; return told() } if (urgent) hush(); const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = 1.35; u.volume = Math.min(1, S.set.vol ?? .8); talk++; let over = false; const end = () => { if (!over) { over = true; talk = Math.max(0, talk - 1); told() } }; u.onend = u.onerror = end; setTimeout(end, 5000); synth.speak(u); told() }
function hush() { talk = 0; synth?.cancel(); told() }
let lock = null; async function awake(v) { try { if (v && !lock) lock = await navigator.wakeLock?.request('screen'); else if (!v && lock) { await lock.release(); lock = null } } catch {} }
document.addEventListener('visibilitychange', () => { if (document.hidden) { flushSave(); down.clear(); pad.c && pad.off(); if (S.mode === 'run') cmd('pause', true); ctx?.suspend(); synth?.cancel(); lock = null } else ctx?.resume() })

// ---------- fotografias ----------
function photo({ report }) { // no mesmo quadro em que se desenhou, senao a imagem ja la nao esta
  const c = document.createElement('canvas'); c.width = gl.width; c.height = gl.height; const x = c.getContext('2d'); x.drawImage(gl, 0, 0); const v = S.hud, s = c.height / 26
  if (report) { x.fillStyle = '#2f0815cc'; x.fillRect(0, c.height - s * 3.1, c.width, s * 3.1); x.fillStyle = '#fff7e9'; x.font = `700 ${s * 1.15}px BC`; x.fillText((S.free ? [S.where.b, S.where.a].filter(Boolean).join(', ') : S.stageHud.t) || 'Madeira', s, c.height - s * 1.85); x.font = `500 ${s * .85}px B`; x.fillText(`x ${v[10].toFixed(0)}  z ${v[11].toFixed(0)}  y ${v[9].toFixed(0)} m  rumo ${v[12].toFixed(2)}  |  ${S.set.tod}, ${S.set.wx}  |  Volta à Ilha 2.5 web`, s, c.height - s * .65) }
  c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `VoltaAIlha-${report ? `sitio-${v[10] | 0}_${v[11] | 0}` : 'foto'}-${Date.now()}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); U.toast(tr(report ? 'Picture saved with the exact place on it.' : 'Photo saved')) }, 'image/jpeg', .92)
}

// ---------- arranque ----------
const idle = () => { if ('serviceWorker' in navigator && !/^(localhost|127\.)/.test(location.hostname)) setTimeout(() => navigator.serviceWorker.register('/sw.js').catch(() => {}), 4000) }
function unpack(P) { // cada pacote no seu worker: descarregam e descomprimem ao mesmo tempo
  const got = P.map(() => 0), sum = P.reduce((a, p) => a + p.n, 0) + man.tex.n; prog.tick = x => { prog.net = Math.min(1, (got.reduce((a, b) => a + b, 0) + (x ?? prog.tx ?? 0)) / sum) }
  return Promise.all(P.map((p, i) => new Promise((ok, bad) => { const w = new Worker('/app/' + man.unpack); w.onmessage = ({ data: d }) => { if (d.err) { bad(new Error(d.err)); return } if (d.got) { got[i] = d.got; prog.tick(); return } w.terminate(); ok(new Uint8Array(d.out.buffer)) }; w.onerror = e => bad(new Error(e.message)); w.postMessage({ url: '/app/' + p.f, raw: p.raw, i }) })))
}
function* entries(b) { const n = new DataView(b.buffer).getUint32(0, true); for (const [k, o, l] of JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n)))) yield [k, b.subarray(4 + n + o, 4 + n + o + l)] }
async function images() { const r = await fetch('/app/' + man.tex.f); if (!r.ok) throw new Error('texturas'); const b = new Uint8Array(await r.arrayBuffer()); prog.tx = b.length; prog.tick?.(); const o = {}; await Promise.all([...entries(b)].map(async ([k, d]) => { o[k] = await createImageBitmap(new Blob([d], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) })); return o }
const script = src => new Promise((ok, bad) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => bad(new Error(src)); document.head.append(s) })
const rate = () => new Promise(ok => { const L = []; let a = 0; const f = t => { if (a) L.push(t - a); a = t; if (L.length < 24) requestAnimationFrame(f); else ok(L.sort((x, y) => x - y)[8]) }; requestAnimationFrame(f) })
async function boot() {
  document.documentElement.lang = lang(); measure(); U.setup(A, man); D.layout(edges()); D.mapImages(man); const spin = setInterval(() => { if (!M) U.tick() }, 33)
  if (!globalThis.crossOriginIsolated || typeof SharedArrayBuffer === 'undefined' || !document.createElement('canvas').getContext('webgl2')) { clearInterval(spin); return U.fatal('Your browser cannot run the game', 'It needs WebGL 2 and shared memory. Update the browser or try Chrome, Edge, Firefox or Safari.') }
  U.askName(n => { if (S.touch && document.fullscreenEnabled) A.fullscreen(); join(n) }); U.show()
  try {
    const p = rate(), [save, packs, imgs, mod] = await Promise.all([pull(), unpack(man.packs), images(), script('/app/' + man.js).then(() => Volta({ ...hooks, canvas: gl, locateFile: f => '/app/' + (f.endsWith('.wasm') ? man.wasm : man.js), mainScriptUrlOrBlob: '/app/' + man.js, images: {} }))]); mod.images = imgs; period = Math.max(4, await p)
    for (const b of packs) for (const [k, d] of entries(b)) { const q = mod._malloc(d.length || 1), n = mod.stringToNewUTF8(k); mod.HEAPU8.set(d, q); mod._webFile(n, q, d.length); mod._free(n); if (k === 'data/world.bin') O.roads(d.slice()) }
    M = mod; O.hook(gl); O.wire(cmd); gl.addEventListener('webglcontextlost', e => { e.preventDefault(); U.fatal('The game stopped', 'Your times are safe. Reload to go on.', true) }); let ok; str(s => { ok = M._webInit(s) }, save); if (!ok) throw new Error('webgl'); measure(); clearInterval(spin); cmd('ui', lang()); U.build(); D.layout(edges()); requestAnimationFrame(frame)
  } catch (e) { console.error(e); clearInterval(spin); U.fatal('The game stopped', 'Your times are safe. Reload to go on.', true) }
}
on('toast', s => U.toast(s)); on('joined', n => { if (S.ready && S.mode !== 'boot') U.toast(`${n} ${tr('joined')}`) }); addEventListener('resize', resize); synth?.getVoices()
globalThis.volta = { S, N, cmd, get M() { return M } }
boot()
