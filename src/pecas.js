// O que se pode por numa etapa: tamanho, forma em 3D, chao que ocupa e desenho no menu.
// Uma peca e [x, z, rumo, altura, meia largura, tipo, inclinaçao para a direita, inclinaçao para a frente]; as inclinaçoes sao metros de subida por metro.
const WOOD = [.45, .29, .17], DARK = [.07, .07, .08], WHITE = [.95, .93, .88], RED = [.80, .07, .09], STEEL = [.62, .65, .68], STRAW = [.84, .67, .30]

// ---------- formas: triangulos de x, y, z, normal, cor e material ----------
// material: 0 fixo, 1 corpo de uma pessoa, 2 camisola, 3 braços, 4 riscas de barreira, 5 palha, 6 bandeirinha, 7 fio das bandeirinhas; a parte decimal diz qual das pessoas e
function mesh(f) {
  const V = [], tri = (a, b, c, col, m) => { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; for (const p of [a, b, c]) V.push(...p, n[0] / l, n[1] / l, n[2] / l, ...col, m) }
  const quad = (a, b, c, d, col, m = 0) => { tri(a, b, c, col, m); tri(a, c, d, col, m) }
  /** Caixa; top estreita-a em cima e lean desloca o cimo para o lado. */
  const box = (x0, x1, y0, y1, z0, z1, col, m = 0, top = 1, lean = 0, tx = top) => { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, X = v => cx + (v - cx) * tx + lean, Z = v => cz + (v - cz) * top, a = [x0, y0, z0], b = [x1, y0, z0], c = [x1, y0, z1], d = [x0, y0, z1], A = [X(x0), y1, Z(z0)], B = [X(x1), y1, Z(z0)], C = [X(x1), y1, Z(z1)], E = [X(x0), y1, Z(z1)]; quad(d, c, C, E, col, m); quad(b, a, A, B, col, m); quad(c, b, B, C, col, m); quad(a, d, E, A, col, m); quad(E, C, B, A, col, m) }
  const drum = (cx, cz, r, y0, y1, col, cap, m = 0, n = 12) => { for (let i = 0; i < n; i++) { const p = (k, q) => { const a = k / n * 2 * Math.PI; return [cx + Math.sin(a) * q, cz + Math.cos(a) * q] }, [ax, az] = p(i, r), [bx, bz] = p(i + 1, r); quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], col, m); if (cap) { const [hx, hz] = p(i, r * .5), [ix, iz] = p(i + 1, r * .5); quad([ax, y1, az], [bx, y1, bz], [ix, y1, iz], [hx, y1, hz], cap, m); tri([hx, y1 - .03, hz], [ix, y1 - .03, iz], [cx, y1 - .03, cz], [.02, .02, .02], m) } } }
  f({ tri, quad, box, drum }); return new Float32Array(V)
}
const person = (g, x, z, k) => { const m = v => v + k * .5, skin = k ? [.92, .66, .5] : [1, .78, .62], hair = k ? [.2, .13, .08] : [.5, .33, .16]
  for (const e of [-1, 1]) { g.box(x + e * .09 - .06, x + e * .09 + .06, -.4, .8, z - .08, z + .08, k ? [.22, .28, .45] : [.36, .32, .28], m(1)); g.box(x + e * .22 - .04, x + e * .22 + .04, 1.2, 1.42, z - .05, z + .05, WHITE, m(2), 1, e * .03); g.box(x + e * .26 - .032, x + e * .26 + .032, 1.4, 1.84, z - .035, z + .035, skin, m(3), 1, e * .07) }
  g.box(x - .18, x + .18, .78, 1.38, z - .11, z + .11, WHITE, m(2)); g.drum(x, z, .105, 1.42, 1.66, skin, null, m(1), 8); g.drum(x, z, .118, 1.6, 1.71, hair, hair, m(1), 8) }
const chevron = (g, x, y0, y1, w, t, z, s) => { const ym = (y0 + y1) / 2, q = (a, b) => s > 0 ? g.quad([x, a, z], [x + t, a, z], [x + w + t, b, z], [x + w, b, z], WHITE) : g.quad([x + t, a, z], [x, a, z], [x + w, b, z], [x + w + t, b, z], WHITE); q(y0, ym); q(y1, ym) }
const SHAPES = {
  barrier: () => mesh(g => g.box(-1, 1, -.5, .95, -.3, .3, WHITE, 4, .5, 0, 1)),
  tyres: () => mesh(g => { [DARK, RED, DARK, WHITE].forEach((c, i) => g.drum(0, 0, i % 2 ? .37 : .385, i ? i * .245 + .01 : -.5, (i + 1) * .245, c, i === 3 ? WHITE : i % 2 ? null : DARK)) }),
  hay: () => mesh(g => { for (const [y0, y1, o] of [[-.5, .47, 0], [.49, .95, .04]]) { g.box(-.58, .58, y0, y1, -.45 + o, .43 + o, STRAW, 5); for (const x of [-.3, .3]) g.box(x - .02, x + .02, y0, y1 + .01, -.46 + o, .44 + o, [.35, .22, .12]) } }),
  arrow: () => mesh(g => { for (const x of [-.8, .8]) g.box(x - .05, x + .05, -2, 1, -.05, .05, STEEL); g.box(-1.1, 1.1, .75, 1.75, -.05, .05, RED); for (const s of [-1, 1]) for (const x of [-.95, -.35, .25]) chevron(g, x, .87, 1.63, .36, .28, s * .056, s) }),
  crowd: () => mesh(g => { person(g, -.02, .28, 0); person(g, .26, -.42, 1); g.box(-.3, .3, 1.0, 1.06, .8, .86, STEEL); g.box(-.3, .3, .12, .9, .81, .85, [.10, .33, .62]); g.box(-.3, .3, .4, .62, .8, .86, [.97, .77, .12]); g.box(-.03, .03, -.6, 1.02, .78, .84, STEEL) }),
  stall: () => mesh(g => {
    g.box(-1.6, 1.6, -3, .06, -1.1, 1.1, [.32, .21, .13]); for (const x of [-1.52, 1.52]) for (const z of [-1.02, 1.02]) g.box(x - .06, x + .06, 0, 2.3, z - .06, z + .06, WHITE)
    g.box(-1.55, 1.55, 0, .98, .78, 1.02, [.10, .33, .62]); g.box(-1.6, 1.6, .98, 1.06, .66, 1.12, WOOD); g.box(-1.55, 1.55, 0, 2.25, -1.06, -1, WOOD); for (const x of [-1.55, 1.49]) g.box(x, x + .06, 0, 1, -1, 1, [.97, .77, .12]); g.box(-1.4, 1.4, 1.3, 1.36, -1, -.72, WHITE)
    for (let i = 0; i < 8; i++) { const c = [[.86, .16, .12], [.98, .66, .1], [.3, .55, .2], [.95, .85, .3]][i % 4], x = -1.3 + i * .37; g.drum(x, -.86, .09, 1.36, 1.62, c, null, 0, 6); g.box(x - .13, x + .13, 1.06, 1.22, .72, .98, c) }
    for (let i = 0; i < 10; i++) { const x = -1.8 + i * .36, c = i % 2 ? WHITE : RED, y = 2.3; g.quad([x, y, 1.65], [x + .36, y, 1.65], [x + .36, y + .7, 0], [x, y + .7, 0], c); g.quad([x + .36, y, -1.3], [x, y, -1.3], [x, y + .7, 0], [x + .36, y + .7, 0], c); g.quad([x, y - .24, 1.65], [x + .36, y - .24, 1.65], [x + .36, y, 1.65], [x, y, 1.65], c) }
    for (const x of [-1.8, 1.8]) g.tri([x, 2.3, 1.65], [x, 2.3, -1.3], [x, 3, 0], WHITE, 0)
    person(g, .5, -.1, 0)
  }),
  pole: () => mesh(g => { for (let i = 0; i < 6; i++) g.drum(0, 0, .09, i ? i * .9 - .3 : -1.5, i * .9 + .6, i % 2 ? WHITE : [.10, .33, .62], null, 0, 8); g.drum(0, 0, .15, 5.1, 5.3, [.97, .77, .12], [.97, .77, .12], 0, 8) }),
  flags: () => mesh(g => { g.box(-.35, .35, 4.88, 4.91, -.012, .012, DARK, 7); g.tri([-.24, 4.88, 0], [.24, 4.88, 0], [0, 4.33, 0], WHITE, 6) })
}
// modos: stretch estica a forma ate a largura; cell repete-a; scale aumenta-a toda; ends poe uma em cada ponta
/** lo, hi e w: meia largura minima, maxima e a de partida. deep: meia profundidade. level: fica direita, com o pe enterrado; as outras seguem o chao. side: no mapa vai para a berma. */
export const KINDS = [
  { id: 'barrier', n: 'Barrier', lo: .5, hi: 8, w: 1.5, deep: .3, parts: [['barrier', 'stretch']] },
  { id: 'tyres', n: 'Tyres', lo: .4, hi: 8, w: 1.6, deep: .4, parts: [['tyres', 'cell', .8]] },
  { id: 'hay', n: 'Hay bales', lo: .6, hi: 8, w: 1.8, deep: .45, parts: [['hay', 'cell', 1.2]] },
  { id: 'arrow', n: 'Arrow sign', lo: .6, hi: 3, w: 1.1, deep: .3, level: 1, side: 1, parts: [['arrow', 'scale', 1.1]] },
  { id: 'crowd', n: 'Crowd', lo: .9, hi: 12, w: 3, deep: .9, side: 1, parts: [['crowd', 'cell', .6]] },
  { id: 'stall', n: 'Barraca', lo: 1.2, hi: 4, w: 1.6, deep: 1.1, level: 1, side: 1, parts: [['stall', 'scale', 1.6]] },
  { id: 'flags', n: 'Festival flags', lo: 2, hi: 15, w: 5, deep: .15, side: 1, parts: [['pole', 'ends'], ['flags', 'cell', .7]] }
]
/** Meia profundidade de uma peca com esta meia largura. */
export const depth = (k, w) => KINDS[k].id === 'stall' ? KINDS[k].deep * w / 1.6 : KINDS[k].deep
/** Paredes que o motor deve por para uma peca v { x, z, y, fx, fz, h, k, r, p }: linhas curtas, cada uma a altura do chao dela. */
export function walls({ x, z, y, fx, fz, h, k = 0, r = 0, p = 0 }) {
  const out = [], K = KINDS[k], d = depth(k, h), flat = K.level, rx = -fz, rz = fx, put = (u, v, half, turn) => { out.push([x + rx * u + fx * v, z + rz * u + fz * v, y + (flat ? 0 : r * u + p * v), ...turn ? [rx, rz] : [fx, fz], half]) }
  const line = (v, w) => { const n = flat ? 1 : Math.max(1, Math.ceil(Math.abs(r) * w / .4)); for (let i = 0; i < n; i++) put(w * ((2 * i + 1) / n - 1), v, w / n) }
  if (K.id === 'flags') { put(-h, 0, .2); put(h, 0, .2) } else if (d < .5) line(0, h); else { const e = d - .3; line(e, h); line(-e, h); for (const s of [-1, 1]) put(s * (h - .3), 0, Math.max(.1, e), true) }
  return out
}

// ---------- desenho ----------
const VS = `#version 300 es
precision highp float; layout(location=0) in vec3 a; layout(location=1) in vec3 b; layout(location=2) in vec4 c;
uniform mat4 v,p; uniform vec3 at,f,scl; uniform vec4 rep; uniform vec2 lean; uniform float t; out vec3 q,n,col; flat out float mat;
float hash(float x){ return fract(sin(x*12.9898)*43758.5453); }
void main(){ float i=float(gl_InstanceID),m=floor(c.w),who=hash(i*2.+fract(c.w)*2.+rep.w*7.13); vec3 o=a*scl; mat=m; col=c.rgb;
 if(m>=1.&&m<=3.){ o.y*=.9+.17*hash(who*91.); float go=step(.3,who); o.y+=step(.05,a.y)*go*.16*abs(sin(t*(4.+who*2.5)+who*6.28)); if(m==3.) o.x+=(a.y-1.2)*.3*sin(t*(5.+who*4.)+who*9.);
  if(m==2.){ float k=floor(hash(who*37.)*7.); col=k<1.?vec3(.85,.12,.13):k<2.?vec3(.97,.77,.12):k<3.?vec3(.10,.40,.72):k<4.?vec3(.93):k<5.?vec3(.12,.55,.30):k<6.?vec3(.95,.45,.10):vec3(.45,.2,.55); } }
 if(m==5.) col*=.88+.2*who;
 o.x+=(i-(rep.x-1.)*.5)*rep.y;
 if(m>=6.){ float e=o.x/rep.z; o.y-=.75*(1.-e*e); if(m==6.){ o.z+=(4.88-a.y)*.5*sin(t*3.+o.x*1.7); float k=mod(i,4.); col=k<1.?vec3(.85,.12,.13):k<2.?vec3(.97,.77,.12):k<3.?vec3(.10,.40,.72):vec3(.12,.55,.30); } }
 q=o; vec3 r=vec3(-f.z,0.,f.x); n=normalize(r*b.x+vec3(0.,b.y,0.)+f*b.z); gl_Position=p*v*vec4(at+r*o.x+vec3(0.,o.y+dot(lean,o.xz),0.)+f*o.z,1.); }`
const FS = `#version 300 es
precision highp float; uniform vec4 sun,tint; uniform float haze; in vec3 q,n,col; flat in float mat; out vec4 o;
void main(){ vec3 m=normalize(n); if(gl_FrontFacing) m=-m;  vec3 c=mat==4.?mix(vec3(.80,.07,.09),vec3(.95,.93,.88),step(.5,fract((q.x+q.y*.5)/.9))):col; c*=mix(.55,1.,smoothstep(-.1,.35,q.y))*(.5+.1*m.y+.4*max(dot(m,sun.xyz),0.))*sun.w; o=vec4(mix(mix(c,vec3(.72,.76,.79)*sun.w,haze),tint.rgb,tint.a),1.); }`
const NAMES = ['v', 'p', 'at', 'f', 'scl', 'rep', 'lean', 't', 'sun', 'haze', 'tint']
/** Prepara o programa e as formas. loc e a funçao verdadeira, sem a escuta. */
export function prepare(g, loc) {
  const s = (t, c) => { const q = g.createShader(t); g.shaderSource(q, c); g.compileShader(q); return q }, P = g.createProgram(); g.attachShader(P, s(g.VERTEX_SHADER, VS)); g.attachShader(P, s(g.FRAGMENT_SHADER, FS)); g.linkProgram(P); if (!g.getProgramParameter(P, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(P))
  const U = Object.fromEntries(NAMES.map(k => [k, loc(P, k)])), had = g.getParameter(g.ARRAY_BUFFER_BINDING), old = g.getParameter(g.VERTEX_ARRAY_BINDING), vao = g.createVertexArray(), M = {}; let n = 0; const all = Object.entries(SHAPES).map(([k, f]) => { const a = f(); M[k] = [n, a.length / 10]; n += a.length / 10; return a }), data = new Float32Array(n * 10); let o = 0; for (const a of all) { data.set(a, o); o += a.length }
  g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, data, g.STATIC_DRAW); for (const [i, l, k] of [[0, 3, 0], [1, 3, 12], [2, 4, 24]]) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, l, g.FLOAT, false, 40, k) } g.bindVertexArray(old); g.bindBuffer(g.ARRAY_BUFFER, had); return { P, U, vao, M }
}
/** Desenha uma peca v na posiçao (x, y, z) ja relativa a origem da cena. */
export function paint(g, { U, M }, v, x, y, z) {
  const K = KINDS[v.k || 0], h = v.h; g.uniform3f(U.at, x, y, z); g.uniform3f(U.f, v.fx, 0, v.fz); g.uniform2f(U.lean, K.level ? 0 : v.r || 0, K.level ? 0 : v.p || 0)
  for (const [m, mode, base] of K.parts) {
    const n = mode === 'cell' ? Math.max(1, Math.round(2 * h / base)) : mode === 'ends' ? 2 : 1, step = mode === 'ends' ? 2 * h : 2 * h / n, s = mode === 'scale' ? h / base : 1, sx = mode === 'stretch' ? h : mode === 'cell' ? step / base : s
    g.uniform3f(U.scl, sx, s, s); g.uniform4f(U.rep, n, step, h, Math.abs(v.x + v.z) % 97); g.drawArraysInstanced(g.TRIANGLES, ...M[m], n)
  }
}

// ---------- desenhos do menu ----------
const P = (d, f, x = '') => `<path d="${d}" fill="${f}"${x}/>`, line = (d, c, w = 2) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, bar = (x, y, a = 0) => `<g transform="translate(${x} ${y}) rotate(${a})">${P('M0 0h20v8H0z', '#fff')}${P('M0 0h5v8H0zM10 0h5v8h-5z', '#e0182d')}${line('M0 0h20v8H0z', '#33081a', 1.4)}</g>`
const tyre = (x, y, c) => `<rect x="${x}" y="${y}" width="13" height="7" rx="3" fill="${c}" stroke="#33081a" stroke-width="1.4"/>`, man = (x, y, c) => `${line(`M${x - 4} ${y + 2}l-3-7M${x + 4} ${y + 2}l3-7`, '#c98f6b', 2.4)}<circle cx="${x}" cy="${y - 4}" r="3.6" fill="#c98f6b"/>${P(`M${x - 4.5} ${y + 1}h9v11h-9z`, c)}`
export const ICON = {
  chicane: line('M24 34V2', '#33081a55', 2) + bar(25, 3) + bar(3, 14) + bar(25, 25),
  barrier: P('M6 12h36v15H6z', '#fff') + P('M6 12h7l-5 15H6zM20 12h7l-5 15h-7zM34 12h7l-5 15h-7z', '#e0182d') + line('M6 12h36v15H6zM11 27v4M37 27v4', '#33081a', 1.8),
  tyres: [3, 17.5, 32].map(x => tyre(x, 25, '#2a2a2e') + tyre(x, 18, '#e0182d') + tyre(x, 11, '#2a2a2e') + tyre(x, 4, '#fff')).join(''),
  hay: [[3, 19], [24, 19], [13, 7]].map(([x, y]) => P(`M${x} ${y}h21v12H${x}z`, '#e3b549') + line(`M${x} ${y}h21v12H${x}zM${x + 7} ${y}v12M${x + 14} ${y}v12`, '#33081a', 1.4)).join(''),
  arrow: line('M13 24v9M35 24v9', '#33081a', 2.6) + P('M4 4h40v20H4z', '#e0182d') + P('M9 7h5l6 7-6 7H9l6-7zM20 7h5l6 7-6 7h-5l6-7zM31 7h5l6 7-6 7h-5l6-7z', '#fff') + line('M4 4h40v20H4z', '#33081a', 1.6),
  crowd: man(10, 11, '#e0182d') + man(24, 9, '#ffb300') + man(38, 11, '#1a66b8') + P('M2 23h44v9H2z', '#1a66b8') + P('M2 26h44v3H2z', '#ffc61f') + line('M2 23h44v9H2z', '#33081a', 1.4),
  stall: P('M8 14h32v18H8z', '#a5714a') + P('M6 21h36v11H6z', '#1a66b8') + P('M4 14 9 3h30l5 11z', '#fff') + P('M4 14 9 3h6l-3 11zM20 14l1-11h6l1 11zM36 14 33 3h6l5 11z', '#e0182d') + line('M4 14 9 3h30l5 11zM6 21h36v11H6zM8 14v7M40 14v7', '#33081a', 1.6),
  flags: line('M5 4v30M43 4v30', '#1a66b8', 3) + line('M5 6q19 10 38 0', '#33081a', 1.6) + P('M9 8.5l7 1.7-4.5 7z', '#e0182d') + P('M17 10.4l7 .6-3.5 7.6z', '#ffb300') + P('M25 11l7-.8-3 7.8z', '#1a66b8') + P('M33 9.8l6.5-2-2 8z', '#1f8f4d')
}
/** Cor de cada tipo nos mapas. */
export const TONE = ['#ff2f3d', '#26262b', '#f0b429', '#ff2f3d', '#2f8bff', '#ff8b1e', '#25b364']
