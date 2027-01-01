// Menus e folhas. O estado vem todo do motor (S.state, S.result...), como na app.
import { S, on, emit, tr, time, lang, langChoice, setLang, ABOUT } from './state.js'
import { N, join, nameFree, setRoom, roomLink, times, records, history, ownStages, makeStage, dropStage, here } from './net.js'
import { C, register, login, finishLogin, logout, change, store } from './conta.js'
import { profile, IslandMap, pad, routePath, thumb } from './draw.js'
import * as Ob from './obst.js'
import { ICON } from './pecas.js'
import * as Pad from './comando.js'
let A, man // acoes dadas pelo main.js
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
/** cria um elemento: h('div.classe', {onclick}, filhos...) */
export function h(tag, p, ...kids) { const [t, ...cl] = tag.split('.'), e = document.createElement(t || 'div'); if (cl.length) e.className = cl.join(' '); if (p !== null && p !== undefined && p !== false && (typeof p !== 'object' || p instanceof Node || Array.isArray(p))) { kids.unshift(p); p = null } if (p) for (const k in p) if (k in e && k !== 'list') e[k] = p[k]; else e.setAttribute(k, p[k]); for (const k of kids.flat(9)) if (k !== null && k !== undefined && k !== false) e.append(k); return e }
const btn = (cl, label, f, title) => h('button' + cl, { onclick: f, title: title || '', type: 'button' }, label)
const svg = d => { const s = h('span'); s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; return s.firstChild }
const icon = (d, label, f) => { const b = h('button.icon', { onclick: f, title: tr(label), type: 'button' }, svg(d)); b.setAttribute('aria-label', tr(label)); return b }
const D = { set: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4.6v4.8M8 14.6v4.8', flag: 'M6 21V4M6 5h11l-2.5 4L17 13H6', info: 'M12 10.5V18M12 6v.6', hist: 'M12 7v5l3.5 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0', full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', map: 'M9 4 4 6.5V20l5-2.5 6 2.5 5-2.5V4l-5 2.5zM9 4v13.5M15 6.5V20', back: 'M4.5 12a7.5 7.5 0 1 0 2.4-5.5M7 2.5v4.2h4.2', cam: 'M4 8h4l1.6-2.5h4.8L16 8h4v11H4zM12 16.2a3 3 0 1 0 0-6 3 3 0 0 0 0 6', pause: 'M8 5v14M16 5v14' }
const root = document.getElementById('ui'), $ = s => root.querySelector(s)
let menu, load, map = null, turnEl, tagEl, bars = [0, 0, 1, 1]; export const ui = { get map() { return map }, get top() { return stack.at(-1)?.kind }, get kinds() { return stack.map(o => o.kind) } }

// ---------- folhas ----------
const stack = []
function open(kind, width, fill, back = () => pop()) { close(kind); const body = h('div'), s = h('div.scrim', h('div.sheet', { style: `width:${width / 10}rem`, role: 'dialog', ariaModal: 'true' }, h('div.band'), body)); fill(body); root.append(s); stack.push({ kind, s, back }); if (!S.touch) body.querySelector('button,input')?.focus({ preventScroll: true }) }
function pop() { stack.pop()?.s.remove() }
export function close(kind) { for (const o of stack.filter(o => kind ? o.kind === kind : o.kind !== 'conta')) { o.s.remove(); stack.splice(stack.indexOf(o), 1) } }
export function back() { if (map) { closeMap(); return true } const o = stack.at(-1); if (o) { o.back(); return true } return false }
const title = s => h('h2', tr(s)), head = s => h('h3', tr(s)), para = s => h('p', tr(s)), row = (...k) => h('div.row', ...k)
const ask = (t, s, yes, no, act) => open('ask', 520, b => b.append(title(t), para(s), row(btn('.go', tr(yes), () => { pop(); act() }), btn('.go.alt', tr(no), pop))))
const pick = (t, L, now, f) => open('pick', 380, b => { if (t) b.append(title(t)); b.append(...L.map((s, i) => btn('.pick' + (i === now ? '.on' : ''), tr(s), () => { pop(); f(i) }))) })
let toastT; export function toast(s) { if (!s) return; $('#toast')?.remove(); root.append(h('div', { id: 'toast', role: 'status' }, s)); clearTimeout(toastT); toastT = setTimeout(() => $('#toast')?.remove(), 3200) }

const giveup = () => ask('Give up this rally?', 'The times of this rally are lost. Your best times on the stages stay.', 'Give up', 'Keep it', () => { close(); A.cmd('giveup') })
export function paused() {
  const d = S.pause, f = d.free; open('pause', 760, b => {
    b.append(title('Paused'), h('p', d.sub || ''), row(btn('.go', tr('Go on'), A.resume), btn('.go.alt', tr(f ? 'Island map' : 'Restart stage'), () => f ? openMap() : (close(), A.cmd('again'))), btn('.go.alt', tr(d.rally ? 'Leave, keep rally' : 'Main menu'), () => { close(); A.cmd('menu') })))
    const r = row(f && btn('.sm', tr('Goals'), () => A.cmd('goals')), btn('.sm', `${tr('Players')} (${N.peers.size + (N.on ? 1 : 0)})`, players), btn('.sm', tr('Profile'), myProfile), btn('.sm', tr('Photo mode'), () => { close(); A.cmd('photo', 1) }), btn('.sm', tr('Report this place'), () => A.snap(true))); r.style.marginTop = '.8rem'; b.append(r)
    if (d.rally) b.append(btn('.go.alt.quiet', tr('Give up this rally'), giveup)); b.append(head('Settings')); options(b)
  }, A.resume)
}
export const settings = () => open('settings', 760, b => { b.append(title('Settings')); options(b); const g = btn('.go', tr('Close'), pop); g.style.marginTop = '1.2rem'; b.append(g) })
function options(b) {
  const g = h('div.opts'), line = (l, e) => g.append(h('label', h('span', tr(l)), e))
  const choice = (l, k, o) => { const now = () => Math.max(0, o.findIndex(q => q[0] === String(S.set[k]))), s = btn('.sel', tr(o[now()][1]), () => pick(l, o.map(q => q[1]), now(), i => { A.set(k, o[i][0]); s.textContent = tr(o[i][1]); A.controls() })); line(l, s) }
  line('Sound', h('input', { type: 'range', max: 20, value: Math.round((S.set.vol ?? .8) * 20), oninput() { A.volume(this.value / 20) }, onchange() { A.set('vol', this.value / 20) } }))
  { const o = [['auto', 'Phone language'], ['pt', 'Português'], ['en', 'English']], now = o.findIndex(q => q[0] === langChoice()); line('Language', btn('.sel', tr(o[now][1]), () => pick('Language', o.map(q => q[1]), now, i => { setLang(o[i][0]); document.documentElement.lang = lang(); A.cmd('ui', lang()); const m = S.mode; build(); if (m === 'pause') paused(); else settings() }))) }
  choice('Co-driver', 'lang', [['pt', 'Português'], ['en', 'English'], ['off', 'Silent']]); choice('Driving help', 'help', [['on', 'On'], ['off', 'Off']]); choice('Traffic', 'traf', [['off', 'None on the road'], ['few', 'Some'], ['many', 'A lot'], ['rush', 'Rush hour']]); choice('Ghost', 'gho', [['on', 'Stage record'], ['own', 'My best'], ['off', 'Off']]); if (S.mode === 'pause' && S.free) choice('Light', 'tod', LIGHT); choice('Graphics', 'q', [['auto', 'Automatic'], ['low', 'Low'], ['mid', 'Medium'], ['high', 'High']])
  if (S.touch) { choice('Steering', 'st', [['pad', 'Slide the left thumb'], ['two', 'Two buttons']]); choice('Gas', 'gas', [['ped', 'Pedal'], ['auto', 'Automatic']]) }
  b.append(g); const v = S.set.lang === 'off' ? '' : A.voice(S.set.lang), p = h('p', { style: 'margin:.8rem 0 0' }, S.set.lang === 'off' ? tr('The co-driver is silent.') : v ? tr('Voice: %s.', v) : tr('This browser has no voice for the co-driver. The notes still show on the screen.')); b.append(p)
  b.append(btn('.sm', tr('Controller'), gamepad)); b.lastChild.style.marginTop = '.8rem'
  if (!S.touch) b.append(head('Keys'), para('Arrows or WASD drive, space is the handbrake, C changes the camera, R puts you back on the road, B looks back, Tab opens the map, M mutes and Esc pauses. Gamepads work too.'))
}
/** Folha do comando: o que cada botao faz, vibracao e direcao. */
function gamepad() {
  open('gamepad', 760, b => {
    const n = Pad.name(), g = h('div.opts'), line = (l, e) => g.append(h('label', h('span', tr(l)), e)), choice = (l, k, o) => line(l, btn('.sel', tr(o.find(q => q[0] === Pad.opt[k])?.[1] || o[0][1]), () => pick(l, o.map(q => q[1]), o.findIndex(q => q[0] === Pad.opt[k]), i => { Pad.setOpt(k, o[i][0]); gamepad() })))
    b.append(title('Controller'), h('p', n ? n : tr('Press any button on the controller to use it here.')))
    if (n) {
      const L = [h('i'), h('i'), h('i')]; b.append(h('div.live', L.map((e, i) => h('div', tr(['Steering', 'Gas', 'Brake'][i]), h('div.bar', e))))); const T = setInterval(() => { if (!b.isConnected) return clearInterval(T); const v = Pad.live(); if (v) { L[0].style.cssText = `width:8%;margin-left:${46 + v[0] * 46}%`; L[1].style.width = v[1] * 100 + '%'; L[2].style.width = v[2] * 100 + '%' } }, 40)
      for (const [k, l] of Pad.ACTIONS) line(l, btn('.sel', Pad.keyOf(k), e => { const s = e.currentTarget; s.textContent = tr(k === 'steer' ? 'Move the stick…' : 'Press a button…'); Pad.listen(k, () => { if (b.isConnected) gamepad() }) }))
    }
    choice('Vibration', 'rumble', [['on', 'On'], ['off', 'Off']]); choice('Steering feel', 'curve', [['soft', 'Soft'], ['mid', 'Normal'], ['hard', 'Direct']]); choice('Dead zone', 'dead', [['low', 'Small'], ['mid', 'Normal'], ['high', 'Large']]); const K = Pad.key
    b.append(g, h('p', { style: 'margin:.8rem 0' }, tr('In the menus, %s chooses, %s goes back, %s and %s change the car, %s and %s change the tab and %s starts.', K(0), K(1), K(4), K(5), K(6), K(7), K(9))), row(n && btn('.go.alt', tr('Standard'), () => { Pad.resetKeys(); gamepad() }), btn('.go', tr('Close'), () => { Pad.deaf(); pop() })))
  }, () => { Pad.deaf(); pop() })
}
const about = () => open('about', 760, b => { const d = h('p'); d.innerHTML = 'Roads, buildings and names: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>, ODbL, with tiles by the portugal-1to1-open project. Terrain: Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under Copernicus by the EU and ESA. Land cover: DGT COS 2025, CC BY 4.0. Tree cover: Esri and Impact Observatory 10 m land cover, CC BY 4.0. Stages: the route of Rally Vinho Madeira 2026. Letters: Barlow, SIL Open Font License 1.1.'; b.append(h('h2', 'Volta à Ilha'), para(ABOUT), head('Data'), d, btn('.go', tr('Close'), pop)) })

// ---------- online ----------
const wrap = rows => h('table', h('tbody', rows)), board = (L, n = 50) => wrap(L.slice(0, n).map((q, i) => h('tr' + (q.me ? '.me' : ''), h('td', i + 1), h('td.x', q.name), h('td.x.cp', carPic(q.car)), h('td', time(q.t)))))
function players() {
  open('players', 620, b => {
    b.append(title('Players')); const st = !N.on ? tr('Times need an Internet connection.') : N.room ? tr('You are in the private room "%s". Only people with the link get in.', N.room) : tr('You are on the open island. Everybody meets here.'); b.append(h('p', st))
    const L = [...N.peers.values()]; if (N.on) b.append(h('div.pl', h('span', `${N.name} (${tr('you')})`)))
    for (const p of L) { const s = p.scope === '-' ? tr('in the menu') : p.scope === 'livre' ? tr('free drive') : stageName(p.scope); b.append(h('div.pl', h('span', p.name), h('small', s), p.scope === 'livre' && p.x && S.ready && btn('.sm', tr('Go there'), () => { close(); if (map) closeMap(); A.driveTo(p.x, p.z) }))) }
    if (!L.length && N.on) b.append(h('p', { style: 'margin:1rem 0' }, tr('Nobody else is here yet. Send the link to a friend.')))
    const r = row(btn('.go', tr('Copy link'), async () => { const u = roomLink(N.room); try { await navigator.clipboard.writeText(u); toast(tr('Link copied')) } catch { prompt(tr('Copy link'), u) } }), btn('.go.alt', tr(N.room ? 'Back to the open island' : 'Private room'), () => { setRoom(N.room ? '' : Math.random().toString(36).slice(2, 8)); setTimeout(players, 700) }), btn('.go.alt', tr('Close'), () => pop())); r.style.marginTop = '1.2rem'; b.append(r)
  })
}
/** O nome e a conta de quem joga, a parte da lista de jogadores. */
function myProfile() {
  open('profile', 520, b => {
    b.append(title('Profile'), C.user ? '' : h('div.pl', h('span', N.name || '…'), h('small', tr('Your name')), btn('.sm', tr('Change name'), rename)), h('div.pl', h('span', C.user || tr('No account')), h('small', C.user ? tr('Account') : tr('Play on several computers')), accBtn('.sm')))
    const g = btn('.go', tr('Close'), () => pop()); g.style.marginTop = '1.2rem'; b.append(g)
  })
}
// ---------- etapas dos jogadores ----------
let ownL = [], ownAt = 0, draft = null; export const ownRecs = {}
export function loadOwn(force) { if (!force && Date.now() - ownAt < 20000) return Promise.resolve(); ownAt = Date.now(); return ownStages().then(r => { ownL = r.list; for (const k in ownRecs) delete ownRecs[k]; for (const s of ownL) s.best.forEach((b, i) => { if (b) ownRecs[s.id + (i ? '-c-inv' : '-c')] = b }); emit('recs') }) }
const ownKey = (s, inv) => s.id + (inv ? '-c-inv' : '-c')
const lines = new Map() // percursos ja pedidos ao motor
/** Imagem da etapa vista de cima; so se desenha quando aparece na lista. Abre o mapa grande. */
function picture(s) {
  const cv = h('canvas'), b = h('button.thumb', { onclick: () => editor(true, s), title: tr('See the map'), type: 'button' }, cv); b.setAttribute('aria-label', `${tr('See the map')}: ${s.n}`)
  const o = new IntersectionObserver(E => { if (!E.some(q => q.isIntersecting)) return; o.disconnect(); const a = lines.get(s.id); if (a) thumb(cv, a, s.o); else A.route(s.p, (d, line) => { if (d.ok) { lines.set(s.id, line); thumb(cv, line, s.o) } }) }); o.observe(cv); return b
}
/** Apaga uma etapa de quem joga. n: outros jogadores com tempos nela, que se perdem tambem. */
function erase(id, n, t = 'Delete this stage?') {
  ask(t, !n ? 'Your times on it are deleted too.' : tr(n === 1 ? '1 other player has times on it. All the times on it are deleted, in both directions, and cannot be recovered.' : '%s other players have times on it. All the times on it are deleted, in both directions, and cannot be recovered.', n), 'Delete', 'Keep it', () => dropStage(id, n > 0).then(() => loadOwn(true)).then(() => { own(); toast(tr('Stage deleted')) }, async e => {
    if (e.message !== 'usada') { own(); return toast(tr('Could not reach the server. Check your Internet connection.')) } await loadOwn(true).catch(() => {}); own(); erase(id, ownL.find(s => s.id === id)?.outros || 1, t) })) // alguem fez um tempo entretanto: pergunta-se outra vez, ja com o aviso certo
}
function own() {
  open('own', 720, b => {
    const list = h('div', '…'), g = btn('.go.alt', tr('Close'), pop); g.style.marginTop = '1rem'; b.append(title('Players\' stages'), para('Pick two points on the map and the game builds a stage on the roads between them. Everybody can drive it, both ways, with its own online times.'), btn('.go', tr('Create a stage'), () => editor(true)), list, g)
    const paint = () => list.replaceChildren(...(ownL.length ? ownL.map(s => h('div.own', picture(s), h('div', h('b.c7', s.n), h('small', `${(s.len / 1000).toFixed(1)} km, ${s.by}`), s.o.length > 0 && h('small', count(s.o)), s.best[0] && h('small', `${tr('Record')}: ${time(s.best[0][1])} ${s.best[0][0]}`)), h('div.row', btn('.sm.on', tr('Drive'), () => run(s, false)), btn('.sm', tr('Reversed'), () => run(s, true)), btn('.sm', tr('Times'), () => online(ownKey(s, false))), btn('.sm', tr('Edit'), () => modify(s)), s.mine > 0 && btn('.sm.fix', '×', () => erase(s.id, s.outros), tr('Delete'))))) : [h('p', { style: 'margin:1rem 0' }, tr(N.on ? 'There are none yet. Make the first one.' : 'Times need an Internet connection.'))]))
    paint(); loadOwn(true).then(paint, paint)
  })
}
/** "2 obstaculos, 14 estradas fechadas" */
function count(O) { const n = O.filter(Ob.isSeal).length, m = O.length - n; return [m && tr(m === 1 ? '1 obstacle' : '%s obstacles', m), n && tr(n === 1 ? '1 road closed' : '%s roads closed', n)].filter(Boolean).join(', ') }
/** Edita uma etapa de jogador. A propria e trocada pela nova; a de outro fica como esta e grava-se uma copia. */
function modify(s) { if (map) closeMap(); draft = { pts: s.p.map(p => [...p]), obs: s.o.map(o => o.map(q => [...q])), len: s.len, up: 0, name: s.n, tool: 'edit', of: s, hist: [] }; editor() }
function run(s, inv) { close(); S.obs = s.o; A.begin('course', { id: s.id, n: s.n, p: s.p }, inv) }
/** Ajuda que so se ve com um comando na mao. */
const tip = (s, ...k) => h('span.tip', tr(s, ...k.map(Pad.key)))
/** Mapa de uma etapa. A fazer: cada toque prolonga o percurso ou poe um obstaculo. Ja feita (ro): so se ve. */
const TOOLS = [['pts', 'Route'], ['put', 'Obstacles'], ['edit', 'Edit'], ['look', 'Real view']]
// ---------- menu dos obstaculos: o mesmo no mapa e na vista real ----------
/** Graus que cada toque roda. */
let degrees = Math.max(1, Math.min(90, +store.get('volta.giro') || 30)); const rad = () => degrees * Math.PI / 180
/** Regua com o nome e o valor a vista. */
function slide(label, show, get, set, done) { const v = h('b'), i = h('input', { type: 'range', oninput() { set(+this.value); v.textContent = show(+this.value) }, onchange() { done?.(); if (S.pad) return; this.blur() } }), e = h('label.sl', h('span', tr(label), ' ', v), i); i.setAttribute('aria-label', tr(label)); e.sync = () => { const [lo, hi, st, now] = get(); Object.assign(i, { min: lo, max: hi, step: st, value: now }); v.textContent = show(+i.value) }; e.sync(); return e }
const giro = () => slide('Turn by', v => v + '°', () => [1, 90, 1, degrees], v => { degrees = v }, () => store.set('volta.giro', String(degrees)))
const metres = v => (2 * v).toFixed(1) + ' m'
/** Cartoes com o desenho de cada obstaculo. */
function palette(kinds, now, go) { const e = h('div.pal', kinds.map(k => { const K = Ob.KINDS[k], n = tr(K ? K.n : 'Chicane'), b = h('button', { type: 'button', onclick() { go(k); e.sync() } }), i = h('i'); i.innerHTML = `<svg viewBox="0 0 48 36" aria-hidden="true">${ICON[K ? K.id : k]}</svg>`; b.append(i, h('span', n)); b.k = k; return b })); e.sync = () => { for (const b of e.children) { const on = b.k === now(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on) } }; e.sync(); return e }
/** Roda um obstaculo; uma chicane so troca de lado. */
function spun(o, k, L) { if (o.length < 2) { const q = Ob.turned(o[0], k * rad()); return q && [q] } const w = Ob.sizeOf(o), m = Ob.modern(Ob.middle(o)); return m && Ob.make('chicane', L, Ob.along(L, m[0], m[1]), w) }
/** Guarda como estava, para o Desfazer. */
const keepObs = () => { (draft.hist ||= []).push(JSON.stringify(draft.obs)); if (draft.hist.length > 60) draft.hist.shift() }
const backObs = () => { const q = draft.hist?.pop(); if (q) draft.obs = JSON.parse(q) }
const few = () => draft.obs.filter(o => !Ob.isSeal(o)).length
function editor(fresh, s) {
  close(); if (fresh || !draft) draft = s ? { pts: s.p, obs: s.o, len: s.len, name: s.n, tool: 'look', ro: s } : { pts: [], obs: [], len: 0, name: '', tool: 'pts', hist: [] }; draft.kind ??= 0; S.route = null; const { ro } = draft, cv = h('canvas'), info = h('span'); let sel = null
  const undo = btn('', tr('Undo'), () => { sel = null; if (draft.tool !== 'pts') { backObs(); map.fix(); tell() } else { draft.pts.pop(); draft.moved = true; again() } }), save = btn('', tr('Save'), name), quit = () => { closeMap(); draft = null; S.route = null; own() }, leave = () => draft.hist?.length || draft.moved ? ask('Leave without saving?', 'The changes to this stage are lost.', 'Leave', 'Keep editing', quit) : quit()
  const verb = (t, c) => tr(S.touch ? t : c), sum = () => `${(draft.len / 1000).toFixed(1)} km` + (draft.obs.length ? `, ${count(draft.obs)}` : '')
  const hint = () => sel ? draft.tool === 'put' ? tr('Turn it, change its size or remove it.') : verb('Tap another place on the road to move it.', 'Click another place on the road to move it.') : draft.tool === 'edit' ? verb('Tap an obstacle or a closed road to change it.', 'Click an obstacle or a closed road to change it.') : draft.tool === 'look' && !ro ? verb('Tap the route to go there and build by hand.', 'Click the route to go there and build by hand.') : draft.tool === 'look' ? verb('Tap the route to see the real place from above.', 'Click the route to see the real place from above.') : draft.tool === 'put' ? verb('Tap the route to place it. Tap one that is there to change it.', 'Click the route to place it. Click one that is there to change it.') : `${tr('climbs %s m', Math.round(draft.up))}. ${tr('Choose another point to go on from there.')}`
  const tell = s => { info.textContent = s || (draft.pts.length === 0 ? verb('Tap the road where the stage starts.', 'Click the road where the stage starts.') : draft.pts.length === 1 ? tr('Now choose the finish.') : `${sum()}${draft.tool === 'pts' ? ', ' : '. '}${hint()}`); undo.disabled = draft.tool === 'pts' ? !draft.pts.length : !draft.hist?.length; save.disabled = draft.pts.length < 2 || draft.len < 500; for (const b of tools.children) { b.classList.toggle('on', b.value === draft.tool); b.disabled = b.value !== 'pts' && !draft.len } autoB.disabled = !draft.len; wipeB.disabled = !draft.obs.length; one.hidden = !sel; many.hidden = !!sel || draft.tool === 'put'; pal.hidden = draft.tool !== 'put'; if (sel) { size.sync(); by.hidden = sel.length > 1 } }
  const tools = h('div.tl', !ro && TOOLS.map(([k, l]) => h('button', { value: k, type: 'button', onclick() { draft.tool = k; sel = null; map.fix(); tell() } }, tr(l))))
  const no = 'That would block the route.', act = (l, f, v) => { const b = h('button', { type: 'button', value: v || '', onclick: f }, l); return b }, say = t => { tell(); info.textContent = t }
  /** Troca o obstaculo escolhido por outro; um fecho nunca pode entrar no percurso. */
  const swap = (o, quiet) => { if (!o || o.includes(null)) return; if (Ob.isSeal(o) && !Ob.fits(S.route.a, o[0])) return say(tr(no)); if (!quiet) keepObs(); const i = draft.obs.indexOf(sel); draft.obs[i] = sel = o; map.fix(); tell() }
  let drag = false; const by = giro(), size = slide('Size', metres, () => sel ? [...Ob.range(sel), Ob.sizeOf(sel)] : [1, 2, 1, 1], v => { if (!drag) { keepObs(); drag = true } swap(Ob.wide(sel, v, S.route.a), true) }, () => { drag = false })
  const pal = palette(['chicane', ...Ob.KINDS.keys()], () => draft.kind, k => { draft.kind = k; sel = null; map.fix(); tell() })
  const one = h('div.tl.two', act('⟲', () => swap(spun(sel, 1, S.route.a))), act('⟳', () => swap(spun(sel, -1, S.route.a))), by, size, act(tr('Remove'), () => { keepObs(); draft.obs.splice(draft.obs.indexOf(sel), 1); sel = null; map.fix(); tell() }), act('OK', () => { sel = null; map.fix(); tell() }))
  const autoB = act(tr('Auto barriers'), () => { const L = S.route?.a; if (!L) return; const have = draft.obs.filter(Ob.isSeal).length, all = Ob.sealAll(L, draft.obs), add = all.slice(0, Ob.SEALS - have); if (!add.length) return say(tr(all.length ? 'The limit is %s closed roads.' : 'Every side road is already closed.', Ob.SEALS)); keepObs(); draft.obs.push(...add); draft.tool = 'edit'; map.fix(); say(`${tr(add.length === 1 ? '1 side road closed. It is marked on the map.' : '%s side roads closed. They are marked on the map.', add.length)}${all.length > add.length ? ' ' + tr('The limit is %s closed roads.', Ob.SEALS) : ''}`) })
  const wipeB = act(tr('Remove all'), () => { keepObs(); draft.obs = []; sel = null; map.fix(); tell() }), many = h('div.tl.two', autoB, wipeB)
  const again = bad => { if (draft.pts.length > 1) A.route(draft.pts, routed); else { S.route = null; draft.len = 0; draft.obs = []; draft.hist = []; draft.tool = 'pts'; map?.fix() } tell(bad) }
  const e = h('div', { id: 'map' }, cv, h('div.hd', h('b', ro ? ro.n : draft.of ? draft.name : tr('New stage')), info, tip(ro ? '%s chooses the spot in the middle, %s and %s zoom, %s drives it.' : '%s chooses the spot in the middle, %s and %s zoom, %s and %s change the tool, %s undoes, %s saves.', ...(ro ? [0, 6, 7, 9] : [0, 6, 7, 4, 5, 3, 9]))), h('i.aim'), h('div.bt', !ro && undo, btn('', '+', () => map.zoom(1.7)), btn('', '−', () => map.zoom(1 / 1.7)), ro && btn('', tr('Edit'), () => modify(ro)), ro ? btn('', tr('Drive'), () => { closeMap(); draft = null; run(ro, false) }) : save, btn('', tr('Close'), leave)), h('div.bars', !ro && one, !ro && pal, !ro && many, tools)); root.append(e)
  const tap = (x, z) => {
    if (draft.tool === 'pts') { if (draft.pts.length >= 12) return tell(tr('That is the limit of points. Save the stage or undo.')); draft.pts.push([x, z]); draft.moved = true; return again() }
    const L = S.route?.a; if (!L) return; const near = 14 * S.u / map.s, p = Ob.along(L, x, z), hit = seals => { let b = null, bd = Math.max(8, near); for (const o of draft.obs) { if (!seals && Ob.isSeal(o)) continue; const [a, c] = Ob.middle(o), d = Math.hypot(a - x, c - z); if (d < bd) { bd = d; b = o } } return b }
    if (draft.tool === 'edit') { const o = hit(true); if (o) { sel = o === sel ? null : o; map.fix(); return tell() } return sel ? move(L, p, x, z) : tell() }
    if (p.d > Math.max(10, 2 * near)) return tell(verb('Tap on the route.', 'Click on the route.')); if (draft.tool === 'look') return look(L, p)
    const o = hit(false); if (o) { sel = o === sel ? null : o; map.fix(); return tell() } sel = null
    if (few() >= Ob.MAX) return tell(tr('The limit is %s obstacles.', Ob.MAX)); const n = Ob.make(draft.kind, L, p); if (!n) return tell(tr('There is no road there.')); const why = bad(L, p, n); if (why) return tell(why); keepObs(); draft.obs.push(n); map.fix(); tell()
  }
  const bad = (L, p, n) => p.s < Ob.EDGE || p.s > p.len - Ob.EDGE ? tr('Leave %s m free after the start and before the finish.', Ob.EDGE) : Ob.blocks(n) && draft.obs.some(o => o !== sel && Ob.blocks(o) && Math.abs(Ob.along(L, ...Ob.middle(o)).s - p.s) < Ob.GAP * (1 + (o.length > 1) + (n.length > 1))) ? tr('Too close to another obstacle.') : ''
  const move = (L, p, x, z) => {
    if (sel.length > 1) { if (p.d > Math.max(10, 28 * S.u / map.s)) return say(verb('Tap on the route.', 'Click on the route.')); const n = Ob.make('chicane', L, p, Ob.sizeOf(sel)), why = n && bad(L, p, n); return why ? say(why) : swap(n) }
    const g = Ob.road(x, z); if (!g) return say(tr('There is no road there.')); if (Ob.isSeal(sel)) return swap([Ob.seal(g)]); if (Math.hypot(g.x - x, g.z - z) > g.w + 12) return say(tr('That is too far from the road. Use the real view for places away from it.')); const q = Ob.modern(sel[0]); swap(q && [Ob.moved(q, x, z, g)])
  }
  map = new IslandMap(cv, A.cmd, tap, () => draft ? draft.pts : []); map.obs = () => draft ? draft.obs : []; map.pick = () => sel && Ob.middle(sel); map.el = e; map.editing = { again, tell, quit: leave, undo: () => undo.click(), save: () => (ro ? e.querySelector('.bt').children[3] : save).click(), tool(d) { const T = [...tools.children], i = T.findIndex(q => q.value === draft.tool), n = T[(i + d + T.length) % T.length]; if (T.length && !n.disabled) n.click() } }; if (draft.at) [map.x, map.z, map.s] = draft.at; map.fix(); again()
}
function routed(d, line) { // resposta do motor ao pedido de percurso
  const m = map?.editing; if (!m || !draft) return; const undo = why => { draft.pts.pop(); draft.len = 0; m.again(tr(why)) }
  if (!draft.ro) { if (!d.ok) return undo('There is no way to get there by road. Try another point.'); if (d.len > 60000) return undo('That is too long. The limit is 60 km.') } else if (!d.ok) return m.tell(tr('There is no way to get there by road. Try another point.'))
  S.route = routePath(line); draft.len = d.len; draft.up = d.up; if (!draft.ro && (!draft.of || draft.moved)) { draft.pts = d.pts.map(p => p.map(Math.round)); const n = draft.obs.length; draft.obs = Ob.keep(draft.obs, line); if (draft.obs.length !== n) draft.hist = [] } if ((draft.ro || draft.of && !draft.moved) && !draft.at) map.frame(line)
  m.tell(d.len < 500 ? tr('That is too short. The minimum is 500 m.') : ''); map.fix()
}
let light = 'midday'
/** Vai ao sitio e mostra-o de cima, no proprio jogo: e uma etapa que comeca ali, parada e em modo foto. Passa pelas duas pontas porque o motor recusa etapas muito curtas. */
function look(L, p) {
  const from = Ob.at(L, Math.max(0, p.s - 15)).slice(0, 2), ends = [[...L.slice(-2)], [...L.slice(0, 2)]]; draft.at = [map.x, map.z, map.s]; draft.line = L; if (!draft.ro) Ob.openHand(p.a, [p.x, p.z, Ob.ground(p.x, p.z, p.a)?.y ?? 0], ends); S.obs = draft.obs; S.look = true; light = S.set.tod; if (light !== 'midday') A.cmd('set', 'tod', 'midday') // de noite nao se via nada
  A.cmd('course', { id: 'c-0000000000', n: tr('Real view'), p: [from, ...(p.s < p.len / 2 ? ends : ends.reverse())] }, false); setTimeout(() => { if (S.look && S.mode === 'menu') { lookDone(); toast(tr('Something went wrong. Try again.')) } }, 8000)
}
export function lookDone() { S.look = false; Ob.shutHand(); if (light !== 'midday') A.set('tod', light); if (draft) { if (map) closeMap(); editor() } }
// obstaculos a mao, na vista real: um toque no chao poe, um toque num deles pega nele e outro larga-o; Q e E rodam, R e F mudam o tamanho
const redo = () => { Ob.start(S.obs = draft.obs); panel?.sync() }
let panel = null
export const undo = () => { backObs(); Ob.hand.sel = Ob.hand.last = null; redo() }
/** O que os botoes mudam: o escolhido ou, com os dedos, o ultimo que se pos. */
const target = () => Ob.hand.sel || (S.touch && !S.pad ? Ob.hand.last : null)
function swapIn(o, n, quiet) { const H = Ob.hand; if (!n || n.includes(null)) return; if (Ob.isSeal(n) && !Ob.fits(draft.line, n[0])) return toast(tr('That would block the route.')); if (!quiet) keepObs(); draft.obs[draft.obs.indexOf(o)] = n; if (H.sel === o) H.sel = n; if (H.last === o) H.last = n; redo() }
export function turn(k) { const o = target(); if (o) { swapIn(o, spun(o, k, draft.line)); if (o === Ob.hand.sel) return } Ob.hand.a += k * rad() }
let grown = false
export function grow(k, to) { // k: um passo para mais ou para menos; to: a medida certa, da regua
  const H = Ob.hand, o = target(); if (o) { const n = Ob.wide(o, to ?? Ob.sizeOf(o) + k * .25, draft.line); swapIn(o, n, grown); if (to !== undefined) grown = true; if (H.sel) return } const K = Ob.KINDS[H.kind]; H.w[H.kind] = Math.max(K.lo, Math.min(K.hi, to ?? H.w[H.kind] + k * .25)); panel?.sync()
}
export function kind(k) { if (!Ob.KINDS[k]) return; Object.assign(Ob.hand, { kind: k, sel: null, last: null }); panel?.sync() }
export function remove() { const o = target(); if (!o) return; keepObs(); draft.obs.splice(draft.obs.indexOf(o), 1); Ob.hand.sel = Ob.hand.last = null; redo() }
/** Larga o que estiver escolhido, sem o mudar. Diz se havia algum. */
export function drop() { const had = !!Ob.hand.sel; Ob.hand.sel = Ob.hand.last = null; panel?.sync(); return had && S.look }
export function put(x, y, mouse) {
  const H = Ob.hand; Ob.point(x, y); const { over, ghost, ok, sel } = H; H.last = null; if (over) { H.sel = over.o; H.ghost = null; H.over = null; return panel?.sync() }
  if (sel && (Ob.isSeal(sel) || sel.length > 1)) return void drop(); if (!ghost || !ok) return toast(tr(H.hid ? 'There is a tree or a building there. Choose open ground.' : 'Obstacles go on the road or near it, away from the start and the finish.'))
  if (sel) { swapIn(sel, Ob.free()); if (mouse) H.sel = null; panel?.sync() } else if (few() >= Ob.MAX) return toast(tr('The limit is %s obstacles.', Ob.MAX)); else { const o = Ob.free(); keepObs(); draft.obs.push(o); if (!mouse) H.last = o; redo() }
  if (mouse) Ob.point(x, y); else H.ghost = H.over = null
}
/** Barra de baixo da vista real. */
function handPanel() {
  const H = Ob.hand, b = (l, f, t) => btn('', l, f, tr(t)), n = h('span.n'), rm = btn('', tr('Remove'), remove, 'X'), ok = btn('', 'OK', drop), size = slide('Size', metres, () => { const o = target(); if (o) return [...Ob.range(o), Ob.sizeOf(o)]; const K = Ob.KINDS[H.kind]; return [K.lo, K.hi, .1, H.w[H.kind]] }, v => grow(0, v), () => { grown = false }), pal = palette([...Ob.KINDS.keys()], () => H.sel ? H.sel.length > 1 || Ob.isSeal(H.sel) ? -1 : H.sel[0][5] || 0 : H.kind, kind)
  const e = h('div.hands', h('div.tl', b('⟲', () => turn(1), 'Turn left (Q)'), b('⟳', () => turn(-1), 'Turn right (E)'), giro(), size, b(tr('Undo'), undo, 'Undo'), rm, ok, n), pal)
  e.sync = () => { size.sync(); pal.sync(); rm.hidden = !target(); ok.hidden = !H.sel; n.textContent = `${few()} / ${Ob.MAX}` }; e.sync(); return e
}
function name() {
  open('name', 440, b => { const i = h('input.field', { maxLength: 28, value: draft.name, placeholder: tr('For example, Camacha to Machico'), required: true }), e = h('p.err'), g = h('button.go', tr('Save'))
    b.append(h('form.acct', { async onsubmit(x) { x.preventDefault(); draft.name = i.value; if (!i.value.trim()) return; g.disabled = true; try { const of = draft.of?.id, r = await makeStage(i.value, draft.pts, draft.len, draft.obs, draft.of?.mine ? draft.of.id : undefined); close('name'); closeMap(); draft = null; S.route = null; await loadOwn(true).catch(() => {}); own(); toast(r.old ? tr('This stage already existed, with the name "%s".', r.n) : tr('Stage saved')); if (r.ficou) erase(of, r.ficou, 'Delete the previous version?') } catch (y) { g.disabled = false; e.textContent = tr(y.message === 'tentativas' ? 'You have made many stages today. Go on tomorrow.' : y.message === 'pedido' ? 'The server did not accept this stage.' : WHY.rede) } } }, title('Name of the stage'), i, draft.of && para(draft.of.mine ? 'It replaces your previous version and the times start again. If other players already have times on that one, both stay.' : 'It is saved as a stage of yours. The original does not change.'), e, g), h('div.lnks', btn('.lnk', tr('Go back'), pop))); i.focus() })
}

const LIGHT = [['cycle', 'Day and night'], ['morning', 'Morning'], ['midday', 'Midday'], ['evening', 'Evening'], ['night', 'Night']]
// ---------- conta ----------
const WHY = { rede: 'Could not reach the server. Check your Internet connection.', credenciais: 'The details are not right.', ocupado: 'That name already belongs to a player. Choose another.', tentativas: 'Too many attempts. Wait 15 minutes and try again.', sessao: 'Your session ended. Sign in again.', iguais: 'The two passwords are different.' }
const taken = () => tr('That name belongs to another player. Choose another, or sign in if it is yours.')
const why = e => tr(WHY[e.message] || 'Something went wrong. Try again.')
function account(view) {
  close('conta'); const F = {}, form = (t, send, make, links, go) => open('conta', 460, b => {
    const e = h('p.err', { role: 'alert' }), s = h('button.go', tr(send))
    b.append(h('form.acct', { async onsubmit(x) { x.preventDefault(); e.textContent = ''; s.disabled = true; s.textContent = tr('One moment…'); try { if (F.again && F.again.value !== F.pass.value) throw new Error('iguais'); await go() } catch (y) { e.textContent = why(y); s.disabled = false; s.textContent = tr(send) } } }, title(t), make, e, s), h('div.lnks', links.map(([l, v]) => btn('.lnk', tr(l), () => account(v))), btn('.lnk', tr('Close'), () => close('conta'))))
  })
  const field = (k, l, p) => { F[k] = h('input.field', { id: 'c-' + k, required: true, spellcheck: false, autocapitalize: 'none', ...p }); return [h('label', { htmlFor: 'c-' + k }, tr(l)), F[k]] }
  const user = () => field('user', 'User name', { autocomplete: 'username', maxLength: 16, pattern: '[A-Za-z0-9._\\-]{3,16}', title: tr('3 to 16 letters without accents, digits, dots or dashes.') })
  const now = (k, l) => field(k, l, { type: 'password', autocomplete: 'current-password' }), fresh = l => [field('pass', l, { type: 'password', autocomplete: 'new-password', minLength: 8 }), field('again', 'Repeat the password', { type: 'password', autocomplete: 'new-password' })]
  /** Mostra o codigo de recuperacao; so se sai pelo botao. */
  const code = (c, next) => { const o = stack.find(o => o.kind === 'conta'); o.back = () => {}; o.s.querySelector('.sheet>div:last-child').replaceChildren(title('Keep this code'), para('It is the only way to get the account back if you forget the password. It is shown only once.'), h('p.code', c), row(btn('.go.alt', tr('Copy'), async () => { try { await navigator.clipboard.writeText(c); toast(tr('Code copied')) } catch {} }), btn('.go', tr('I have kept it'), next))) }
  const done = () => { close('conta'); accLine(); if (entered()) join(C.user); if (stack.some(o => o.kind === 'profile')) { close('profile'); myProfile() } who() }
  if (view === 'conta') open('conta', 460, b => { const e = h('p.err'); b.append(h('h2', tr('Account: %s', C.user)), para('Your times, history, settings and progress go with you to any computer where you sign in.'), h('div.col', btn('.go.alt', tr('Change password'), () => account('mudar')), btn('.go.alt', tr('Sign out'), async ev => { const s = ev.currentTarget; s.disabled = true; try { await logout() } catch (x) { s.disabled = false; e.textContent = why(x) } }), btn('.go', tr('Close'), () => close('conta'))), e) })
  else if (view === 'criar') form('Create account', 'Create account', [para('The times you already have in this browser stay in the account.'), user(), fresh('Password (8 characters or more)')], [['I already have an account', 'entrar']], async () => code(await register(F.user.value, F.pass.value, N.name || F.user.value), done))
  else if (view === 'recuperar') form('Forgot the password', 'Change password', [para('Use the recovery code you were given when you created the account.'), user(), field('code', 'Recovery code', { autocomplete: 'off', maxLength: 24 }), fresh('New password (8 characters or more)')], [['Go back', 'entrar']], async () => code(await login(F.user.value, F.pass.value, false, F.code.value), finishLogin))
  else if (view === 'mudar') form('Change password', 'Change password', [para('The other computers have to sign in again.'), now('old', 'Current password'), fresh('New password (8 characters or more)')], [['Go back', 'conta']], async () => code(await change(F.old.value, F.pass.value), done))
  else { const j = h('input', { type: 'checkbox' }); form('Sign in', 'Sign in', [user(), now('pass', 'Password'), !C.user && h('label.chk', j, tr('Bring the times made in this browser into the account'))], [['Create account', 'criar'], ['Forgot the password', 'recuperar']].slice(C.user ? 1 : 0), async () => { await login(F.user.value, F.pass.value, j.checked); finishLogin() }) }
}
const accText = () => C.user ? tr('Account: %s', C.user) : tr('Already have an account?'), accBtn = cl => btn(cl, tr(C.user && !C.lost ? 'Manage account' : 'Sign in'), () => account(C.user && !C.lost ? 'conta' : 'entrar'))
const accLine = () => { if (!nameBox) return; const u = C.user; nameBox.querySelector('.acc').replaceChildren(u ? '' : accText(), accBtn('.lnk')); nameBox.classList.toggle('in_', !!u); nameBox.querySelector('.asme b').textContent = u; if (u) nameBox.querySelector('#nome').value = u }
on('session', () => { toast(tr(WHY.sessao)); accLine() })

/** desenho pequeno do carro, a partir do id */
function carPic(id) { const i = (S.init.cars || []).indexOf(id); return i < 0 ? '' : h('i.car', { title: tr('Car %s', i + 1), style: `background-image:url(/app/${man.cars});background-position:${i / 9 * 100}% 0;aspect-ratio:${man.carsW / 10}/${man.carsH}` }) }
function past() {
  open('past', 760, b => {
    const d = h('div', '…'), g = btn('.go', tr('Close'), pop); g.style.marginTop = '1.2rem'; b.append(title('History'), d, g)
    history().then(r => {
      S.ownNames = r.names
      if (!r.last.length) return d.replaceChildren(para('No finished stage yet. Each one you finish appears here with the car you used.'))
      const by = new Map(); for (const q of r.cars) (by.get(q.car) || by.set(q.car, []).get(q.car)).push(q); const runs = L => L.reduce((a, q) => a + q.n, 0), L = [...by].sort((a, c) => runs(c[1]) - runs(a[1]))
      const day = t => new Date(t).toLocaleString(lang(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
      d.replaceChildren(head('Cars used'), ...L.map(([c, Q]) => h('div.used', carPic(c), h('div', wrap(Q.map(q => h('tr', h('td.x', stageName(q.key)), h('td.x', q.n === 1 ? tr('once') : tr('%s times', q.n)), h('td', time(q.t)))))))), head('Last stages'), wrap(r.last.map(q => h('tr', h('td.x', day(q.at)), h('td.x', stageName(q.key) + (q.rally ? `, ${tr('Rally')}` : '')), h('td.x.cp', carPic(q.car)), h('td', time(q.t))))))
    }, () => d.replaceChildren(para('Times need an Internet connection.')))
  })
}
const rename = () => open('rename', 420, b => { const i = h('input.field', { value: N.name, maxLength: 16, autocomplete: 'nickname' }), er = h('p.err', { role: 'alert' }), f = h('form', { async onsubmit(e) { e.preventDefault(); er.textContent = ''; if (i.value.trim()) { if (!await nameFree(i.value)) { er.textContent = taken(); return i.select() } join(i.value); pop(); close('profile'); myProfile(); who() } } }, title('Your name'), i, er, h('button.go', { style: 'margin-top:1rem' }, tr('Save'))); b.append(f); i.focus() })
const stageName = k => { if (k === 'rally') return tr('Full rally'); const inv = k.endsWith('-inv') ? ', ' + tr('Reversed').toLowerCase() : ''; if (k.startsWith('c-')) return (S.ownNames?.[k.slice(0, 12)] || ownL.find(s => s.id === k.slice(0, 12))?.n || tr('A player\'s stage')) + inv; const [id, len] = k.split('-'); return S.init.info?.[id] ? S.init.info[id].name + (len === 'short' ? ', 3 km' : '') + inv : '' }
const keyNow = () => { const s = S.state.sel; return s + (S.set.len === 'short' && s !== 'funchal' ? '-short' : '-full') + (S.set.rev === '1' ? '-inv' : '') }
function online(key = keyNow()) {
  const base = key.replace(/-inv$/, ''), way = (l, k) => btn('.sm' + (k === key ? '.on' : ''), tr(l), () => { if (k !== key) online(k) })
  open('board', 560, b => { b.append(title('Online times'), h('p', stageName(key)), key === 'rally' ? '' : row(way('Normal way', base), way('Reversed', base + '-inv'))); const d = h('div', { style: 'margin-top:.8rem' }, '…'), g = btn('.go', tr('Close'), pop); g.style.marginTop = '1.2rem'; b.append(d, g)
    times(key).then(r => d.replaceChildren(r.top.length ? board(r.top) : para('Nobody has a time here yet. Yours can be the first.'), r.mine && r.mine.rank > 50 ? h('p', { style: 'margin-top:.8rem' }, tr('Your best online time is still %s, in place %s.', time(r.mine.t), r.mine.rank)) : ''), () => d.replaceChildren(para('Times need an Internet connection.'))) })
}
export let recs = {}; let recAt = 0; export function loadRecs(force) { if (!force && Date.now() - recAt < 20000) return; recAt = Date.now(); records().then(r => { recs = r.best || {}; paintRec(); emit('recs') }, () => {}) }
function paintRec() { const e = $('.rec'); if (!e) return; const r = recs[S.set.mode === 'rally' ? 'rally' : keyNow()]; e.innerHTML = r ? `${tr('Record')}: <b>${time(r[1])}</b> ${esc(r[0])}` : `<b>${tr('Online times')}</b>` }

export function result() {
  const d = S.result, r = d.rally; open('result', 860, b => {
    b.append(h('h2', d.title), h('p', d.sub), row(btn('.go', d.next, () => { close(); A.cmd('next') }), !r && btn('.go.alt', tr('Drive it again'), () => { close(); A.cmd('again') }), btn('.go.alt', tr(r && !d.done ? 'Leave, keep rally' : 'Main menu'), () => { close(); A.cmd('menu') })))
    if (!d.course) { const w = btn('.sm', tr('Watch the replay'), () => { close(); A.cmd('replay', true) }); w.style.margin = '.8rem 0 0'; b.append(w) } const onl = h('div', head(r ? 'Rally' : 'Online times'), r && d.real && h('div.big', h('div', tr('Your total'), h('b', time(d.total)))), h('div', { id: 'onl' })), best = h('div', h('h3', d.head2), table(d.rows2, d.abs2))
    if (d.real) b.append(r ? onl : h('div.two', onl, best)); else b.append(h('div.two', h('div', head('Stage'), table(d.rows, false)), best))
  }, () => { close(); A.cmd('menu') }); paintOnline()
}
export function paintOnline() {
  const e = $('#onl'), o = S.online; if (!e) return; if (!o) return e.replaceChildren(''); if (o === 'wait') return e.replaceChildren(para('Sending your time…')); if (o === 'fail') return e.replaceChildren(para('Could not reach the server. Your time stayed on this device.'))
  const q = o.rally; if (q?.mine) { recAt = 0; const p = n => lang() === 'pt' ? n + '.º' : '#' + n; return e.replaceChildren(h('p', q.better ? tr('You are %s online.', p(q.mine.rank)) : tr('Your best online time is still %s, in place %s.', time(q.mine.t), p(q.mine.rank))), board(q.top, 10), btn('.sm', tr('See all'), () => online('rally'))) }
  recAt = 0; const pos = n => lang() === 'pt' ? n + '.º' : '#' + n; e.replaceChildren(h('p', o.better ? tr('You are %s online.', pos(o.mine.rank)) : tr('Your best online time is still %s, in place %s.', time(o.mine.t), pos(o.mine.rank))), q && !q.ok ? para('A stage of this rally did not reach the server, so the total will not enter the online table.') : '', q ? h('h3', stageName(o.key)) : '', board(o.top, 10), btn('.sm', tr('See all'), () => online(o.key)))
}
function table(rows, abs) { const t0 = rows[0]?.t; return wrap(rows.map((q, i) => h('tr' + (q.me ? '.me' : ''), !abs && h('td', i + 1), h('td.x', q.n), h('td', q.t == null ? '·' : abs || !i ? time(q.t) : '+' + (q.t - t0).toFixed(1))))) }

export function goals() {
  const d = S.goals, V = d.views; if (!V) return; const drive = d.drive === 1, L = lang(), done = go => { close('goals'); if (S.mode === 'pause') { if (go) A.resume() } else if (S.mode === 'run') A.cmd('hold', false) }
  open('goals', 800, b => {
    b.append(title('Goals'), h('div.big', [['Explored', (d.exp * 100).toLocaleString(L, { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + ' %'], ['Viewpoints', V.filter(q => q[3]).length + ' / ' + V.length], ['Deliveries', d.jobs], ['Earned', d.money + ' €']].map(([k, v]) => h('div', tr(k), h('b', v)))))
    b.append(drive ? row(btn('.go', tr(d.job ? 'Drop the delivery' : 'New delivery'), () => { A.cmd('job', 0); done(true) }), btn('.go.alt', tr('Nearest viewpoint'), () => { const [x, z] = [S.hud[10], S.hud[11]]; let best = -1, bd = 1e9; V.forEach((q, i) => { const e = Math.hypot(q[1] - x, q[2] - z); if (!q[3] && e < bd) { bd = e; best = i } }); if (best >= 0) A.cmd('target', best); done(true) })) : para('Start a free drive to take deliveries and to be guided to a viewpoint.'))
    b.append(head('Roads to complete'), h('div.two', [...d.roads].sort((a, c) => c[2] - a[2]).map(([n, , f]) => h('div', h('div', { style: 'display:flex;justify-content:space-between;gap:1rem;font-size:1.4rem' }, h('span', n), h('b.c7', Math.floor(f * 100) + ' %')), h('div.bar', h('i' + (f > .97 ? '.d' : ''), { style: `width:${Math.min(100, f * 100)}%` }))))))
    b.append(head('Viewpoints')); if (drive) b.append(para('Tap a viewpoint to be guided there.')); b.append(h('div.views', V.map((q, i) => btn(q[3] ? '.on' : '', (q[3] ? '✓ ' : '') + q[0], () => { if (drive) { A.cmd('target', i); done(true) } }, q[0])))); const g = btn('.go.alt', tr('Close'), () => done()); g.style.marginTop = '1rem'; b.append(g)
  }, () => done())
}
function tune() {
  const v = [...(S.state.tune || [0, 0, 0, 0])], put = n => { S.state.tune = n; A.cmd('tune', ...n); tune() }, five = (a, z) => [[-2, a], [-1, '−'], [0, '0'], [1, '+'], [2, z]]
  open('tune', 640, b => { b.append(title('Tune'), para('Each car keeps its own setup. It counts on stages, in the rally and in free drive.'))
    for (const [i, n, o] of [[0, 'Tyres', [[0, 'Dry'], [1, 'Wet'], [2, 'Gravel']]], [1, 'Suspension', five('Soft', 'Hard')], [2, 'Brakes', five('Rear', 'Front')], [3, 'Gearbox', five('Short', 'Long')]]) { const r = row(h('span.fix', { style: 'width:11rem;font-weight:600' }, tr(n)), o.map(([k, s]) => btn('.sm' + (v[i] === k ? '.on' : ''), tr(s), () => put(v.map((q, j) => j === i ? k : q))))); r.style.cssText = 'gap:.4rem;margin-bottom:.6rem'; b.append(r) }
    b.append(row(btn('.go.alt', tr('Standard'), () => put([0, 0, 0, 0])), btn('.go', tr('Close'), pop))) })
}

// ---------- menu ----------
let keep = 0, shown = ''
export function refresh() {
  if (!menu || !S.state.set) return; const st = S.state, mode = S.set.mode || 'free', old = menu.querySelector('.in'); if (old && shown === mode) keep = old.scrollTop; else keep = 0; shown = mode
  menu.querySelector('.tabs').replaceChildren(...[['free', 'Free drive'], ['stage', 'Rally stage'], ['rally', 'Full rally']].map(([k, l]) => btn(k === mode ? '.on' : '', tr(l), () => { if (k !== mode) { S.set.mode = k; A.cmd('tab', k); refresh() } })))
  const box = h('div.in'), p = h('div.panel', box); menu.querySelector('.hold').replaceChildren(p); ({ free, stage, rally })[mode](box, p, st); box.scrollTop = keep; if (S.mode === 'menu') { const c = box.querySelector('canvas'); if (c) profile(c, now()) }
  menu.querySelectorAll('.cars button').forEach((b, i) => b.classList.toggle('on', i === +S.set.car)); who()
}
const now = () => S.init.stages.find(s => s.id === S.state.sel) || S.init.stages[0], lab = s => h('div.lab', tr(s))
const chips = (o, k) => h('div.chips', o.map(([v, l]) => btn(v === S.set[k] ? '.on' : '', tr(l), () => { A.set(k, v); refresh() })))
const sel3 = (k, o) => { const i = Math.max(0, o.findIndex(q => q[0] === String(S.set[k]))); return btn('.sel', tr(o[i][1]), () => pick(null, o.map(q => q[1]), i, j => { A.set(k, o[j][0]); refresh() })) }
function free(b, p, st) {
  const from = st.from, last = st.free, name = from === 'where you stopped' ? tr('Where you stopped: %s', last) : from || 'Funchal'
  b.append(lab('Start at (or tap the island)'), btn('.sel', name, () => { const L = S.init.spots.map((s, i) => [s.n, i]).sort((x, y) => x[0].localeCompare(y[0], 'pt')); if (last) L.unshift([tr('Where you stopped: %s', last), -1]); pick('Start at', L.map(q => q[0]), L.findIndex(q => q[0] === from), i => A.cmd('from', L[i][1])) }), lab('Light'), chips(LIGHT, 'tod'), lab('Weather'), chips([['real', 'Usual'], ['clear', 'Clear'], ['mist', 'Mist'], ['rain', 'Rain']], 'wx'))
  p.append(btn('.go', from && from.length < 20 && from !== 'where you stopped' ? tr('Drive from %s', from) : tr('Drive from here'), () => A.begin('free')))
}
function stage(b, p, st) {
  const { info, stages } = S.init, s = now(), short = S.set.len === 'short' && st.sel !== 'funchal', best = (st.best || []).find(q => q[0] === st.sel)?.[short ? 2 : 1]
  b.append(h('div.b6', tr('The nine real stages of Rally Vinho Madeira')), h('div.stages', stages.map(q => btn(q.id === st.sel ? '.on' : '', info[q.id].name, () => { st.sel = q.id; A.cmd('stage', q.id); refresh() }))))
  const r = row(sel3('len', [['full', 'Full stage'], ['short', 'Best 3 km']]), sel3('rev', [['0', 'Normal way'], ['1', 'Reversed']]), sel3('wx', [['real', 'Rally day'], ['clear', 'Clear'], ['mist', 'Mist'], ['rain', 'Rain']]), !N.on && sel3('dif', [['0', 'Slow rivals'], ['1', 'Club rivals'], ['2', 'Fast locals']])); r.style.gap = '.4rem'
  b.append(r, h('button.rec', { onclick: () => online(), type: 'button' }), h('button.rec.own_', { onclick: own, type: 'button' }, h('b', tr('Players\' stages'))), h('p', { style: 'margin:.8rem 0 .6rem;line-height:1.3;font-size:1.4rem' }, st.txt || ''), h('div.nums', [['Length', s.km.toFixed(2) + ' km'], ['Highest', Math.round(s.hi) + ' m'], ['Climb', Math.round(s.up) + ' m'], ['Your best', best == null ? tr('None') : time(best)]].map(([k, v]) => h('div', tr(k), h('b', v)))), h('canvas.prof')); paintRec(); loadRecs()
  p.append(btn('.go', tr('Drive this stage'), () => A.begin('go')))
}
function rally(b, p, st) {
  const r = st.rally; b.append(h('p', { style: 'line-height:1.35' }, r.text), h('div.sss', Array.from({ length: 15 }, (_, i) => h('i' + (r.on && i < r.at ? '.d' : '') + (i === r.at ? '.n' : ''), i + 1))), N.on && h('button.rec', { onclick: () => online('rally'), type: 'button' })); paintRec(); loadRecs()
  p.append(btn('.go', r.on ? tr('Go on with SS%s', r.at + 1) : tr('Start the rally'), () => A.begin('rally'))); if (r.on) p.append(btn('.quiet', tr('Give up this rally'), giveup))
}
export function who() { const e = menu?.querySelector('.who:not(.me_)'); if (!e) return; e.querySelector('.dot').className = 'dot' + (N.on ? ' on' : ''); e.querySelector('span').textContent = N.on ? `${N.peers.size + 1} online` : tr('Offline'); menu.querySelector('.me_').textContent = N.name || tr('Profile') }
export const step = d => { A.set('car', (+S.set.car + d + 10) % 10); refresh() }, tab = d => { const T = ['free', 'stage', 'rally'], k = T[(T.indexOf(S.set.mode || 'free') + d + 3) % 3]; S.set.mode = k; A.cmd('tab', k); refresh() }, start = () => A.begin({ stage: 'go', rally: 'rally' }[S.set.mode] || 'free')
export function tick() { const v = S.hud; if (tagEl) { tagEl.classList.toggle('off', !S.tag || stack.length > 0); if (S.tag) { if (tagEl.textContent !== S.tag) tagEl.textContent = S.tag; tagEl.style.transform = `translate(${v[1] * S.u}px,${v[2] * S.u}px) translate(-50%,calc(-100% - 2rem))` } } if (load && !load.classList.contains('off')) loadTick() }

// ---------- carregar ----------
let pathLen = 1, shownP = 0, t0 = performance.now(), nameBox = null
function buildLoad() {
  load = h('div', { id: 'load' }); load.innerHTML = `<svg viewBox="-18 -10 1020 500" preserveAspectRatio="xMidYMin meet"><path d="${man.outline}" style="fill:#3a0a1c;stroke:#fff7e92e;stroke-width:1.5"/><path class="go_" d="${man.outline}" style="stroke:#ff8b1e;stroke-width:3.4"/></svg><div class="txt"><h1></h1><div class="band"></div><p></p></div>`; root.append(load); const p = load.querySelector('.go_'); pathLen = p.getTotalLength()
  const k = S.mode === 'load' ? S.load : { t: 'Volta à Ilha', p: tr('A driving simulator of the whole island of Madeira.') }; load.querySelector('h1').textContent = k.t; load.querySelector('p').textContent = k.p; load.querySelector('p').style.maxWidth = S.mode === 'boot' ? 'calc(100% - 40rem)' : ''
}
function loadTick() { // o traco usa pixeis do ecra (non-scaling-stroke), por isso o comprimento leva a escala
  const p = load.querySelector('.go_'), m = p.getScreenCTM(), L = pathLen * (m ? m.a : 1); if (S.mode !== 'load') { shownP += (A.progress() - shownP) * .12; p.style.strokeDasharray = `${L * shownP} ${L * 2}` } else { const f = (performance.now() - t0) % 2600 / 2600; p.style.strokeDasharray = `${L * .22} ${L * .78}`; p.style.strokeDashoffset = -L * f }
}
/** Pede o nome enquanto a ilha carrega. */
export function askName(done) {
  const i = h('input.field', { id: 'nome', value: N.name, maxLength: 16, autocomplete: 'nickname', spellcheck: false }), g = h('button.go', tr('Play')), er = h('p.err', { role: 'alert' }); let sent = false, busy = false
  nameBox = h('form.name', { async onsubmit(e) { e.preventDefault(); if (sent || busy) return; if (!i.value.trim()) return i.focus(); er.textContent = ''; busy = true; const ok = await nameFree(i.value); busy = false; if (!nameBox) return; if (!ok) { er.textContent = taken(); return i.select() } sent = true; done(i.value); g.disabled = !S.ready; upd() } }, h('div.asme', tr('Playing as'), h('b')), h('label', { htmlFor: 'nome' }, tr('Your name')), i, er, g, h('small', tr('Other players see this name, and it appears next to your stage times.'))); nameBox.append(h('div.acc')); accLine(); root.append(nameBox); if (!S.touch) (N.name ? g : i).focus()
  const upd = () => { if (!nameBox) return; if (sent && !S.ready) g.textContent = tr('Loading %s', Math.round(A.progress() * 100) + ' %'); if (sent && S.ready) { nameBox.remove(); nameBox = null; clearInterval(iv); show() } }, iv = setInterval(upd, 200); on('ready', upd)
}
export const entered = () => !nameBox

export function fatal(t, s, reload) { root.append(h('div.scrim', { style: 'z-index:30' }, h('div.sheet', { style: 'width:52rem' }, h('div.band'), h('div', title(t), para(s), reload && btn('.go', tr('Reload'), () => location.reload()))))) }

// ---------- mapa ----------
export function openMap() { if (!S.free || (S.mode !== 'run' && S.mode !== 'pause')) return; close(); A.cmd('hold', true); S.mode = 'map'; show(); const cv = h('canvas'), e = h('div', { id: 'map' }, cv, h('div.hd', h('b', tr('Madeira and Porto Santo')), h('span.ptr', tr(S.touch ? 'Tap a road to drive there. Two fingers zoom.' : 'Click a road to drive there. The wheel zooms.')), tip('%s chooses the spot in the middle, %s and %s zoom.', 0, 6, 7)), h('i.aim'), h('div.bt', btn('', '+', () => map.zoom(1.7)), btn('', '−', () => map.zoom(1 / 1.7)), btn('', tr('Close'), closeMap))); root.append(e); map = new IslandMap(cv, A.cmd, (x, z) => { closeMap(false); A.driveTo(x, z) }); map.el = e; A.cmd('goals') }
export function closeMap(resume = true) { if (!map) return; map.close(); map.el.remove(); map = null; if (S.mode === 'map') { S.mode = 'run'; if (resume) A.cmd('hold', false); show() } }

// ---------- quem esta visivel ----------
export function show() {
  const m = S.mode, wait = !entered(), run = ['run', 'pause', 'map', 'result'].includes(m), vis = (e, v) => e && e.classList.toggle('off', !v); vis(menu, m === 'menu' && !wait); vis(load, m === 'boot' || m === 'load' || wait)
  document.getElementById('hud').style.visibility = run ? '' : 'hidden'; document.getElementById('names').style.visibility = run || m === 'photo' ? '' : 'hidden'; $('#extra')?.remove()
  if (m === 'photo' || m === 'replay') root.append(h('div' + (S.look && Ob.hand.on ? '.hand' : ''), { id: 'extra' }, m === 'photo' && tip(S.look && Ob.hand.on ? '%s places an obstacle or picks one up, %s and %s turn it, %s removes it, %s undoes, %s and %s zoom. The sticks move the view and the D-pad goes through the menu.' : 'The sticks turn the view, %s and %s zoom.', ...(S.look && Ob.hand.on ? [0, 4, 5, 2, 3, 6, 7] : [6, 7])), S.look && Ob.hand.on && h('i.aim'), m === 'photo' && h('span', tr(S.look && Ob.hand.on ? S.touch ? 'Tap the ground to place it, and turn it or change its size below. Tap an obstacle to move or remove it. Drag to move the view.' : 'Click to place it. Click an obstacle to pick it up. Q and E turn, R and F change the size, X removes. WASD or dragging moves the view.' : S.touch ? 'Drag to turn, two fingers to zoom' : 'Drag to turn, wheel to zoom')), S.look && Ob.hand.on && (panel = handPanel()), m === 'photo' && !S.look && btn('.go', tr('Save photo'), () => A.snap(false)), btn('.go.alt', tr(S.look ? 'Back to the map' : 'Close'), leave))); controls(); if (m === 'menu' && !wait) refresh()
}
export const leave = () => S.look ? A.cmd('menu') : A.cmd(S.mode, S.mode === 'photo' ? 0 : false)
export function controls() { const run = S.mode === 'run', any = ['run', 'pause', 'map', 'result'].includes(S.mode); document.getElementById('pad').style.display = run && S.touch && !S.pad ? 'block' : 'none'; $('#keys')?.classList.toggle('off', !run); $('#mini')?.classList.toggle('off', !(any && (S.free || S.course))); $('#mini')?.classList.toggle('low', !!S.course); root.querySelectorAll('#keys .fr').forEach(e => e.classList.toggle('off', !S.free)); if (pad.c) pad.arrange(); if (!run) pad.off() }

export function build() { // refaz tudo para o tamanho e a lingua atuais; as folhas fecham
  const ed_ = !!map?.editing; if (map) closeMap(); const nb = nameBox, act = document.activeElement, keepS = stack.filter(o => o.kind === 'conta'); stack.length = 0; stack.push(...keepS); root.replaceChildren(); if (nb) root.append(nb)
  turnEl = h('div', { id: 'turn', onpointerdown(e) { this.setPointerCapture(e.pointerId) }, onpointermove(e) { if (e.buttons) A.cmd('turn', e.movementX / S.u) } }); tagEl = h('div.off', { id: 'tag' })
  const cars = h('div.cars', Array.from({ length: 10 }, (_, i) => { const b = btn('', '', () => { A.set('car', i); refresh() }); b.setAttribute('aria-label', 'Carro ' + (i + 1)); const e = h('i'); e.style.backgroundImage = `url(/app/${man.cars})`; b.append(e); return b }))
  menu = h('div', { id: 'menu' }, h('div.side', h('div.brand.c8', 'Volta à Ilha', h('div.band')), h('div.tabs'), h('div.hold', { style: 'display:flex;flex-direction:column;min-height:0;flex:1' })), h('div.right', h('div', h('div.tools', h('button.who.me_', { onclick: myProfile, type: 'button', title: tr('Profile') }), h('button.who', { onclick: players, type: 'button', title: tr('Players') }, h('i.dot'), h('span')), document.fullscreenEnabled && icon(D.full, 'Full screen', A.fullscreen), icon(D.set, 'Settings', settings), icon(D.flag, 'Goals', () => A.cmd('goals')), icon(D.hist, 'History', past), icon(D.info, 'About', about)), h('div.nav', btn('', '+', () => A.cmd('zoom', .6), tr('Zoom in')), btn('', '−', () => A.cmd('zoom', 1.7), tr('Zoom out')), icon(D.map, 'Whole island', () => A.cmd('whole')))),
    h('div', h('div.ghead', h('div', h('span.c8', tr('Choose a car')), btn('', tr('Tune'), tune)), turnEl), cars, h('div.osm', tr('Map © OpenStreetMap contributors')))), tagEl)
  const keys = h('div', { id: 'keys' }, icon(D.flag, 'Goals', () => { A.cmd('hold', true); A.cmd('goals') }), icon(D.back, 'Back on the road', () => A.cmd('recover')), icon(D.cam, 'Change the camera', () => A.cmd('cam')), icon(D.map, 'Island map', openMap), icon(D.pause, 'Pause', () => A.cmd('pause', true))); keys.children[0].classList.add('fr'); keys.children[3].classList.add('fr')
  root.append(menu, h('canvas', { id: 'mini', onclick: openMap, title: tr('Island map') }), keys); buildLoad(); root.append(h('div', { id: 'turnit' }, tr('Turn your phone sideways'))); root.append(...keepS.map(o => o.s)); if (act?.matches?.('input') && root.contains(act)) act.focus(); sizes(cars); refresh(); show(); if (ed_ && draft) editor()
}
function sizes(cars) {
  const w = innerWidth, H = innerHeight, u = S.u, i = A.insets(), px = k => k * u, sw = i.l + Math.min(px(420), Math.max(px(300), (w - i.l - i.r) * .45)); menu.querySelector('.side').style.width = sw + 'px'; menu.querySelector('.right').style.left = sw + 'px'
  const off = menu.classList.contains('off'); menu.classList.remove('off'); bars = [sw / u, 50, (w - Math.max(px(12), i.r)) / u, (H - i.b) / u - 160]; const t = turnEl.getBoundingClientRect(), c = cars.children[0].getBoundingClientRect(), iw = c.height * man.carsW / 10 / man.carsH; [...cars.children].forEach((b, k) => { const w = Math.min(iw, c.width), e = b.firstElementChild; e.style.width = w + 'px'; e.style.backgroundPosition = `${(w - iw) / 2 - k * iw}px 0` }); menu.classList.toggle('off', off)
  A.cmd('size', w / u, H / u, bars, [t.left / u, t.top / u, t.width / u, t.height / u], u * .6 * Math.max(1, 1))
}
export function setup(actions, manifest) { A = actions; man = manifest; build() }
export function loading() { close(); if (map) closeMap(false); load.querySelector('h1').textContent = S.load.t; load.querySelector('p').textContent = S.load.p; load.querySelector('p').style.maxWidth = ''; t0 = performance.now(); show() }
on('net', () => { who(); if (ui.top === 'players') players() })
