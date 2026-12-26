/* Спільна логіка: звуки 3DS, теми, пасхалка, згортання описів, кнопки прокрутки */
(() => {
const base = new URL('..', document.currentScript.src).href, root = document.documentElement, $ = s => document.querySelector(s);
const store = { get(k, s = localStorage) { try { return s.getItem(k) } catch { return null } }, set(k, v, s = localStorage) { try { s.setItem(k, v) } catch {} } };

// звуки вантажаться лише після першого дотику
const files = { hover: 'SE_CTR_HOME_ICON_TOUCH', click: 'SE_CTR_MYMENU_DECIDE', folder: 'SE_CTR_HOME_OPEN_FOLDER' }, snd = {};
let ready = false;
addEventListener('pointerdown', () => { if (ready) return; ready = true; for (const k in files) { snd[k] = new Audio(`${base}assets/sounds/${files[k]}.wav`); snd[k].volume = .6 } }, { once: true, capture: true });
const play = window.playSound = k => { if (ready && snd[k]) { snd[k].currentTime = 0; snd[k].play().catch(() => {}) } };
document.addEventListener('click', e => { const b = e.target.closest('.btn,a'); if (b) play(b.matches('#theme-toggle,.theme-c') || /\.html$/.test(b.getAttribute('href') || '') ? 'folder' : 'click') });
if (matchMedia('(hover:hover)').matches) document.querySelectorAll('.card,.header-logo').forEach(c => c.addEventListener('mouseenter', () => play('hover')));

// тема
const tb = $('#theme-toggle');
const label = () => { const t = root.dataset.theme; tb.textContent = t === 'dark' ? 'Світла тема' : t === 'light' ? 'Темна тема' : 'Темна / Світла' };
const setTheme = t => { root.dataset.theme = t; store.set('theme', t); label() };
if (tb) { label(); tb.addEventListener('click', () => setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark')) }

// пасхалка: 10 кліків по логотипу
const T = [['magenta', '#ff0055', 'Рожевий'], ['lime', '#6fa800', 'Лайм'], ['green', '#00a84b', 'Зелений'], ['skyblue', '#0099cc', 'Небесний'], ['purple', '#b000ff', 'Фіолетовий'], ['orange', '#ff6a00', 'Помаранч']];
function secret(party) {
  store.set('secretThemesUnlocked', 'true', sessionStorage);
  if ($('.secret')) return;
  const w = document.createElement('div'); w.className = 'secret';
  T.forEach(([n, c, l]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn theme-c'; b.title = l; b.setAttribute('aria-label', 'Тема: ' + l); b.style.setProperty('--k', c); b.onclick = () => setTheme(n); w.append(b) });
  document.body.append(w);
  if (party && !matchMedia('(prefers-reduced-motion:reduce)').matches) for (let i = 0; i < 60; i++) {
    const d = document.createElement('i'), a = Math.random() * 6.28, v = 80 + Math.random() * 260, s = 6 + Math.random() * 8;
    d.style.cssText = `position:fixed;z-index:99;left:50%;top:50%;width:${s}px;height:${s}px;background:${T[i % 6][1]};pointer-events:none;border-radius:${i % 2 ? '50%' : '2px'}`;
    document.body.append(d);
    d.animate([{ opacity: 1 }, { transform: `translate(${Math.cos(a) * v}px,${Math.sin(a) * v - 120}px) rotate(${v * 2}deg)`, opacity: 0 }], { duration: 1000 + v * 4, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => d.remove();
  }
}
let n = 0, nt; const logo = $('.header-logo');
if (logo) logo.addEventListener('click', () => { clearTimeout(nt); nt = setTimeout(() => n = 0, 1500); if (++n === 10) { n = 0; secret(true) } });
if (store.get('secretThemesUnlocked', sessionStorage) === 'true') secret(false);

// «Читати далі» — лише там, де текст справді не вліз
if (innerWidth < 720) document.querySelectorAll('.featured').forEach(g => g.classList.add('clampable'));
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; io.unobserve(e.target);
  e.target.classList.add('in');
  const p = e.target.querySelector('.desc');
  if (p && p.scrollHeight > p.clientHeight + 4) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'readmore'; b.textContent = 'Читати далі';
    b.onclick = () => { b.textContent = p.classList.toggle('open') ? 'Згорнути' : 'Читати далі' }; p.after(b);
  }
}), { rootMargin: '0px 0px 6% 0px' });
document.querySelectorAll('.card').forEach(c => io.observe(c));

// прокрутка
const g = $('#scroll-to-guides'), up = $('#scroll-to-top');
if (g) g.onclick = () => $('#guides-section').scrollIntoView();
up.onclick = () => scrollTo({ top: 0 });
const fl = () => { const y = scrollY > 250; up.classList.toggle('off', !y); if (g) g.classList.toggle('off', y) };
addEventListener('scroll', fl, { passive: true }); fl();
})();
