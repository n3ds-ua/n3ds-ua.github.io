/* Перший екран: вибір гри, політ картриджа, хвиля кольору */
(() => {
const $ = s => document.querySelector(s), hero = $('#hero'), cv = $('#con'), frame = $('#frame'), box = $('#tiles'), t = $('#now-t'), a = $('#now-a'), wipe = $('#wipe'), bg = $('.stage-bg');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, phone = innerWidth <= 800, cover = i => `img/covers/${GAMES[i][1]}.webp`, tile = i => `img/tiles/${GAMES[i][1]}.webp`;
const tiles = [...box.querySelectorAll('[data-i]')], menu = [...Array(12).keys()]; tiles.forEach((e, i) => e.style.setProperty('--i', i));
const con = Console3DS(cv, frame, { yaw: phone ? -10 : -17, pitch: 6 }); let cur = 0, auto = 0, seen = true, busy = false;
if (!con) { cv.remove(); frame.append(Object.assign(new Image(), { src: 'img/console.webp', alt: 'Nintendo 3DS', style: 'width:100%;height:100%;object-fit:contain' })) }

con && con.tint(GAMES[0][2]);
const back = $('#back'), halo = $('.halo');
function colour(c, el, s) { const src = `img/back/${s}.webp`, done = () => { con && con.tint(c); hero.style.setProperty('--c', c); back.firstChild.src = src }; if (calm) return done(); wipe.firstChild.src = src; halo.getAnimations().forEach(x => x.cancel()); halo.animate([{ transform: 'scale(.55) rotate(0)', opacity: 1 }, { transform: 'scale(1.5) rotate(40deg)', opacity: 0 }], { duration: 1300, easing: 'cubic-bezier(.1,.7,.3,1)', delay: el ? 650 : 0 }); const h = hero.getBoundingClientRect(), f = (el || frame).getBoundingClientRect(), o = `${f.left + f.width / 2 - h.left}px ${f.top + f.height / 2 - h.top}px`;
  wipe.style.background = c; wipe.getAnimations().forEach(x => x.cancel()); const w = wipe.animate([{ clipPath: `circle(0 at ${o})` }, { clipPath: `circle(150% at ${o})` }], { duration: 950, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' }); /* хвилю прибираємо лише коли нове тло вже готове, інакше блимне старе */ w.onfinish = async () => { done(); try { await back.firstChild.decode() } catch {} requestAnimationFrame(() => requestAnimationFrame(() => w.cancel())) } }
async function pick(i, from) { if (i === cur || busy) return; busy = true; const g = GAMES[i]; tiles[cur].classList.remove('on'); cur = i; const n = tiles[i]; n.classList.add('on');
  if (!from) { /* автопоказ: тримаємо плитку в полі зору, сторінку не рухаємо */ const l = n.offsetLeft - box.offsetLeft; if (l < box.scrollLeft || l + n.offsetWidth > box.scrollLeft + box.clientWidth) box.scrollTo({ left: l - 40, behavior: calm ? 'auto' : 'smooth' }) }
  t.textContent = g[0]; t.classList.remove('flip'); void t.offsetWidth; t.classList.add('flip'); a.href = g[3]; a.setAttribute('aria-label', `Завантажити ${g[0]} українською`); colour(g[2], from ? n : null, g[1]);
  try { if (con) { con.select(menu.indexOf(i)); if (from) { const r = n.getBoundingClientRect(); n.classList.add('sent'); await con.insert(cover(i), r.left + r.width / 2, r.top + r.height / 2) } else await con.game(cover(i)) } } finally { n.classList.remove('sent'); busy = false } }
const stop = () => { clearInterval(auto); auto = 0 };
new IntersectionObserver(e => { seen = e[0].isIntersecting }).observe(hero);

if (con) { const ready = Promise.allSettled([con.menu(menu.map(tile), 0), con.game(cover(0))]); con.onTap(({ u, v }) => { stop(); window.playSound && playSound('click'); pick(menu[Math.min(3, u * 4 | 0) + Math.min(2, v * 3 | 0) * 4], true) }); con.onPress(() => { stop(); window.playSound && playSound('hover'); navigator.vibrate && navigator.vibrate(8) });
  if (calm) { con.settle(); ready.then(con.power) } else { /* вхід: закрита консоль прилітає, розкручується й відкривається */
    let o = 0; const s = con.st; s.open = 0; s.y = -9; s.turn = -250; s.rz = 16; const set = () => { const k = Math.min(1, Math.max(0, scrollY / hero.offsetHeight * 1.5 - .25)); s.open = o * (1 - k); if (o === 1) s.turn = -k * 30 }, back = (u, k = 1.1) => 1 + (k + 1) * (u - 1) ** 3 + k * (u - 1) ** 2;
    con.anim(1500, u => { const e = 1 - (1 - u) ** 4; s.y = -9 * (1 - back(u, .9)); s.turn = -250 * (1 - e); s.rz = 16 * (1 - e) }).then(con.settle); setTimeout(() => con.anim(1050, u => { o = back(u); if (u === 1) o = 1; set() }), 700); setTimeout(async () => { await ready; await con.power(); /* кнопки пробігають хвилею: видно, що живі */ ['X', 'A', 'B', 'Y', 'st', 'se', 'hm'].forEach((k, n) => setTimeout(() => { con.ctl[k].to = 1; setTimeout(() => con.release(k), 130) }, n * 95)) }, 1150); addEventListener('scroll', set, { passive: true }) } }

let drag = 0; box.addEventListener('pointerdown', e => { drag = 0; stop(); if (e.pointerType !== 'mouse') return; const sx = e.clientX, sl = box.scrollLeft, mv = m => { drag = Math.max(drag, Math.abs(m.clientX - sx)); box.scrollLeft = sl - m.clientX + sx }; addEventListener('pointermove', mv); addEventListener('pointerup', () => removeEventListener('pointermove', mv), { once: true }) });
box.addEventListener('dragstart', e => e.preventDefault());
box.addEventListener('click', e => { if (drag > 6) return e.preventDefault(); const n = e.target.closest('[data-i]'); if (!n) return; stop(); if (+n.dataset.i !== cur) { e.preventDefault(); pick(+n.dataset.i, true) } });
if (!calm) { auto = setInterval(() => seen && !document.hidden && scrollY < 200 && pick((cur + 1) % 12), 5200);
  if (matchMedia('(hover:hover)').matches) hero.addEventListener('pointermove', e => { bg.style.setProperty('--px', (e.clientX / innerWidth * 2 - 1).toFixed(2)); bg.style.setProperty('--py', (e.clientY / innerHeight * 2 - 1).toFixed(2)) }, { passive: true }) }
window.con3ds = con;
})();
