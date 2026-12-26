/* New Nintendo 3DS на чистому WebGL: рельєф, м'які тіні, живі кнопки. Без бібліотек.
   Console3DS(canvas, frame) — canvas може бути більшим за frame, модель вписується у frame. */
function Console3DS(cv, frame, opt = {}) {
const gl = cv.getContext('webgl', { antialias: true, alpha: true, powerPreference: 'low-power' });
if (!gl) return null;
const { sin, cos, PI, min, max, abs, hypot } = Math, rad = PI / 180, clamp = (v, a, b) => min(b, max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(hover:none)').matches;
/* ---------- матриці ---------- */
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o };
const T = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
const RX = a => { const c = cos(a), s = sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]) };
const RY = a => { const c = cos(a), s = sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]) };
const RZ = a => { const c = cos(a), s = sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]) };
const chain = (...m) => m.reduce(mul);
/* ---------- геометрія ---------- */
function mesh(v, i) { const b = gl.createBuffer(), e = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(i), gl.STATIC_DRAW); return { b, e, n: i.length } }
/* видавлювання контуру з фасками; contour(inset) → [[x, y, nx, ny]…] */
function extrude(contour, w, h, d, bf, bb = bf) {
  const v = [], ix = [], B = 7, rings = [];
  for (let s = 0; s < 2; s++) for (let j = 0; j <= B; j++) { const f = (s ? j : B - j) / B * PI / 2, b = s ? bf : bb; rings.push([b * (1 - cos(f)), (s ? 1 : -1) * (d / 2 - b + b * sin(f)), cos(f), (s ? 1 : -1) * sin(f)]) }
  let N = 0;
  for (const [ins, z, nr, nz] of rings) { const c = contour(ins); N = c.length; for (const [x, y, nx, ny] of c) v.push(x, y, z, nx * nr, ny * nr, nz, x / w + .5, y / h + .5) }
  for (let q = 0; q < rings.length - 1; q++) for (let k = 0; k < N; k++) { const a = q * N + k, b = q * N + (k + 1) % N; ix.push(a, b, a + N, b, b + N, a + N) }
  for (const [q, s] of [[0, -1], [rings.length - 1, 1]]) { const c = v.length / 8; v.push(0, 0, s * d / 2, 0, 0, s, .5, .5); for (let k = 0; k < N; k++) { const a = q * N + k, b = q * N + (k + 1) % N; s > 0 ? ix.push(c, a, b) : ix.push(c, b, a) } }
  return mesh(v, ix);
}
const slab = (w, h, d, r, bf, bb, seg = 20) => { const R = r.length ? r : [r, r, r, r], q = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  return extrude(ins => q.flatMap(([sx, sy], c) => Array.from({ length: seg + 1 }, (_, k) => { const a = (c + k / seg) * PI / 2, x = cos(a), y = sin(a), e = max(R[c] - ins, 0), m = max(ins - R[c], 0); return [sx * (w / 2 - R[c] - m) + x * e, sy * (h / 2 - R[c] - m) + y * e, x, y] })), w, h, d, bf, bb) };
/* хрестовина одним тілом */
const plus = (L, a, d, r, rc, b) => extrude(ins => { const o = []; for (let q = 0; q < 4; q++) { const put = (x, y, nx, ny) => { const c = [1, 0, -1, 0][q], s = [0, 1, 0, -1][q]; o.push([x * c - y * s, x * s + y * c, nx * c - ny * s, nx * s + ny * c]) };
  for (const [cy, a0] of [[-a + r, -90], [a - r, 0]]) for (let k = 0; k <= 6; k++) { const t = (a0 + k * 15) * rad; put(L - r + cos(t) * (r - ins), cy + sin(t) * (r - ins), cos(t), sin(t)) }
  for (let k = 0; k <= 6; k++) { const t = (270 - k * 15) * rad; put(a + rc + cos(t) * (rc + ins), a + rc + sin(t) * (rc + ins), -cos(t), -sin(t)) } } return o }, L * 2, L * 2, d, b);
/* тіло обертання за профілем [r, z] знизу вгору */
function lathe(p, seg = 64) { const v = [], ix = [], R = max(...p.map(q => q[0])), n = p.length, nr = i => { const a = p[max(0, i - 1)], b = p[min(n - 1, i + 1)], x = b[1] - a[1], y = -(b[0] - a[0]), l = hypot(x, y) || 1; return [x / l, y / l] };
  p.forEach(([r, z], i) => { let [a, b] = nr(i); if (r === 0) { a = 0; b = 1 } for (let k = 0; k <= seg; k++) { const t = k / seg * 2 * PI, x = cos(t), y = sin(t); v.push(x * r, y * r, z, x * a, y * a, b, x * r / R / 2 + .5, y * r / R / 2 + .5) } });
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = i * (seg + 1) + k, b = a + seg + 1; ix.push(a, a + 1, b, a + 1, b + 1, b) } return mesh(v, ix) }
const arc = (cr, cz, r, a0, a1, n = 6) => Array.from({ length: n + 1 }, (_, k) => { const a = lerp(a0, a1, k / n) * rad; return [cr + cos(a) * r, cz + sin(a) * r] });
const dome = (R, h, e, up) => lathe([[R, -.12], [R, h - e], ...arc(R - e, h - e, e, 15, 75, 4), ...[.8, .6, .4, .2, 0].map(k => [(R - e) * k, h + up * (1 - k * k)])]);
const quad = (w, h) => mesh([-w / 2, -h / 2, 0, 0, 0, 1, 0, 0, w / 2, -h / 2, 0, 0, 0, 1, 1, 0, w / 2, h / 2, 0, 0, 0, 1, 1, 1, -w / 2, h / 2, 0, 0, 0, 1, 0, 1], [0, 1, 2, 0, 2, 3]);
/* ---------- шейдери ---------- */
const VS = `attribute vec3 p,n;attribute vec2 u;uniform mat4 M,P,L;varying vec3 vN,vW,vL,vS,vX,vY;varying vec2 vU;void main(){vec4 w=M*vec4(p,1.);vW=w.xyz;vL=n;mat3 m=mat3(M[0].xyz,M[1].xyz,M[2].xyz);vN=m*n;vX=m[0];vY=m[1];vU=u;vS=(L*w).xyz*.5+.5;gl_Position=P*w;}`;
const FS = `precision highp float;varying vec3 vN,vW,vL,vS,vX,vY;varying vec2 vU;uniform vec3 C,E,K,Ink,Bc;uniform float rough,time,mixv,on,asp0,asp1,fl,bump,texel,det,glow;uniform int mode;uniform sampler2D A,B,A2,B2,S,H;uniform vec2 tilt,ts;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec4 pack(float d){vec4 e=fract(d*vec4(1.,255.,65025.,16581375.));return e-e.yzww*vec4(1./255.,1./255.,1./255.,0.);}
float un(vec4 c){return dot(c,vec4(1.,1./255.,1./65025.,1./16581375.));}
/* м'яка тінь: 10 проб, повернутих шумом */
float shade(float nl){if(vS.x<0.||vS.y<0.||vS.x>1.||vS.y>1.)return 1.;float z=vS.z-.0009-texel*(1.8+5.*(1.-nl)),s=0.,a=fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)*6.283;
 for(int i=0;i<10;i++){float k=float(i),r=sqrt((k+.5)/10.)*texel*3.4,t=a+k*2.39996;s+=step(z,un(texture2D(S,vS.xy+r*vec2(cos(t),sin(t)))));}return s/10.;}
/* фотостудія: софтбокс угорі ліворуч, контрова смуга праворуч */
float win(vec3 r,vec3 d,vec2 sz,float s){vec3 z=normalize(d),x=normalize(cross(vec3(0.,1.,0.),z)),y=cross(z,x);float k=dot(r,z);if(k<=0.)return 0.;vec2 q=abs(vec2(dot(r,x),dot(r,y))/k)-sz;float e=.03+s*.9;return smoothstep(e,-e,max(q.x,q.y));}
float studio(vec3 r,float s){return win(r,vec3(-.45,.8,.5),vec2(.62,.34),s)*1.5+win(r,vec3(.95,.12,.32),vec2(.12,.7),s)*.9+smoothstep(-.5,1.,r.y)*.26;}
vec3 lit(vec3 base,vec3 N,vec3 V,float ao,float sh0){float nl=max(dot(N,K),0.),sh=mix(1.,shade(nl),sh0),nv=max(dot(N,V),0.);
 vec3 amb=mix(mix(vec3(.31),Bc,.1),vec3(.515,.52,.53),smoothstep(-1.,.9,N.y))*ao;amb+=.055*max(N.z,0.)*ao;float back=max(dot(N,normalize(vec3(.9,.05,.25))),0.);
 vec3 c=base*(amb+nl*sh*vec3(.565,.56,.545)+back*.10*ao);c*=mix(.72,1.,smoothstep(0.,.5,nv));
 float f=.04+.96*pow(1.-nv,5.)*(1.-rough)*(1.-rough);c+=studio(reflect(-V,N),rough*.55)*f*ao*(1.-rough*.45)*mix(.5,1.,sh);
 vec3 h=normalize(K+V);c+=pow(max(dot(N,h),0.),mix(260.,16.,rough))*(1.-rough)*.38*sh;return c;}
float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
/* екран гри: розмите тло далеко, обкладинка ближче */
vec3 scene(sampler2D bg,sampler2D fg,float asp,vec2 u,vec2 par,float t){vec2 b=(u-.5)*.8+.5+par*.1+.035*vec2(sin(t*.31),cos(t*.27));vec3 c=lin(texture2D(bg,b).rgb)*.78;vec2 q=(u-.5)*vec2(1.6667,1.);
 for(int i=0;i<4;i++){float k=float(i),s=.09+k*.045;vec2 o=vec2(sin(k*2.4+t*.13)*.66,fract(k*.37+t*.035)*1.7-.85)+par*(.05+k*.06);float a=t*.1+k,ca=cos(a),sa=sin(a);vec2 z=mat2(ca,-sa,sa,ca)*(q-o);c+=smoothstep(.006,-.006,abs(box(z,vec2(s),s*.3))-.004)*.2+smoothstep(.004,-.004,box(z,vec2(s),s*.3))*.045;}
 vec2 f=q+par*.17-vec2(0.,.013*sin(t*1.3));float a=sin(t*.8)*.22+par.x*.9;f.x/=cos(a);f/=1.+f.x*sin(a)*.55;vec2 hs=asp>1.55?vec2(.68,.68/asp):vec2(.42*asp,.42);
 c*=1.-.62*smoothstep(.13,-.05,box(q-vec2(.03,-.05)-par*.05,hs,.03));float sd=box(f,hs,.012);vec3 im=lin(texture2D(fg,f/hs*.5+.5).rgb);float sh=f.x*.8+f.y*.5-(fract(t*.16)*5.-2.);im+=exp(-sh*sh*38.)*.3;return mix(c,im,smoothstep(.004,-.004,sd));}
void main(){if(mode==9){gl_FragColor=pack(gl_FragCoord.z);return;}
 vec3 N=normalize(vN),V=normalize(E-vW),c;
 if(mode==0){vec3 base=lin(C);float ao=1.;if(det>.5&&vL.z>.9){vec4 d=texture2D(H,vU);vec2 e=1.2/ts;vec2 g=vec2(texture2D(H,vU-vec2(e.x,0.)).r-texture2D(H,vU+vec2(e.x,0.)).r,texture2D(H,vU-vec2(0.,e.y)).r-texture2D(H,vU+vec2(0.,e.y)).r)*bump;N=normalize(N+vX*g.x+vY*g.y);ao=d.g;base=mix(base,lin(Ink),d.b);}
  c=lit(base,N,V,ao,1.)+C*glow;}
 else if(mode==4){c=lit(lin(texture2D(A,vU).rgb),N,V,1.,1.);}
 else{if(mode==2){vec3 x=scene(A2,A,asp0,vU,tilt,time);if(mixv<1.){vec3 y=scene(B2,B,asp1,vU,tilt,time);x=mix(y,x,smoothstep(0.,1.,mixv*1.6-.6*vU.x));}c=x;}else c=lin(texture2D(A,vU).rgb)*.95;
  c=c*on+fl;vec2 q=(vU-.5)*vec2(1.6,1.);float ed=box(q,vec2(.8,.5),.01);c*=mix(1.,.55,smoothstep(-.035,0.,ed));c+=.004;
  float nv=max(dot(N,V),0.);c+=studio(reflect(-V,N),.03)*(.018+.5*pow(1.-nv,5.));}
 c=c/(1.+max(c-.78,0.)*.6);gl_FragColor=vec4(pow(c,vec3(.4545)),1.);}`;
const pr = gl.createProgram();
for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(h)); return null } gl.attachShader(pr, h) }
gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(pr)); return null } gl.useProgram(pr);
const at = ['p', 'n', 'u'].map(n => gl.getAttribLocation(pr, n)), U = {}; for (let i = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(pr, i).name; U[n] = gl.getUniformLocation(pr, n) }
['A', 'B', 'A2', 'B2', 'S', 'H'].forEach((n, i) => gl.uniform1i(U[n], i)); at.forEach(a => a >= 0 && gl.enableVertexAttribArray(a));
/* ---------- текстури ---------- */
const aniso = gl.getExtension('EXT_texture_filter_anisotropic'), bind = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t) };
function tex(src, t = gl.createTexture(), mip = true) { bind(0, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
  if (mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8) } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); return t }
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c };
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath() };
/* карта рельєфу: R — висота, G — затінення, B — фарба */
const relief = (w, h, draw, scale) => { const c = canvas(w, h, g => { g.fillStyle = 'rgb(128,255,0)'; g.fillRect(0, 0, w, h); if (scale) g.setTransform(...scale); const D = { g,
    up(path, wd, amt, n = 10) { g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgb(${amt / n | 0},0,0)`; for (let i = 0; i < n; i++) { path(i / n * wd); g.fill() } },
    down(path, wd, amt, n = 10) { g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${255 - amt / n | 0},255,255)`; for (let i = 0; i < n; i++) { path(i / n * wd); g.fill() } },
    ao(x, y, r0, r1, k) { g.globalCompositeOperation = 'multiply'; const q = g.createRadialGradient(x, y, r0, x, y, r1); q.addColorStop(0, `rgb(255,${255 * (1 - k) | 0},255)`); q.addColorStop(1, 'rgb(255,255,255)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r1, 0, 7); g.fill() },
    aoLine(x, y, w, h, k, up) { g.globalCompositeOperation = 'multiply'; const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(up ? 1 : 0, `rgb(255,${255 * (1 - k) | 0},255)`); q.addColorStop(up ? 0 : 1, 'rgb(255,255,255)'); g.fillStyle = q; g.fillRect(x, y, w, h) },
    ink(path) { g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgb(0,0,255)'; path(); g.fill() },
    engrave(f) { g.globalCompositeOperation = 'multiply'; g.fillStyle = g.strokeStyle = 'rgb(168,140,255)'; f(g) } }; draw(D) }); const t = tex(c); return { t, w, h } };
const circ = (g, x, y, r) => i => { g.beginPath(); g.arc(x, y, max(r - i, .001), 0, 7) };
const Y0 = .3, Y1 = 5.26, HH = Y1 - Y0, SC = [204.8, 0, 0, 1024 / HH, 1024, 0];
const FONT = '"Times New Roman",Georgia,serif';
/* розташування — за фото справжньої консолі */
const P = { pad: [-3.92, 1.5], dp: [-3.86, 3.3], X: [3.86, 1.5], A: [4.42, 2.06], B: [3.86, 2.62], Y: [3.3, 2.06], c: [3.08, .95], st: [3.2, 3.86], se: [3.2, 4.4], hm: [0, 4.76] };
const baseMap = relief(2048, 1024, D => { const g = D.g, y = d => d - Y0;
  D.aoLine(-5, 0, 10, .55, .5); D.up(i => rr(g, -2.72 + i, y(.1) + i, 5.44 - 2 * i, 4.98 - 2 * i, .3), .07, 70); D.ao(-2.72, 2.4, 0, .01, 0);
  D.down(i => rr(g, -2.56 + i, y(.52) + i, 5.12 - 2 * i, 3.9 - 2 * i, .1), .07, 60);
  D.down(circ(g, P.pad[0], y(P.pad[1]), .74), .1, 95); D.ao(P.pad[0], y(P.pad[1]), .5, .76, .72); D.g.globalCompositeOperation = 'multiply'; D.g.fillStyle = 'rgb(255,176,255)'; circ(g, P.pad[0], y(P.pad[1]), .66)(0); g.fill();
  for (const k of ['X', 'A', 'B', 'Y']) { D.down(circ(g, P[k][0], y(P[k][1]), .315), .045, 60); D.ao(P[k][0], y(P[k][1]), .25, .34, .6) }
  for (const k of ['st', 'se']) { D.down(circ(g, P[k][0], y(P[k][1]), .185), .04, 55); D.ao(P[k][0], y(P[k][1]), .13, .2, .5) }
  D.down(circ(g, P.c[0], y(P.c[1]), .285), .05, 80); D.ao(P.c[0], y(P.c[1]), .18, .31, .65);
  const cross = i => { const L = .74 - i, a = .285 - i, x = P.dp[0], q = y(P.dp[1]); g.beginPath(); [[-a, -L], [a, -L], [a, -a], [L, -a], [L, a], [a, a], [a, L], [-a, L], [-a, a], [-L, a], [-L, -a], [-a, -a]].forEach(([u, v], k) => k ? g.lineTo(x + u, q + v) : g.moveTo(x + u, q + v)); g.closePath() };
  D.down(cross, .05, 70); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(255,120,255)'; cross(.02); g.fill();
  D.down(i => rr(g, -.46 + i, y(4.76) - .24 + i, .92 - 2 * i, .48 - 2 * i, max(.24 - i, .01)), .04, 60); g.fillStyle = 'rgb(255,150,255)'; rr(g, -.43, y(4.76) - .21, .86, .42, .21); g.fill();
  D.engrave(g => { g.textBaseline = 'middle'; g.font = `700 .21px ${FONT}`; g.fillText('START', 3.46, y(3.87)); g.fillText('SELECT', 3.46, y(4.41)); g.font = `700 .13px ${FONT}`; g.fillText('MIC', 1.98, y(4.98)) });
  D.ink(() => circ(g, 2.12, y(5.12), .035)(0)) }, SC);
const lidMap = relief(2048, 1024, D => { const g = D.g, y = d => Y1 - d;
  D.aoLine(-5, HH - .5, 10, .5, .4, true); D.down(i => rr(g, -3.24 + i, y(4.45) + i, 6.48 - 2 * i, 4.04 - 2 * i, .16), .06, 62); D.up(i => rr(g, -3.12 + i, y(4.34) + i, 6.24 - 2 * i, 3.82 - 2 * i, .1), .04, 0);
  for (const s of [-1, 1]) for (const [a, b] of [[0, 0], [.29, 0], [-.29, 0], [0, .29], [0, -.29]]) { const x = s * 4.14 + a, q = y(3.02) + b; D.down(circ(g, x, q, .085), .04, 70); D.ink(() => circ(g, x, q, .06)(0)) }
  for (const x of [-2.06, 2.06]) { D.down(circ(g, x, y(4.86), .19), .04, 60); D.ao(x, y(4.86), .13, .21, .4) }
  D.down(circ(g, 0, y(4.86), .25), .05, 50); D.ao(0, y(4.86), .15, .27, .5); D.down(circ(g, .38, y(4.86), .13), .04, 50);
  D.engrave(g => { g.textBaseline = 'middle'; g.font = `700 .2px ${FONT}`; g.fillText('VOL', -4.52, y(1.78)); g.fillText('3D', 4.18, y(1.78)); g.font = `700 .15px ${FONT}`; g.fillText('OFF', 4.2, y(1.12)) }) }, SC);
const S1 = [128, 0, 0, 128, 128, 128];
const dpMap = relief(256, 256, D => { const g = D.g; D.down(circ(g, 0, 0, .3), .28, 60, 14); D.engrave(g => { g.lineWidth = .05; g.lineCap = 'butt'; for (let q = 0; q < 4; q++) { g.rotate(PI / 2); g.beginPath(); g.moveTo(.5, 0); g.lineTo(.84, 0); g.stroke() } }) }, S1);
const letter = t => relief(128, 128, D => { const g = D.g; g.font = '700 1.06px Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgb(0,0,255)'; g.fillText(t, 0, .07) }, [64, 0, 0, 64, 64, 64]);
const homeMap = relief(256, 128, D => { const g = D.g; D.engrave(g => { g.lineWidth = 7; g.lineJoin = 'round'; g.beginPath(); g.moveTo(98, 66); g.lineTo(128, 36); g.lineTo(158, 66); g.moveTo(107, 62); g.lineTo(107, 92); g.lineTo(121, 92); g.lineTo(121, 76); g.lineTo(135, 76); g.lineTo(135, 92); g.lineTo(149, 92); g.lineTo(149, 62); g.stroke() }) });
/* ---------- деталі ---------- */
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), SHELL = hex('#f1f1ef'), GREY = hex('#c2c4c9'), WHITE = hex('#f4f4f2');
const parts = [], add = (g, m, l, o = {}) => { const p = { g, m, l, c: SHELL, rough: .55, mode: 0, ...o }; if (typeof p.c === 'string') p.c = hex(p.c); parts.push(p); return p };
const D = .72, my = (Y0 + Y1) / 2;
add('base', slab(10, HH, D, [.1, .1, .66, .66], .15, .32), T(0, -my, -D / 2), { map: baseMap, bump: 9 });
add('base', slab(10.012, HH + .012, .035, [.1, .1, .66, .66], .012), T(0, -my, -D * .5), { c: '#8e8c88', rough: .7 });
add('lid', slab(10, HH, .52, [.66, .66, .1, .1], .13, .22), T(0, my, -.26), { map: lidMap, bump: 9 });
/* спинка: гладкі білі панелі, тонкий шов, дві зовнішні камери */
const backMap = relief(1024, 512, D => { const g = D.g; D.down(i => rr(g, 14 + i * 60, 14 + i * 60, 996 - i * 120, 484 - i * 120, 44), .1, 46) });
const underMap = relief(1024, 512, D => { const g = D.g; D.down(i => rr(g, 14 + i * 60, 14 + i * 60, 996 - i * 120, 484 - i * 120, 44), .1, 40); for (const x of [90, 934]) { D.down(circ(g, x, 440, 15), 4, 90); D.ao(x, 440, 4, 17, .55) } });
add('lid', slab(9.56, HH - .44, .08, [.5, .5, .14, .14], .035), chain(T(0, my, -.53), RY(PI)), { c: '#f5f5f4', rough: .3, map: backMap, bump: 3 });
add('base', slab(9.4, HH - .62, .06, [.12, .12, .5, .5], .025), chain(T(0, -my - .04, -D - .005), RY(PI)), { c: '#f0f0ee', rough: .5, map: underMap, bump: 3 });
for (const x of [-1.2, 1.2]) { const at0 = z => chain(T(x, 4.72, z), RY(PI)); add('lid', lathe([[.2, -.03], [.2, .01], ...arc(.185, .008, .015, 0, 90, 3), [.14, .02], [.13, .004], [0, .004]]), at0(-.575), { c: '#c9c8c5', rough: .25 }); add('lid', dome(.125, .008, .006, .02), at0(-.578), { c: '#0c0d12', rough: .06 }); add('lid', dome(.05, .02, .008, .01), at0(-.59), { c: '#1c2745', rough: .03 }) }
/* шарнір */
const barrel = l => lathe([[0, -l / 2], ...arc(.33, -l / 2 + .045, .045, -90, 0, 5), ...arc(.33, l / 2 - .045, .045, 0, 90, 5), [0, l / 2]], 64), hz = -.02, ax = x => chain(T(x, 0, hz), RY(PI / 2));
/* вісь шарніра лежить у площині стику: кришка обертається навколо власної трубки */
const PIN = '#55555a', cap = '#cfcfcd';
add('lid', barrel(7.72), ax(0), { rough: .45 }); add('lid', slab(7.6, .34, .5, .06, .03), T(0, .3, -.27));
for (const s of [-1, 1]) { add('base', barrel(1.0), ax(s * 4.45), { rough: .45 }); add('base', slab(.92, .4, .6, .06, .03), T(s * 4.45, -.3, -.3));
  add('base', lathe([[.3, -.1], [.3, .1], [0, .1]], 24), chain(T(s * 3.9 - .0, 0, hz), RY(s * PI / 2)), { c: PIN, rough: .4 });
  /* торець: заглушка осі */ add('base', lathe([[.2, -.02], [.2, .012], ...arc(.18, .0, .02, 0, 90, 3), [.12, .02], [.1, .004], [0, .004]], 28), chain(T(s * 4.945, 0, hz), RY(s * PI / 2)), { c: cap, rough: .5 }) }
const led = add('base', slab(.15, .15, .05, .035, .015), chain(T(0, 0, hz), RX(-24 * rad), T(4.45, 0, .365)), { c: '#101113', rough: .2 });
/* екрани */
add('lid', slab(6.13, 3.74, .05, .07, .02), T(0, 2.43, -.008), { c: '#060608', rough: .3 }); const s1 = add('lid', quad(5.97, 3.58), T(0, 2.43, .0185), { mode: 2 });
add('base', slab(4.95, 3.74, .05, .07, .02), T(0, -2.47, -.008), { c: '#060608', rough: .3 }); const s2 = add('base', quad(4.79, 3.58), T(0, -2.47, .0185), { mode: 3 });
/* камера, гумові ніжки */
add('lid', lathe([[.2, -.05], [.2, .01], ...arc(.18, .01, .02, 0, 90, 3), [.13, .02], [.12, 0], [0, 0]]), T(0, 4.86, .0), { c: '#141519', rough: .3 }); add('lid', dome(.105, .012, .01, .03), T(0, 4.86, 0), { c: '#1a2238', rough: .04 }); add('lid', dome(.035, .03, .01, .012), T(0, 4.86, .012), { c: '#05060a', rough: .02 });
add('lid', dome(.085, .012, .008, .012), T(.38, 4.86, 0), { c: '#0c0d11', rough: .08 }); for (const x of [-2.06, 2.06]) add('lid', dome(.14, .05, .02, .02), T(x, 4.86, 0), { c: '#dededc', rough: .75 });
for (const x of [-5.03, 5.03]) add('lid', slab(.14, .42, .2, .05, .03), T(x, 1.85, -.2), { c: '#dadad8' });
/* передній торець: картридж, стилус, навушники, живлення */
const fr = (x, z = -D / 2) => chain(T(x, -Y1, z), RX(PI / 2));
add('base', slab(2.66, .15, .03, .04, .008), chain(T(-2.6, -Y1, -.3), RX(PI / 2)), { c: '#4a4a4d', rough: .9 }); add('base', slab(1.0, .26, .06, .13, .02), fr(.0, -.38), { c: '#dadad8' });
add('base', lathe([[.13, -.02], [.13, .02], [.075, .025], [.07, -.02], [0, -.02]]), fr(1.35, -.37), { c: '#2a2b2f', rough: .4 }); add('base', dome(.13, .03, .015, .01), fr(3.3, -.37), { c: '#e4e4e2', rough: .4 });
for (const [x, c, k] of [[2.72, '#3aa8f0', .55], [3.86, '#f0d63a', .35]]) add('base', dome(.04, .008, .004, .006), T(x, -5.1, 0), { c, glow: k }); add('base', slab(.09, .09, .02, .015, .006), T(3.29, -5.1, 0), { c: '#2a2b2f' });
for (const s of [-1, 1]) add('base', slab(1.7, .3, .3, [.12, .12, .1, .1], .06), T(s * 3.95, -.36, -.52), { c: '#e2e2e0', rough: .35 });
/* ---------- керування ---------- */
const ctl = {}, at3 = ([x, y], z = 0) => T(x, -y, z), near = (k, r) => (x, y) => hypot(x - P[k][0], y + P[k][1]) < r;
const mk = (id, hit, depth, kind = 'btn') => ctl[id] = { id, hit, depth, kind, p: 0, v: 0, to: 0, x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0 };
mk('pad', near('pad', .7), .02, 'stick'); mk('dp', (x, y) => { const a = abs(x - P.dp[0]), b = abs(y + P.dp[1]); return min(a, b) < .32 && max(a, b) < .8 }, .03, 'tilt');
for (const k of ['X', 'A', 'B', 'Y']) mk(k, near(k, .33), .115); for (const k of ['st', 'se']) mk(k, near(k, .27), .07); mk('c', near('c', .3), .02, 'stick'); mk('hm', (x, y) => abs(x) < .52 && abs(y + 4.76) < .3, .05);
const padP = [[.3, -.1], [.3, .04], [.62, .07], ...arc(.655, .135, .065, -70, 75, 7), ...[.6, .57, .54].map((r, i) => [r, .185 - i * .012]), ...[.5, .4, .3, .2, .1, 0].map(r => [r, .15 - .012 * (1 - r * r * 4)])].map(([r, z]) => [r * .745, z]);
add('base', lathe(padP, 56), at3(P.pad), { c: GREY, rough: .5, ctl: ctl.pad });
add('base', plus(.68, .235, .3, .075, .05, .055), at3(P.dp, .0), { c: WHITE, rough: .42, map: dpMap, bump: 5, ctl: ctl.dp });
for (const [k, c, i] of [['X', '#2c55b4', '#a9c0ee'], ['A', '#d9303e', '#ffb3b8'], ['B', '#dba62c', '#fff0b8'], ['Y', '#1c8c60', '#a8e4c8']]) add('base', dome(.272, .15, .035, .035), at3(P[k]), { c, rough: .24, map: letter(k), ink: hex(i), bump: 0, ctl: ctl[k] });
for (const k of ['st', 'se']) add('base', dome(.15, .07, .025, .025), at3(P[k]), { c: WHITE, rough: .4, ctl: ctl[k] });
add('base', lathe([[.235, -.1], [.235, .05], ...arc(.175, .05, .06, 0, 80, 6), [.15, .115], [.1, .124], [.05, .13], [0, .132]]), at3(P.c), { c: '#a4a6ac', rough: .75, ctl: ctl.c });
add('base', slab(.84, .4, .12, .2, .035), at3(P.hm, -.005), { c: WHITE, rough: .4, map: homeMap, bump: 4, ctl: ctl.hm });
/* картридж 3DS: 33 × 35 × 3,8 мм, виступ праворуч угорі, етикетка в заглибині, контакти ззаду */
const CW = 2.32, CH = 2.46, CD = .27, LW = 2.02, LH = 1.78, LY = -.12, PLA = hex('#e4e4e2');
const cartMap = relief(512, 512, D => { const g = D.g, X = x => (x / CW + .5) * 512, Y = y => (.5 - y / CH) * 512, kx = 512 / CW, ky = 512 / CH, pk = i => rr(g, X(-LW / 2 - .045) + i, Y(LY + LH / 2 + .045) + i, (LW + .09) * kx - 2 * i, (LH + .09) * ky - 2 * i, 26);
  D.down(pk, 8, 95); D.g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(255,190,255)'; pk(3); g.fill();
  D.engrave(g => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 31px "M PLUS Rounded 1c",Arial,sans-serif'; if ('letterSpacing' in g) g.letterSpacing = '3px'; g.fillText('NINTENDO 3DS', 256, Y(.99)); g.beginPath(); g.moveTo(256, Y(-1.18)); g.lineTo(243, Y(-1.18) - 13); g.lineTo(269, Y(-1.18) - 13); g.fill() }) });
const cartBack = relief(256, 256, D => { const g = D.g; D.down(i => rr(g, 26 + i, 26 + i, 204 - 2 * i, 128 - 2 * i, 12), 6, 60); D.engrave(g => { g.textAlign = 'center'; g.font = '700 17px Arial,sans-serif'; g.fillText('CTR', 128, 96) }) });
const label = { m: slab(LW, LH, .02, .1, .006), mode: 4, rough: .22, l: T(0, LY, CD / 2 - .004) };
const cart = [{ m: slab(CW, CH, CD, .1, .035), c: PLA, rough: .5, mode: 0, map: cartMap, bump: 7, l: T(0, 0, 0) }, label,
  { m: slab(.3, .4, CD - .004, .06, .035), c: PLA, rough: .5, mode: 0, l: T(CW / 2 - .04, .86, 0) },
  { m: slab(CW - .1, CH - .1, .012, .08, .004), c: PLA, rough: .5, mode: 0, map: cartBack, bump: 6, l: chain(T(0, 0, -CD / 2), RY(PI)) },
  { m: slab(1.86, .46, .02, .04, .006), c: hex('#2d5b43'), rough: .5, mode: 0, l: T(0, -.92, -CD / 2 - .002) },
  ...Array.from({ length: 17 }, (_, i) => ({ m: null, c: hex('#d9b45a'), rough: .22, mode: 0, l: T((i - 8) * .105, -.92, -CD / 2 - .012) }))];
const pin = slab(.066, .36, .012, .012, .003); cart.forEach(p => p.m || (p.m = pin));
/* ---------- тіні ---------- */
const SM = touch ? 1024 : 2048, sT = gl.createTexture(), fb = gl.createFramebuffer(), rb = gl.createRenderbuffer(); bind(4, sT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SM, SM, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sT, 0); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, SM, SM); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
const norm = v => { const l = hypot(...v); return v.map(x => x / l) }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], K = norm([-.42, .78, .62]), kx = norm(cr([0, 1, 0], K)), ky = cr(K, kx), q = 1 / 7.6, qz = 1 / 11;
const LM = new Float32Array([kx[0] * q, ky[0] * q, -K[0] * qz, 0, kx[1] * q, ky[1] * q, -K[1] * qz, 0, kx[2] * q, ky[2] * q, -K[2] * qz, 0, 0, 0, 0, 1]), ID = T(0, 0, 0);
gl.uniform3fv(U.K, K); gl.uniform1f(U.texel, 1 / SM); gl.uniformMatrix4fv(U.L, false, LM);
/* ---------- стан і малювання ---------- */
const st = { yaw: opt.yaw ?? -17, pitch: opt.pitch ?? 6, open: 1, x: 0, y: 0, rz: 0, turn: 0, tx: 0, ty: 0, gx: 0, gy: 0, spin: 0, vs: 0, mix: 1, on: 0, flash: 0, bump: 0, cart: null, t: 0 };
const blank = tex(canvas(4, 4, g => { g.fillStyle = '#20242c'; g.fillRect(0, 0, 4, 4) })); let cur = { a: blank, bg: blank, asp: 1.1 }, prev = cur, low = blank, mb = null, ml = null, PF = null, cam = [0, 0, 30], fr0 = null, cartT = blank;
/* якщо відеокарта не встигає, спершу малюємо кожен другий кадр: чіткість важливіша */
let q3 = 1, slow = 0, cnt = 0, half = false, odd = 0; const pace = ms => { if (ms > 90) return; slow += ms; if (++cnt === 40) { if (!wide) { bad = slow / cnt > 23 ? bad + 1 : 0; if (bad > 1) { bad = 0; if (!half) half = true; else if (q3 > .8) q3 -= .1 } } slow = cnt = 0 } };
/* на весь екран полотно розгортається лише на час польоту; решту часу воно трохи більше за консоль */
let wide = true, bad = 0, box0 = '';
function place() { const h = cv.offsetParent.getBoundingClientRect(), f = frame.getBoundingClientRect(), mx = f.width * .07, my = f.height * .05, l = wide ? 0 : max(0, f.left - h.left - mx), t = wide ? 0 : max(0, f.top - h.top - my), w = wide ? h.width : min(h.width - l, f.width + mx * 2), k = wide ? h.height : min(h.height - t, f.height + my * 2), key = [l, t, w, k].map(Math.round).join(); if (key !== box0) { box0 = key; Object.assign(cv.style, { left: l + 'px', top: t + 'px', width: w + 'px', height: k + 'px', right: 'auto', bottom: 'auto' }) } }
function size() { place(); const b = cv.getBoundingClientRect(), f = frame.getBoundingClientRect(); if (!b.width || !f.width) return false; const r = min(clamp(devicePixelRatio || 1, touch ? 1 : 1.5, 2), Math.sqrt((wide ? 2.4e6 : 3.6e6) / (b.width * b.height))) * q3; const W = Math.round(b.width * r), H = Math.round(b.height * r); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
  const k = 1 / Math.tan(11 * rad), asp = f.width / f.height, dist = max(5.7 * k / asp, 5.6 * k) * (opt.zoom || 1) + 2.4, n = dist - 14 > 2 ? dist - 14 : 2, fa = dist + 24; cam = [0, 0, dist]; fr0 = { asp, k, dist };
  const pm = mul(new Float32Array([k / asp, 0, 0, 0, 0, k, 0, 0, 0, 0, -(fa + n) / (fa - n), -1, 0, 0, -2 * fa * n / (fa - n), 0]), T(0, 0, -dist)), sx = f.width / b.width, sy = f.height / b.height, ox = ((f.left + f.width / 2) - (b.left + b.width / 2)) / b.width * 2, oy = -((f.top + f.height / 2) - (b.top + b.height / 2)) / b.height * 2;
  PF = mul(new Float32Array([sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, 1, 0, ox, oy, 0, 1]), pm); return true }
function one(p, M, sh) { if (sh && p.mode > 1 && p.mode < 4) return; gl.uniformMatrix4fv(U.M, false, M); gl.uniform1i(U.mode, sh ? 9 : p.mode);
  if (!sh) { gl.uniform1f(U.rough, p.rough); if (p.mode === 0) { gl.uniform3fv(U.C, p.c); gl.uniform1f(U.glow, p.glow || 0); gl.uniform1f(U.det, p.map ? 1 : 0); if (p.map) { bind(5, p.map.t); gl.uniform2f(U.ts, p.map.w, p.map.h); gl.uniform1f(U.bump, p.bump); gl.uniform3fv(U.Ink, p.ink || [.03, .03, .035]) } } else if (p.mode === 4) bind(0, p.t);
    else if (p === s1) { bind(0, cur.a); bind(1, prev.a); bind(2, cur.bg); bind(3, prev.bg); gl.uniform1f(U.asp0, cur.asp); gl.uniform1f(U.asp1, prev.asp); gl.uniform1f(U.mixv, st.mix); gl.uniform1f(U.on, st.on); gl.uniform1f(U.fl, st.flash) } else { bind(0, low); gl.uniform1f(U.on, st.on); gl.uniform1f(U.fl, 0) } }
  gl.bindBuffer(gl.ARRAY_BUFFER, p.m.b); gl.vertexAttribPointer(at[0], 3, gl.FLOAT, false, 32, 0); if (at[1] >= 0) gl.vertexAttribPointer(at[1], 3, gl.FLOAT, false, 32, 12); if (at[2] >= 0) gl.vertexAttribPointer(at[2], 2, gl.FLOAT, false, 32, 24); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.m.e); gl.drawElements(gl.TRIANGLES, p.m.n, gl.UNSIGNED_SHORT, 0) }
const BT = 40, PIV = .12;
const local = p => { const c = p.ctl; if (!c) return p.l; let m = mul(T(c.kind === 'stick' ? c.x : 0, c.kind === 'stick' ? c.y : 0, -c.depth * c.p), p.l); if (c.kind === 'tilt') m = mul(m, mul(RX(-c.y * .13), RY(c.x * .13))); else if (c.kind === 'stick') m = mul(m, mul(RX(-c.y * .5), RY(c.x * .5))); return m };
function draw() { if (!size()) return; gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.uniform3fv(U.Bc, bounce);
  const yw = st.yaw + st.tx * 13 + st.spin + st.turn, root = chain(T(st.x, -.55 + st.y + sin(st.t * .9) * .07 - st.bump * .2, 0), RZ(st.rz * rad), RX((st.pitch + st.ty * 6 + st.bump * 3) * rad), RY(yw * rad));
  mb = mul(root, RX(-BT * rad)); ml = mul(root, RX(lerp(180 - BT + 1, -6, st.open) * rad));
  gl.uniform3fv(U.E, cam); gl.uniform1f(U.time, st.t); gl.uniform2f(U.tilt, sin(yw * rad) * .75, st.ty * .25); led.glow = st.on > .5 ? .25 + .25 * sin(st.t * 2.2) : 0; led.c = st.on > .5 ? hex('#2fd06c') : hex('#101113');
  const list = parts.map(p => [p, mul(p.g === 'base' ? mb : ml, local(p))]); if (st.cart) { label.t = cartT; for (const p of cart) list.push([p, mul(st.cart, p.l)]) }
  bind(4, blank); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, SM, SM); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(U.P, false, LM); for (const [p, m] of list) one(p, m, 1);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); bind(4, sT); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(U.P, false, PF); for (const [p, m] of list) one(p, m, 0) }
/* ---------- цикл: працює, лише коли консоль видно ---------- */
let seen = true, raf = 0, last = 0, tasks = [], drag = null, moved = 0;
const anim = (ms, f) => new Promise(r => { if (calm) { f(1); draw(); return r() } tasks.push({ t: 0, ms, f, r }); go() });
function springs(dt) { const h = dt / 1000; for (const k in ctl) { const c = ctl[k]; for (const [a, v, t, s, d] of [['p', 'v', 'to', 900, 34], ['x', 'vx', 'tx', 520, 22], ['y', 'vy', 'ty', 520, 22]]) { c[v] += ((c[t] - c[a]) * s - c[v] * d) * h; c[a] += c[v] * h } if (c.kind === 'btn') c.p = max(c.p, -.12) } }
let beat = 0;
function tick(now) { raf = 0; if (beat && st.t > 1) pace(now - beat); beat = now; if (half && !wide && !held.size && !drag && (odd ^= 1)) return go(); const dt = min(48, now - (last || now)); last = now; st.t += dt / 1000; const k = 1 - .93 ** (dt / 16.7); for (let n = 0; n < 4; n++) springs(dt / 4);
  if (touch) { st.gx = sin(st.t * .55) * .7; st.gy = sin(st.t * .4) * .4 } st.tx += (st.gx - st.tx) * k; st.ty += (st.gy - st.ty) * k;
  if (!drag) { st.spin += st.vs * dt / 16.7; st.vs *= .95 ** (dt / 16.7); st.spin = ((st.spin + 180) % 360 + 360) % 360 - 180; if (abs(st.vs) < 1.2) st.spin -= st.spin * k * .55 }
  tasks = tasks.filter(q => { q.t += dt; const u = min(1, q.t / q.ms); q.f(u); if (u === 1) q.r(); return u < 1 }); draw(); if (seen && !document.hidden) go(); else last = beat = 0 }
const go = () => { if (!raf && seen && !calm) raf = requestAnimationFrame(tick) };
new IntersectionObserver(e => { seen = e[0].isIntersecting; calm ? draw() : go() }).observe(cv); document.addEventListener('visibilitychange', go); addEventListener('resize', draw);
if (!touch) addEventListener('pointermove', e => { st.gx = e.clientX / innerWidth * 2 - 1; st.gy = e.clientY / innerHeight * 2 - 1 }, { passive: true });
/* ---------- дотики ---------- */
const toLocal = (M, v, pt) => { const d = pt ? [v[0] - M[12], v[1] - M[13], v[2] - M[14]] : v; return [0, 1, 2].map(i => d[0] * M[i * 4] + d[1] * M[i * 4 + 1] + d[2] * M[i * 4 + 2]) };
const ray = (x, y) => { const f = frame.getBoundingClientRect(); return [((x - f.left) / f.width * 2 - 1) * fr0.asp / fr0.k, (1 - (y - f.top) / f.height * 2) / fr0.k, -1] };
function spot(e, z) { if (!mb) return null; const a = toLocal(mb, cam, 1), b = toLocal(mb, ray(e.clientX, e.clientY)); if (b[2] >= 0 || st.open < .6) return null; const t = (z - a[2]) / b[2]; return [a[0] + b[0] * t, a[1] + b[1] * t] }
function hit(e) { const p = spot(e, .1); if (!p) return null; for (const k in ctl) if (ctl[k].hit(...p)) return { ctl: ctl[k], p }; const s = spot(e, .02), u = s[0] / 4.79 + .5, v = .5 - (s[1] + 2.47) / 3.58; return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? { u, v } : null }
const held = new Map(), taps = [], presses = [];
const steer = (c, p) => { const dx = p[0] - P[c.id][0], dy = p[1] + P[c.id][1], l = hypot(dx, dy) || 1, m = c.id === 'pad' ? .15 : c.id === 'c' ? .045 : 1; if (c.kind === 'tilt') { const h = abs(dx) > abs(dy); c.tx = l < .18 ? 0 : h ? Math.sign(dx) : 0; c.ty = l < .18 ? 0 : h ? 0 : Math.sign(dy) } else if (c.kind === 'stick') { const g = min(l, c.id === 'pad' ? .6 : .2) / (c.id === 'pad' ? .6 : .2) * m; c.tx = dx / l * g; c.ty = dy / l * g } };
const press = (c, p) => { c.to = 1; if (p) steer(c, p); presses.forEach(f => f(c.id)); if (calm) { c.p = 1; c.x = c.tx; c.y = c.ty; draw() } go() }, release = c => { c.to = c.tx = c.ty = 0; if (calm) { c.p = c.x = c.y = 0; draw() } go() };
frame.addEventListener('pointerdown', e => { const h = hit(e); try { frame.setPointerCapture(e.pointerId) } catch {} if (h && h.ctl) { held.set(e.pointerId, h.ctl); return press(h.ctl, h.p) } if (!drag) { drag = { id: e.pointerId, x: e.clientX, s: st.spin }; moved = 0 } });
frame.addEventListener('pointermove', e => { const c = held.get(e.pointerId); if (c) { const p = spot(e, .1); if (p) { steer(c, p); if (calm) { c.x = c.tx; c.y = c.ty; draw() } } return } if (!drag) { if (!touch) frame.style.cursor = hit(e) ? 'pointer' : 'grab'; return } if (drag.id !== e.pointerId) return; const d = e.clientX - drag.x; moved = max(moved, abs(d)); st.vs = e.movementX * .35; st.spin = drag.s + d * .5; if (calm) draw() });
const end = e => { const c = held.get(e.pointerId); if (c) { held.delete(e.pointerId); setTimeout(() => release(c), 70); return } if (drag && drag.id === e.pointerId) { if (e.type === 'pointerup' && moved < 6) { st.vs = 0; const h = hit(e); if (h && 'u' in h) taps.forEach(f => f(h)) } drag = null } };
frame.addEventListener('pointerup', end); frame.addEventListener('pointercancel', end);
/* стіки не гортають сторінку */
frame.addEventListener('touchstart', e => { const h = hit(e.changedTouches[0]); if (h && h.ctl) e.preventDefault() }, { passive: false });
/* ---------- гра на екрані ---------- */
const load = s => new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); let n = 0; i.onerror = () => n++ < 3 ? setTimeout(() => i.src = s + '?' + n, 250 * n) : j(); i.src = (window.TEX && TEX[s]) || s }), made = new Map();
/* етикетка: беремо сам малюнок без білого корінця коробки й без розтягування */
function sticker(im) { const W = im.width, H = im.height, white = x => { try { const d = canvas(1, 16, g => g.drawImage(im, x, H * .1, W * .04, H * .8, 0, 0, 1, 16)).getContext('2d').getImageData(0, 0, 1, 16).data; let n = 0; for (let i = 0; i < 64; i += 4) if (min(d[i], d[i + 1], d[i + 2]) > 205) n++; return n } catch { return 0 } };
  const box = W / H > .95 && W / H < 1.2, L = box ? white(W * .015) : 0, R = box ? white(W * .95) : 0; let x0 = 0, x1 = W; if (max(L, R) > 8) { if (R >= L) x1 = W * .885; else x0 = W * .125 }
  const a = LW / LH, sw = min(x1 - x0, H * a), sh = sw / a; return tex(canvas(512, 512, g => { g.imageSmoothingQuality = 'high'; g.drawImage(im, x0 + (x1 - x0 - sw) / 2, (H - sh) * .3, sw, sh, 0, 0, 512, 512) })) }
async function art(src) { if (made.has(src)) { const v = made.get(src); made.delete(src); made.set(src, v); return v } const im = await load(src), a = tex(canvas(1024, 1024, g => { g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, 1024, 1024) })), s = canvas(8, 8, g => g.drawImage(im, im.width * .1, im.height * .1, im.width * .8, im.height * .8, 0, 0, 8, 8)), bg = tex(canvas(64, 64, g => { g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, 64, 64) }), undefined, false), v = { a, bg, asp: im.width / im.height, im };
  made.set(src, v); if (made.size > 8) for (const [k, o] of made) if (o !== cur && o !== prev && o !== v) { gl.deleteTexture(o.a); gl.deleteTexture(o.bg); o.l && gl.deleteTexture(o.l); made.delete(k); break } return v }
const io = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; let ticket = 0;
/* де на екрані деталь (для підказок і перевірок) */
const where = id => { const M = mul(PF, mb), x = P[id][0], y = -P[id][1], z = .1, w = M[3] * x + M[7] * y + M[11] * z + M[15], b = cv.getBoundingClientRect(); return [b.left + ((M[0] * x + M[4] * y + M[8] * z + M[12]) / w * .5 + .5) * b.width, b.top + (.5 - (M[1] * x + M[5] * y + M[9] * z + M[13]) / w * .5) * b.height] };
let bounce = [.3, .3, .3];
const api = { st, where, ctl, tint: c => { bounce = hex(c).map(v => .12 + .5 * v ** 2.2) }, anim, draw, press: id => press(ctl[id]), release: id => release(ctl[id]), onTap: f => taps.push(f), onPress: f => presses.push(f),
  async game(src) { const id = ++ticket, v = await art(src); if (id !== ticket) return; prev = cur; cur = v; if (prev.a === blank) { st.mix = 1; return } st.on = 1; st.mix = 0; return anim(700, u => { if (id === ticket) st.mix = u }) },
  settle: () => { wide = false }, power: () => anim(900, u => { st.on = min(1, u * 1.5); st.flash = max(0, sin(min(1, u * 1.5) * PI)) * .55 }),
  /* картридж вилітає з плитки (координати екрана) і заходить у передній торець */
  async insert(src, sx, sy) { if (calm) return api.game(src); const id = ++ticket, v = await art(src); if (id !== ticket) return; cartT = v.l || (v.l = sticker(v.im)); wide = true; draw(); const r = ray(sx, sy), z = 1.2, a = toLocal(mb, [r[0] * (cam[2] - z), r[1] * (cam[2] - z), z], 1), H = [-2.6, -7.0, -.2], Z = -.31;
    await anim(1350, u => { if (id !== ticket) return; const f = io(min(1, u / .6)), g = io(clamp((u - .66) / .34, 0, 1)), arcz = sin(f * PI) * 1.1, x = lerp(a[0], H[0], f), y = lerp(lerp(a[1], H[1], f), -3.9, g), zz = lerp(lerp(a[2], H[2], f) + arcz, Z, min(1, g * 3)); const s = lerp(.8, 1, min(1, f * 3)), S = new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1]);
      st.cart = chain(mb, T(x, y, zz), RY((1 - f) * 360 * rad), RX((1 - f) * 40 * rad), S); st.on = min(st.on, 1 - clamp((u - .3) * 4, 0, 1)) });
    if (id !== ticket) return; st.cart = null; wide = false; prev = cur = v; st.mix = 1; anim(480, u => st.bump = sin(u * PI * 2) * (1 - u) * .6); return api.power() },
  async menu(items, sel) { api._m = await Promise.all(items.map(i => load(i).catch(() => null))); api.select(sel) },
  select(sel) { if (!api._m) return; low = tex(canvas(1024, 1024, (g, w, h) => { g.scale(1, 4 / 3); h = 768; const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#fbfcfd'); q.addColorStop(1, '#dfe5ea'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(43,52,64,.07)'; g.lineWidth = 2; for (let i = 0; i < w; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.moveTo(0, i); g.lineTo(w, i); g.stroke() }
    api._m.slice(0, 12).forEach((m, i) => { const s = 206, x = 54 + (i % 4) * 237, y = 42 + (i / 4 | 0) * 237; g.save(); g.shadowColor = 'rgba(20,30,50,.35)'; g.shadowBlur = 14; g.shadowOffsetY = 5; g.fillStyle = '#fff'; rr(g, x, y, s, s, 36); g.fill(); g.restore(); g.save(); rr(g, x + 9, y + 9, s - 18, s - 18, 28); g.clip(); if (m) g.drawImage(m, x + 9, y + 9, s - 18, s - 18); g.restore(); if (i === sel) { g.strokeStyle = '#19c3ec'; g.lineWidth = 14; rr(g, x - 9, y - 9, s + 18, s + 18, 44); g.stroke() } }) }), low === blank ? undefined : low); if (calm) draw() } };
go(); return api }
