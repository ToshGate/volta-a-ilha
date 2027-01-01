// Servidor do Volta a Ilha: salas de jogadores e tabela de tempos. Os ficheiros do jogo saem diretamente da Cloudflare, sem passar por aqui.
import { DurableObject } from 'cloudflare:workers'
import STAGES from './etapas.json'
const MAX = 32, NEAR = 2000, GHOST = 80000, SAVE = 1e6, DAY = 864e5
for (const k of Object.keys(STAGES)) STAGES[k + '-inv'] = STAGES[k] // cada etapa tambem ao contrario
/** Etapas feitas por jogadores: c-<resumo>-c, com -inv no sentido contrario. */
const OWN = /^c-[0-9a-f]{10}-c(-inv)?$/, isKey = k => typeof k === 'string' && (Object.hasOwn(STAGES, k) || OWN.test(k)), ownId = k => k.slice(0, 12)
const TOKEN = /^s?[0-9a-f]{32}$/
/** Ordem dos 15 trocos do rali, como em RALLY no jogo. */
const RALLY = ['funchal', 'santo', 'palheiro', 'santo', 'palheiro', 'santana', 'ribeirofrio', 'santana', 'lagoa', 'pontadosol', 'pargo', 'lameiros', 'pontadosol', 'pargo', 'lameiros']
const json = (o, status = 200) => Response.json(o, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } })
const cleanName = s => String(s ?? '').normalize('NFC').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Anónimo'
const cleanStage = s => String(s ?? '').normalize('NFC').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 28)
/** Forma de comparar nomes: maiusculas, acentos, espacos e pontuacao nao os tornam diferentes. */
const fold = s => { const l = String(s ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase(); return l.replace(/[^\p{L}\p{N}]/gu, '') || l.trim() }
const GUEST = 'Convidado', NOONE = new Set(['convidado', 'anonimo'])
const carId = s => String(s).replace(/[^a-z0-9]/g, '').slice(0, 12)
const car = c => Math.max(0, Math.min(9, c | 0))

export default {
  async fetch(req, env) {
    const u = new URL(req.url)
    if (u.pathname === '/api/ws') {
      if (req.headers.get('upgrade') !== 'websocket') return json({ erro: 'websocket' }, 426)
      if (new URL(req.headers.get('origin') || 'http://x').host !== u.host) return json({ erro: 'origem' }, 403)
      const room = u.searchParams.get('sala') || ''; if (!/^(p-[a-z0-9-]{1,24}|ilha-\d{1,2})$/.test(room)) return json({ erro: 'sala' }, 400)
      // o nome que os outros veem e decidido aqui: a chave vem no subprotocolo, para nao ficar no endereco
      const token = (req.headers.get('sec-websocket-protocol') || '').split(',')[1]?.trim() || '', nome = u.searchParams.get('nome'), b = env.BOARD.get(env.BOARD.idFromName('tempos'))
      let r = TOKEN.test(token) ? await b.as(await hash(token), token[0] === 's' && token.length === 33, 'nameFor', nome) : null; if (!r || r.erro) r = await b.nameFor('', nome); u.searchParams.set('nome', r.name)
      return env.ROOM.get(env.ROOM.idFromName(room)).fetch(new Request(u, req))
    }
    if (!u.pathname.startsWith('/api/')) return json({ erro: 'nao existe' }, 404)
    const board = env.BOARD.get(env.BOARD.idFromName('tempos')), ip = req.headers.get('cf-connecting-ip') || ''
    const out = r => json(r, r.erro === 'sessao' ? 401 : r.erro ? 400 : 200), who = req.headers.get('x-jogador') || u.searchParams.get('uid') || ''
    /** Corre uma operacao em nome do jogador a quem pertence a chave. */
    const as = async (token, op, ...a) => TOKEN.test(token) ? board.as(await hash(token), token[0] === 's' && token.length === 33, op, ...a) : { erro: 'jogador' }
    try {
      if (req.method === 'POST' && u.pathname === '/api/conta') {
        const text = await req.text(); if (text.length > 1000) return json({ erro: 'pedido grande' }, 413); let b; try { b = JSON.parse(text) } catch { return json({ erro: 'pedido' }, 400) } if (!b || typeof b !== 'object') return json({ erro: 'pedido' }, 400)
        return out(await board.account(b, TOKEN.test(who) ? await hash(who) : '', who.length === 33, await hash('ip' + ip)))
      }
      if (req.method === 'GET' && u.pathname === '/api/nome') { const n = u.searchParams.get('nome') || '', r = TOKEN.test(who) ? await as(who, 'nameFor', n) : null; return json({ livre: (r && !r.erro ? r : await board.nameFor('', n)).free }) }
      if (u.pathname === '/api/save') { // progresso da conta, comprimido no browser
        if (req.method === 'GET') { const r = await as(who, 'load'); return r.erro ? out(r) : new Response(r.data, { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-rev': String(r.rev) } }) }
        if (req.method === 'PUT') { if (+(req.headers.get('content-length') || 1e9) > SAVE) return json({ erro: 'tamanho' }, 413); const b = await req.arrayBuffer(); if (!b.byteLength || b.byteLength > SAVE) return json({ erro: 'tamanho' }, 413); const r = await as(who, 'store', +req.headers.get('x-rev') || 0, b); return r.velho ? json(r, 409) : out(r) }
      }
      if (req.method === 'GET' && u.pathname === '/api/times') { const key = u.searchParams.get('key'), r = key && TOKEN.test(who) ? await as(who, 'timesOf', key) : null; return json(r && !r.erro ? r : await board.times(key, '')) }
      if (req.method === 'POST' && u.pathname === '/api/history') { return out(await as(who || (await req.text()).slice(0, 40), 'history')) }
      if (u.pathname === '/api/ghost') { // percurso do recordista: comprimido no browser, aqui so se guarda
        const key = u.searchParams.get('key') || ''; if (!isKey(key)) return json({ erro: 'etapa' }, 400)
        if (req.method === 'GET') { const g = await board.ghost(key); return g ? new Response(g.data, { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } }) : json({ erro: 'sem percurso' }, 404) }
        if (req.method === 'POST') { if (+(req.headers.get('content-length') || 1e9) > GHOST) return json({ erro: 'pedido' }, 400); const b = await req.arrayBuffer(); if (b.byteLength < 20 || b.byteLength > GHOST) return json({ erro: 'tamanho' }, 413); return out(await as(who, 'keepGhost', key, b)) }
      }
      if (u.pathname === '/api/etapas') {
        if (req.method === 'GET') return out(TOKEN.test(who) ? await as(who, 'myStages') : await board.stages(''))
        if (req.method === 'POST') { const text = await req.text(); if (text.length > 120000) return json({ erro: 'pedido grande' }, 413); let b; try { b = JSON.parse(text) } catch { return json({ erro: 'pedido' }, 400) } return out(b && typeof b === 'object' ? b.apagar ? await as(who, 'dropStage', String(b.apagar), b.todos === 1) : await as(who, 'makeStage', b) : { erro: 'pedido' }) }
        if (req.method === 'DELETE' && env.ADMIN_KEY && req.headers.get('x-chave') === env.ADMIN_KEY) return json(await board.wipeStage(u.searchParams.get('id') || ''))
      }
      if (req.method === 'POST' && (u.pathname === '/api/start' || u.pathname === '/api/finish')) {
        const text = await req.text(); if (text.length > 1000) return json({ erro: 'pedido grande' }, 413); let b; try { b = JSON.parse(text) } catch { return json({ erro: 'pedido' }, 400) }
        if (!b || typeof b !== 'object') return json({ erro: 'pedido' }, 400)
        const t = who || String(b.uid); return out(u.pathname === '/api/start' ? await as(t, 'start', String(b.key), ip, b.obs | 0, b.v | 0) : await as(t, 'finish', b))
      }
      // apagar um tempo ou um nome improprio: DELETE /api/times?nome=... com o cabecalho x-chave igual ao segredo ADMIN_KEY
      if (req.method === 'DELETE' && u.pathname === '/api/times' && env.ADMIN_KEY && req.headers.get('x-chave') === env.ADMIN_KEY) return json(await board.erase(u.searchParams.get('nome') || '', u.searchParams.get('key')))
    } catch (e) { console.error(e); return json({ erro: 'servidor' }, 500) }
    return json({ erro: 'nao existe' }, 404)
  }
}
/** O identificador do jogador e segredo dele: so se guarda e compara o resumo. */
async function hash(s) { if (!s) return ''; const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('volta:' + s)); return [...new Uint8Array(b)].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('') }

const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => x.toString(16).padStart(2, '0')).join('')
const digest = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(x => x.toString(16).padStart(2, '0')).join('')
const same = (a, b) => { const e = new TextEncoder(), x = e.encode(a), y = e.encode(b); return x.length === y.length && crypto.subtle.timingSafeEqual(x, y) }
/** 16 letras e algarismos sem os que se confundem: 80 bits. */
const newCode = () => [...crypto.getRandomValues(new Uint8Array(16))].map(x => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x & 31]).join('').replace(/(.{4})(?=.)/g, '$1-'), plain = c => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')

/** Uma sala. Usa hibernacao: com todos parados no menu nao gasta tempo. */
export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.pos = new Map(); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p', 'o')) }
  async fetch(req) {
    const u = new URL(req.url), [client, ws] = Object.values(new WebSocketPair()), all = this.ctx.getWebSockets(), headers = req.headers.get('sec-websocket-protocol') ? { 'sec-websocket-protocol': 'volta' } : {}
    if (all.length >= MAX) { ws.accept(); ws.send('["full"]'); ws.close(1013, 'cheia'); return new Response(null, { status: 101, headers, webSocket: client }) }
    this.ctx.acceptWebSocket(ws); const used = new Set(), list = []
    for (const o of all) { const a = o.deserializeAttachment(); if (a) { used.add(a.id); list.push([a.id, a.name, a.car]) } }
    let id; do id = 1 + Math.floor(Math.random() * 60000); while (used.has(id))
    const me = { id, name: cleanName(u.searchParams.get('nome')), car: car(u.searchParams.get('carro')) }; ws.serializeAttachment(me)
    ws.send(JSON.stringify(['w', id, list, me.name])); this.all(ws, JSON.stringify(['j', id, me.name, me.car])); return new Response(null, { status: 101, headers, webSocket: client })
  }
  all(from, msg) { for (const o of this.ctx.getWebSockets()) if (o !== from) try { o.send(msg) } catch {} }
  webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 400) return ws.close(1009, 'mensagem'); let m; try { m = JSON.parse(raw) } catch { return } if (!Array.isArray(m)) return
    const a = ws.deserializeAttachment(); if (!a) return
    if (m[0] !== 's' || m.length !== 13 || typeof m[2] !== 'string' || (m[2] !== '-' && m[2] !== 'livre' && !isKey(m[2]))) return
    for (let i = 0; i < 13; i++) if (i !== 0 && i !== 2 && !(typeof m[i] === 'number' && Math.abs(m[i]) < 1e12)) return
    const now = Date.now(), p = this.pos.get(a.id) || { n: 0, last: 0, budget: 30 }; p.budget = Math.min(30, p.budget + (now - p.last) / 1000 * 15) - 1; p.last = now; if (p.budget < 0) { this.pos.set(a.id, p); return }
    const moved = p.scope !== m[2]; p.scope = m[2]; p.x = m[4]; p.z = m[6]; p.n++; this.pos.set(a.id, p); m[3] = car(m[3]); if (m[3] !== a.car) { a.car = m[3]; ws.serializeAttachment(a) }
    // quem esta longe so precisa de um ponto no mapa de vez em quando
    const slow = moved || now - (p.wide || 0) > 1900; if (slow) p.wide = now; const out = JSON.stringify(['s', a.id, ...m.slice(1)])
    for (const o of this.ctx.getWebSockets()) { if (o === ws) continue; const q = this.pos.get(o.deserializeAttachment()?.id); if (slow || (q && q.scope === p.scope && Math.hypot(q.x - p.x, q.z - p.z) < NEAR)) try { o.send(out) } catch {} }
  }
  webSocketClose(ws) { this.gone(ws) }
  webSocketError(ws) { this.gone(ws) }
  gone(ws) { const a = ws.deserializeAttachment(); if (!a) return; ws.serializeAttachment(null); this.pos.delete(a.id); this.all(ws, JSON.stringify(['l', a.id])); try { ws.close() } catch {} }
}

/** Tabela de tempos em SQLite. Um registo por jogador e etapa: o melhor. */
export class Board extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.sql = ctx.storage.sql; this.hits = new Map(); this.sql.exec('CREATE TABLE IF NOT EXISTS runs(id TEXT PRIMARY KEY, uid TEXT, key TEXT, at INTEGER) WITHOUT ROWID; CREATE TABLE IF NOT EXISTS times(key TEXT, uid TEXT, name TEXT, car TEXT, t REAL, pen REAL, wx TEXT, at INTEGER, PRIMARY KEY(key, uid)) WITHOUT ROWID; CREATE TABLE IF NOT EXISTS ghosts(key TEXT PRIMARY KEY, uid TEXT, t REAL, data BLOB); CREATE TABLE IF NOT EXISTS rally(uid TEXT PRIMARY KEY, n INTEGER, t REAL, pen REAL, at INTEGER) WITHOUT ROWID; CREATE INDEX IF NOT EXISTS best ON times(key, t); CREATE TABLE IF NOT EXISTS log(uid TEXT, at INTEGER, key TEXT, car TEXT, t REAL, rally INTEGER, PRIMARY KEY(uid, at)) WITHOUT ROWID; CREATE TABLE IF NOT EXISTS stages(id TEXT PRIMARY KEY, name TEXT, pts TEXT, len REAL, uid TEXT, by TEXT, at INTEGER) WITHOUT ROWID; CREATE TABLE IF NOT EXISTS accounts(user TEXT PRIMARY KEY, shown TEXT, uid TEXT UNIQUE, name TEXT, salt TEXT, pass TEXT, code TEXT, at INTEGER); CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, uid TEXT, at INTEGER) WITHOUT ROWID; CREATE TABLE IF NOT EXISTS saves(uid TEXT PRIMARY KEY, rev INTEGER, data BLOB, at INTEGER); CREATE TABLE IF NOT EXISTS tries(k TEXT PRIMARY KEY, n INTEGER, till INTEGER) WITHOUT ROWID;')
    if (!this.one("SELECT 1 FROM pragma_table_info('stages') WHERE name = 'obs'")) this.sql.exec("ALTER TABLE stages ADD COLUMN obs TEXT NOT NULL DEFAULT '[]'") // obstaculos: so nas etapas novas
    // quem ja tinha tempos antes de haver historico entra com o melhor de cada etapa
    if (!ctx.storage.kv.get('historico')) { this.sql.exec("INSERT OR IGNORE INTO log SELECT uid, at, key, car, t, 0 FROM times WHERE key <> 'rally'"); ctx.storage.kv.put('historico', 1) }
    // com conta, o nome publico e o utilizador: acerta o que ficou gravado com outro nome
    for (const a of this.sql.exec('SELECT uid, shown FROM accounts WHERE name <> shown').toArray()) this.rename(a.uid, a.shown)
  }
  /** Nomes ocupados: os das contas e os de quem, sem conta, tem tempos ou etapas guardados. */
  names() {
    if (this.own) return this.own; const m = this.own = new Map(), at = n => { const f = fold(n); if (!f || NOONE.has(f)) return {}; let o = m.get(f); if (!o) m.set(f, o = { acc: new Set(), g: new Set() }); return o }
    for (const r of this.sql.exec('SELECT uid, shown FROM accounts')) at(r.shown).acc?.add(r.uid)
    for (const r of this.sql.exec('SELECT DISTINCT uid, name FROM times UNION SELECT DISTINCT uid, by FROM stages')) at(r.name).g?.add(r.uid); return m
  }
  taken(uid, name) { const o = this.names().get(fold(name)); return !!o && (o.acc.size ? !o.acc.has(uid) : !o.g.has(uid)) }
  /** O nome com que este jogador aparece: com conta, o dela; sem conta, o que pediu, se nao for de outro. */
  nameFor(uid, asked) { const a = uid && this.one('SELECT shown FROM accounts WHERE uid = ?', uid); if (a) return { name: a.shown, free: true }; const n = cleanName(asked), t = this.taken(uid, n); return { name: t ? GUEST : n, free: !t } }
  /** Quem nao tem conta e gravou com este nome fica com ele. */
  claim(uid, name) { if (!this.names().get(fold(name))?.g.has(uid)) this.own = null }
  rename(uid, name) { this.own = null; this.sql.exec('UPDATE times SET name = ? WHERE uid = ? AND name <> ?', name, uid, name); this.sql.exec('UPDATE stages SET by = ? WHERE uid = ? AND by <> ?', name, uid, name); this.sql.exec('UPDATE accounts SET name = ? WHERE uid = ? AND name <> ?', name, uid, name) }
  one(q, ...a) { return this.sql.exec(q, ...a).toArray()[0] }

  // ---------- contas ----------
  /** De quem e a chave. Sem conta, o jogador e o resumo dela; com conta, so uma sessao aberta serve. */
  who(token, session) {
    if (!session) return token && !this.one('SELECT 1 FROM accounts WHERE uid = ?', token) ? token : null
    const s = this.one('SELECT uid, at FROM sessions WHERE token = ?', token), now = Date.now(); if (!s || now - s.at > 180 * DAY) return null
    if (now - s.at > DAY) this.sql.exec('UPDATE sessions SET at = ? WHERE token = ?', now, token); return s.uid
  }
  as(token, session, op, ...a) { const id = this.who(token, session); return id ? this[op](id, ...a) : { erro: 'sessao' } }
  /** Conta uma tentativa; devolve falso quando ja sao demais. */
  allow(k, max, ms) { const now = Date.now(), r = this.one('SELECT n, till FROM tries WHERE k = ?', k), live = r && r.till > now; if (live && r.n >= max) return false; this.sql.exec('INSERT OR REPLACE INTO tries VALUES(?, ?, ?)', k, live ? r.n + 1 : 1, live ? r.till : now + ms); if (Math.random() < .02) this.sql.exec('DELETE FROM tries WHERE till < ?', now); return true }
  async open(uid) { // nova sessao; ficam no maximo as dez mais recentes
    const token = 's' + hex(16), h = await hash(token); this.sql.exec('INSERT INTO sessions VALUES(?, ?, ?)', h, uid, Date.now()); this.sql.exec('DELETE FROM sessions WHERE uid = ? AND token NOT IN (SELECT token FROM sessions WHERE uid = ? ORDER BY at DESC LIMIT 10)', uid, uid); return token
  }
  /** O browser ja estica a palavra-passe com PBKDF2; aqui chega so o resultado, que se guarda com sal e resumido. */
  async account(b, token, session, ip) {
    const shown = String(b.user ?? '').trim(), user = shown.toLowerCase(), okUser = /^[a-z0-9._-]{3,16}$/.test(user), okKey = k => typeof k === 'string' && /^[0-9a-f]{64}$/.test(k), slow = { erro: 'tentativas' }, bad = { erro: 'credenciais' }
    if (b.op === 'criar') {
      if (!okUser || !okKey(b.key)) return { erro: 'pedido' }; const uid = session ? null : this.who(token, false); if (!uid) return { erro: 'sessao' }
      if (this.one('SELECT 1 FROM accounts WHERE user = ?', user)) return { erro: 'ocupado' }; if (NOONE.has(fold(shown)) || this.taken(uid, shown)) return { erro: 'ocupado' }; if (!this.allow('c:' + ip, 5, 36e5)) return slow
      const salt = hex(16), code = newCode(), pass = await digest(salt + b.key), ch = await digest(salt + plain(code))
      if (this.one('SELECT 1 FROM accounts WHERE user = ? OR uid = ?', user, uid) || this.taken(uid, shown)) return { erro: 'ocupado' }
      this.sql.exec('INSERT INTO accounts VALUES(?, ?, ?, ?, ?, ?, ?, ?)', user, shown, uid, '', salt, pass, ch, Date.now()); this.rename(uid, shown); return { token: await this.open(uid), user: shown, name: shown, code }
    }
    if (b.op === 'entrar' || b.op === 'recuperar') {
      if (!okUser || !okKey(b.key)) return bad; if (!this.allow('i:' + ip, 40, 9e5) || !this.allow(`p:${ip}:${user}`, 8, 9e5) || !this.allow('u:' + user, 100, 9e5)) return slow
      const a = this.one('SELECT * FROM accounts WHERE user = ?', user), rec = b.op === 'recuperar', got = await digest((a?.salt || 'x') + (rec ? plain(b.code) : b.key)); if (!a || !same(got, rec ? a.code : a.pass)) return bad
      let code; if (rec) code = await this.newPass(a, b.key, ''); this.sql.exec('DELETE FROM tries WHERE k = ?', `p:${ip}:${user}`)
      if (b.juntar && token && !session) { const from = this.who(token, false); if (from && from !== a.uid) this.merge(from, a.uid, a.name) }
      return { token: await this.open(a.uid), user: a.shown, name: a.name, code }
    }
    const uid = this.who(token, session), a = uid && session && this.one('SELECT * FROM accounts WHERE uid = ?', uid); if (!a) return { erro: 'sessao' }
    if (b.op === 'sair') { this.sql.exec('DELETE FROM sessions WHERE token = ?', token); return { ok: true } }
    if (b.op === 'mudar') { if (!okKey(b.key) || !okKey(b.old)) return { erro: 'pedido' }; if (!this.allow('m:' + uid, 8, 9e5)) return slow; if (!same(await digest(a.salt + b.old), a.pass)) return bad; return { ok: true, code: await this.newPass(a, b.key, token) } }
    return { erro: 'pedido' }
  }
  /** Muda a palavra-passe, fecha as outras sessoes e devolve um codigo de recuperacao novo. */
  async newPass(a, key, keep) { const salt = hex(16), code = newCode(), pass = await digest(salt + key), ch = await digest(salt + plain(code)); this.sql.exec('UPDATE accounts SET salt = ?, pass = ?, code = ? WHERE user = ?', salt, pass, ch, a.user); this.sql.exec('DELETE FROM sessions WHERE uid = ? AND token <> ?', a.uid, keep); return code }
  /** Passa para a conta os tempos feitos neste computador antes de entrar. */
  merge(from, to, name) { this.own = null
    this.ctx.storage.transactionSync(() => {
      for (const r of this.sql.exec('SELECT * FROM times WHERE uid = ?', from).toArray()) { const old = this.mine(r.key, to); if (!old || r.t < old.t) this.sql.exec('INSERT OR REPLACE INTO times VALUES(?, ?, ?, ?, ?, ?, ?, ?)', r.key, to, name, r.car, r.t, r.pen, r.wx, r.at) }
      this.sql.exec('DELETE FROM times WHERE uid = ?', from); this.sql.exec('UPDATE stages SET uid = ?, by = ? WHERE uid = ?', to, name, from); this.sql.exec('UPDATE ghosts SET uid = ? WHERE uid = ?', to, from); this.sql.exec('UPDATE OR IGNORE log SET uid = ? WHERE uid = ?', to, from); this.sql.exec('DELETE FROM log WHERE uid = ?', from); this.sql.exec('DELETE FROM rally WHERE uid = ?', from)
    })
  }
  load(uid) { const r = this.one('SELECT rev, data FROM saves WHERE uid = ?', uid); return r || { rev: 0, data: new ArrayBuffer(0) } }
  /** So grava por cima da versao que o browser conhecia; se outro computador gravou entretanto, ele junta as duas e repete. */
  store(uid, rev, data) { if (!this.one('SELECT 1 FROM accounts WHERE uid = ?', uid)) return { erro: 'sem conta' }; const now = this.one('SELECT rev FROM saves WHERE uid = ?', uid)?.rev || 0; if (now !== rev) return { velho: true, rev: now }; this.sql.exec('INSERT OR REPLACE INTO saves VALUES(?, ?, ?, ?)', uid, rev + 1, data, Date.now()); return { rev: rev + 1 } }

  // ---------- etapas dos jogadores ----------
  metres(key) { return Object.hasOwn(STAGES, key) ? STAGES[key] : OWN.test(key) ? this.one('SELECT len FROM stages WHERE id = ?', ownId(key))?.len || 0 : 0 }
  stages(uid) {
    const L = this.sql.exec('SELECT * FROM (SELECT * FROM stages ORDER BY at DESC LIMIT 100) UNION SELECT * FROM (SELECT * FROM stages WHERE uid = ? ORDER BY at DESC LIMIT 100)', uid).toArray().sort((a, b) => b.at - a.at)
    return { list: L.map(s => ({ id: s.id, n: s.name, p: JSON.parse(s.pts), o: JSON.parse(s.obs), len: s.len, by: s.by, mine: s.uid === uid ? 1 : 0, ...s.uid === uid && { outros: this.others(s.id, uid) }, best: ['-c', '-c-inv'].map(k => { const r = this.top(s.id + k, uid, 1)[0]; return r ? [r.name, r.t] : null }) })) }
  }
  myStages(uid) { return this.stages(uid) }
  async makeStage(uid, b) {
    const name = cleanStage(b.nome), p = b.p, len = +b.len; if (!name || !Array.isArray(p) || p.length < 2 || p.length > 12 || !p.every(q => Array.isArray(q) && q.length === 2 && q[0] >= 0 && q[0] <= 57344 && q[1] >= -27648 && q[1] <= 0)) return { erro: 'pedido' }
    const P = p.map(q => [Math.round(q[0]), Math.round(q[1])]); let line = 0; for (let i = 1; i < P.length; i++) line += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (!(len >= 300 && len <= 80000 && len > line * .9)) return { erro: 'pedido' }
    // obstaculos: ate 250, cada um com uma peca ou tres (chicane), [x, z, rumo, altura, meia largura, tipo, inclinaçao para a direita, inclinaçao para a frente]; nas etapas antigas, [x, z, rumo] ou [x, z, rumo, altura]; e ate 600 que fecham estradas laterais, [x, z, rumo, altura, meia largura]. Os mesmos pontos com outros obstaculos sao outra etapa
    const o = b.o ?? [], fine = r => r[0] >= 0 && r[0] <= 57344 && r[1] >= -27648 && r[1] <= 0 && Math.abs(r[2]) <= 3.2 && (r.length < 4 || r[3] > -20 && r[3] < 1900) && (r.length !== 5 || r[4] >= 1 && r[4] <= 12) && (r.length !== 8 || r[4] >= .3 && r[4] <= 15 && Number.isInteger(r[5]) && r[5] >= 0 && r[5] < 7 && Math.abs(r[6]) <= 1.5 && Math.abs(r[7]) <= 1.5)
    if (!Array.isArray(o) || o.length > 850 || !o.every(q => Array.isArray(q) && (q.length === 1 || q.length === 3) && q.every(r => Array.isArray(r) && (r.length === 3 || r.length === 8 || (r.length === 4 || r.length === 5) && q.length === 1) && r.every(Number.isFinite) && fine(r))) || o.filter(q => q[0].length !== 5).length > 250 || o.filter(q => q[0].length === 5).length > 600) return { erro: 'pedido' }
    const D = [[1, 1, 3], [2, 2, 3, 1, 1], [2, 2, 3, 2, 2, 0, 3, 3]], O = o.map(q => q.map(r => r.map((v, i) => +v.toFixed(D[r.length === 3 ? 0 : r.length === 8 ? 2 : 1][i])))), obs = JSON.stringify(O)
    const pts = JSON.stringify(P), id = 'c-' + (await digest(pts + (O.length ? obs : ''))).slice(0, 10), old = this.one('SELECT id, name, uid FROM stages WHERE id = ?', id), was = typeof b.de === 'string' && b.de !== id ? this.one('SELECT uid FROM stages WHERE id = ?', b.de) : null
    if (old && b.de === id && old.uid === uid) { this.sql.exec('UPDATE stages SET name = ? WHERE id = ?', name, id); this.own = null; return { id, n: name, p: P } } if (old) return { id, n: old.name, p: P, old: 1 }
    if (!this.allow('e:' + uid, 20, DAY)) return { erro: 'tentativas' }; this.sql.exec('INSERT INTO stages(id, name, pts, len, uid, by, at, obs) VALUES(?, ?, ?, ?, ?, ?, ?, ?)', id, name, pts, Math.round(len), uid, this.nameFor(uid, b.autor).name, Date.now(), obs); this.own = null; const r = { id, n: name, p: P }
    if (was?.uid === uid && this.dropStage(uid, b.de).erro) r.ficou = this.others(b.de, uid); return r // quem edita a sua troca-a pela nova; se outros ja la tem tempos, ficam as duas e a pagina pergunta se apaga a antiga
  }
  /** Quantos outros jogadores tem tempos na etapa, em qualquer sentido. */
  others(id, uid) { return this.one('SELECT count(DISTINCT uid) n FROM times WHERE key IN (?, ?) AND uid <> ?', id + '-c', id + '-c-inv', uid).n }
  /** So quem a fez. Se outros la tiverem tempos, so com all: a pagina so o pede depois de avisar que tambem se apagam. */
  dropStage(uid, id, all) {
    const s = this.one('SELECT uid FROM stages WHERE id = ?', id); if (!s || s.uid !== uid) return { erro: 'pedido' }; if (!all && this.others(id, uid)) return { erro: 'usada' }; this.wipeStage(id); return { ok: true }
  }
  wipeStage(id) { this.own = null; const K = [id + '-c', id + '-c-inv']; for (const t of ['times', 'ghosts', 'runs']) this.sql.exec(`DELETE FROM ${t} WHERE key IN (?, ?)`, ...K); return { apagadas: this.sql.exec('DELETE FROM stages WHERE id = ?', id).rowsWritten } }

  // ---------- tempos ----------
  top(key, uid, n = 50) { return this.sql.exec('SELECT uid, name, car, t, wx, at FROM times WHERE key = ? ORDER BY t, at LIMIT ?', key, n).toArray().map(({ uid: id, ...r }) => ({ ...r, me: id === uid ? 1 : 0 })) }
  mine(key, uid) { const r = uid ? this.sql.exec('SELECT t, at FROM times WHERE key = ? AND uid = ?', key, uid).toArray()[0] : null; return r ? { t: r.t, rank: 1 + this.sql.exec('SELECT count(*) n FROM times WHERE key = ? AND (t < ? OR (t = ? AND at < ?))', key, r.t, r.t, r.at).one().n } : null }
  times(key, uid) { if (key) return isKey(key) || key === 'rally' ? { top: this.top(key, uid), mine: this.mine(key, uid) } : { top: [], mine: null }; const o = {}; for (const k of [...Object.keys(STAGES), 'rally']) { const r = this.top(k, uid, 1)[0]; if (r) o[k] = [r.name, r.t] } return { best: o } }
  /** Tudo o que o jogador fez: as ultimas 100 etapas e o resumo por carro e etapa. */
  timesOf(uid, key) { return this.times(key, uid) }
  history(uid) { const names = {}; for (const r of this.sql.exec("SELECT DISTINCT key FROM log WHERE uid = ? AND key LIKE 'c-%'", uid).toArray()) { const s = this.one('SELECT name FROM stages WHERE id = ?', ownId(r.key)); if (s) names[ownId(r.key)] = s.name } return { names, last: this.sql.exec('SELECT key, car, t, rally, at FROM log WHERE uid = ? ORDER BY at DESC LIMIT 100', uid).toArray(), cars: this.sql.exec('SELECT car, key, count(*) n, min(t) t FROM log WHERE uid = ? GROUP BY car, key ORDER BY key, t', uid).toArray() } }
  first(key) { return this.sql.exec('SELECT uid, t FROM times WHERE key = ? ORDER BY t, at LIMIT 1', key).toArray()[0] }
  /** So o dono do recorde pode guardar o percurso dele, e so serve enquanto for recorde. */
  keepGhost(uid, key, data) { const f = this.first(key); if (!f || f.uid !== uid) return { ok: false }; this.sql.exec('INSERT OR REPLACE INTO ghosts VALUES(?, ?, ?, ?)', key, uid, f.t, data); return { ok: true } }
  ghost(key) { const f = this.first(key), g = f && this.sql.exec('SELECT * FROM ghosts WHERE key = ?', key).toArray()[0]; return g && g.uid === f.uid && g.t === f.t ? { data: g.data } : null }
  start(uid, key, ip, obs, v) {
    if (!this.metres(key)) return { erro: 'etapa' }; if (OWN.test(key)) { const O = JSON.parse(this.one('SELECT obs FROM stages WHERE id = ?', ownId(key)).obs); if (O.length !== obs || v < 2 && O.some(o => o[0].length === 8)) return { erro: 'obstaculos' } } // uma pagina antiga, em cache, nao os poe: esse tempo nao conta
    const now = Date.now(), min = Math.floor(now / 60000), k = ip + ':' + min, n = (this.hits.get(k) || 0) + 1; if (this.hits.size > 5000) this.hits.clear(); this.hits.set(k, n); if (n > 40) return { erro: 'demasiados pedidos' }
    const id = crypto.randomUUID(); this.sql.exec('DELETE FROM runs WHERE uid = ?', uid); this.sql.exec('INSERT INTO runs VALUES(?, ?, ?, ?)', id, uid, key, now); return { run: id }
  }
  /** O tempo tem de caber no relogio do servidor desde a partida e no que a estrada permite. */
  finish(uid, b) {
    const r = this.sql.exec('SELECT * FROM runs WHERE id = ? AND uid = ?', String(b.run), uid).toArray()[0]; if (!r) return { erro: 'partida desconhecida' }; this.sql.exec('DELETE FROM runs WHERE id = ?', r.id)
    const t = b.t, now = Date.now(), pen = Math.max(0, Math.min(600, +b.pen || 0)); if (typeof t !== 'number' || !(t > this.metres(r.key) / 42) || t > 7200 || t - pen > (now - r.at) / 1000 + 2) return { erro: 'tempo impossivel' }
    const { name } = this.nameFor(uid, b.nome), better = this.put(r.key, uid, name, b, t, pen, now), n = b.rali | 0; let rally = null
    this.sql.exec('INSERT OR IGNORE INTO log VALUES(?, ?, ?, ?, ?, ?)', uid, now, r.key, carId(b.carro), Math.round(t * 1000) / 1000, n >= 1 && n <= 15 ? n : 0)
    // o rali soma os trocos que o servidor viu acabar, um a um e pela ordem; se faltar algum, nao conta
    if (n >= 1 && n <= 15 && r.key === RALLY[n - 1] + '-full') {
      const q = this.sql.exec('SELECT * FROM rally WHERE uid = ?', uid).toArray()[0], ok = n === 1 || q?.n === n - 1, total = ok ? (n > 1 ? q.t : 0) + t : 0, pens = ok ? (n > 1 ? q.pen : 0) + pen : 0
      if (!ok) this.sql.exec('DELETE FROM rally WHERE uid = ?', uid); else this.sql.exec('INSERT OR REPLACE INTO rally VALUES(?, ?, ?, ?, ?)', uid, n, total, pens, now)
      rally = { ok, n }; if (ok && n === 15) { this.sql.exec('DELETE FROM rally WHERE uid = ?', uid); rally.better = this.put('rally', uid, name, b, total, pens, now); rally.top = this.top('rally', uid); rally.mine = this.mine('rally', uid) }
    }
    this.sql.exec('UPDATE times SET name = ? WHERE uid = ? AND name <> ?', name, uid, name); this.claim(uid, name); if (Math.random() < .02) this.sql.exec('DELETE FROM runs WHERE at < ?', now - 864e5)
    return { key: r.key, better, rally, top: this.top(r.key, uid), mine: this.mine(r.key, uid) }
  }
  /** Guarda o tempo se for o melhor do jogador nesta tabela. */
  put(key, uid, name, b, t, pen, now) { const old = this.mine(key, uid); if (old && t >= old.t) return false; this.sql.exec('INSERT OR REPLACE INTO times VALUES(?, ?, ?, ?, ?, ?, ?, ?)', key, uid, name, carId(b.carro), Math.round(t * 1000) / 1000, pen, ['clear', 'mist', 'rain'].includes(b.wx) ? b.wx : 'real', now); return true }
  erase(name, key) { this.own = null; const c = key ? this.sql.exec('DELETE FROM times WHERE name = ? AND key = ?', name, key) : this.sql.exec('DELETE FROM times WHERE name = ?', name); return { apagados: c.rowsWritten } }
}
