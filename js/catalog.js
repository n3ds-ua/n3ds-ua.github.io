/* Каталог: фільтр за консоллю, нахил коробок за курсором, поява рядами */
(() => {
const $$ = s => [...document.querySelectorAll(s)], grid = document.querySelector('.catalog .grid'), cards = [...grid.children], calm = matchMedia('(prefers-reduced-motion:reduce)').matches, mouse = matchMedia('(hover:hover)').matches;
const cols = () => getComputedStyle(grid).gridTemplateColumns.split(' ').length, order = () => { const c = cols(); let i = 0; cards.forEach(e => e.hidden || e.style.setProperty('--n', i++ % c)) }; order(); addEventListener('resize', order);
const shelf = document.querySelector('.shelf');
if (mouse && !calm) {
  document.querySelector('.subhead').addEventListener('pointermove', e => { shelf.style.setProperty('--px', (e.clientX / innerWidth * 2 - 1).toFixed(2)); shelf.style.setProperty('--py', (e.clientY / innerHeight * 2 - 1).toFixed(2)) }, { passive: true });
  cards.forEach(c => { const m = c.querySelector('.box3d'); if (!m) return; c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 2 - 1).toFixed(2)); c.style.setProperty('--my', ((e.clientY - r.top) / r.height * 2 - 1).toFixed(2)); c.classList.add('tilt') }, { passive: true }); c.addEventListener('pointerleave', () => c.classList.remove('tilt')) });
}
if (!grid.classList.contains('games-grid')) return;
const kind = t => /\(NDS\)| DS$/.test(t) ? 'DS' : /\(GBA\)/.test(t) ? 'GBA' : /\((GB|GBC|SNES|N64)\)| NES$/.test(t) ? 'Інші' : '3DS';
cards.forEach(c => c.dataset.k = kind(c.querySelector('h3').textContent.trim()));
const bar = document.createElement('div'), ink = document.createElement('span'); bar.className = 'chips'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Консоль'); bar.append(ink);
const mark = b => { ink.style.width = b.offsetWidth + 'px'; ink.style.transform = `translateX(${b.offsetLeft}px)` };
['Всі', '3DS', 'DS', 'GBA', 'Інші'].forEach((k, i) => { const n = i ? cards.filter(c => c.dataset.k === k).length : cards.length, b = document.createElement('button'); b.type = 'button'; b.innerHTML = `${k}<b>${n}</b>`; b.setAttribute('aria-pressed', !i);
  b.onclick = () => { bar.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); mark(b); window.playSound && playSound('hover');
    const go = () => { cards.forEach(c => { c.hidden = i > 0 && c.dataset.k !== k }); order() }; const top = grid.getBoundingClientRect().top; if (top < 0) scrollTo({ top: scrollY + top - 90, behavior: 'instant' });
    go(); if (!calm) cards.filter(c => !c.hidden).slice(0, 12).forEach((c, j) => c.animate([{ opacity: 0, transform: 'translateY(34px) scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 480, delay: j * 38, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'backwards' })) }; bar.append(b) });
grid.before(bar); const first = bar.querySelector('button'); mark(first); document.fonts && document.fonts.ready.then(() => mark(bar.querySelector('[aria-pressed=true]')));
})();
/* Обкладинка великим планом: вилітає з картки, її можна крутити пальцем */
(() => {
const cards = [...document.querySelectorAll('.catalog .card.game')]; if (!cards.length || !window.HTMLDialogElement) return;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, d = document.createElement('dialog'); d.className = 'zoom';
d.innerHTML = '<button type="button" class="btn x" aria-label="Закрити">✕</button><div class="stage"></div><div class="cap"><span></span><p class="more-t" tabindex="0"></p><a class="btn btn-main" target="_blank" rel="noopener">Завантажити</a></div>'; document.body.append(d);
const stage = d.querySelector('.stage'); let box, ry = 0, rx = 0, drag = null, moved = 0, from = null;
const put = () => box.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
const start = () => { const a = from.querySelector('.box3d').getBoundingClientRect(), b = stage.getBoundingClientRect(), w = box.offsetWidth; return `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / w})` };
function open(c) { from = c; stage.innerHTML = ''; box = c.querySelector('.box3d').cloneNode(true); const im = box.querySelector('img'); im.loading = 'eager'; im.draggable = false; stage.append(box); ry = rx = 0; box.style.transform = '';
  d.style.setProperty('--c', c.style.getPropertyValue('--c')); const l = c.querySelector('.btn-main'), a = d.querySelector('a'); d.querySelector('.cap span').textContent = c.querySelector('h3').textContent; const t = d.querySelector('.more-t'); t.textContent = c.querySelector('.desc').textContent; a.href = l.href; a.setAttribute('aria-label', l.getAttribute('aria-label'));
  d.showModal(); t.scrollTop = 0; document.documentElement.style.overflow = 'hidden'; window.playSound && playSound('folder'); if (!calm) box.animate([{ transform: start() + ' rotateY(0)' }, { transform: 'translate(0,0) scale(1) rotateY(360deg)' }], { duration: 850, easing: 'cubic-bezier(.2,.85,.25,1)' }) }
async function close() { if (!d.open || d.dataset.off) return; d.dataset.off = 1; if (!calm) await box.animate([{ transform: `translate(0,0) scale(1) rotateX(${rx}deg) rotateY(${ry}deg)` }, { transform: start() + ' rotateX(0) rotateY(0)', opacity: .4 }], { duration: 320, easing: 'cubic-bezier(.4,0,.7,.4)', fill: 'forwards' }).finished; d.close(); document.documentElement.style.overflow = ''; delete d.dataset.off }
cards.forEach(c => { const m = c.querySelector('.media'); m.setAttribute('role', 'button'); m.tabIndex = 0; m.setAttribute('aria-label', 'Збільшити обкладинку: ' + c.querySelector('h3').textContent);
  m.insertAdjacentHTML('beforeend', '<span class="zoomhint" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21M10.5 7.8v5.4M7.8 10.5h5.4"/></svg></span>');
  const ab = document.createElement('button'); ab.type = 'button'; ab.className = 'about'; ab.textContent = 'Опис гри'; ab.setAttribute('aria-label', 'Опис гри: ' + c.querySelector('h3').textContent); ab.onclick = () => open(c); c.querySelector('.acts').append(ab);
  m.onclick = () => open(c); m.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(c) } } });
stage.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, ry, rx }; moved = 0; stage.setPointerCapture(e.pointerId) });
stage.addEventListener('pointermove', e => { if (!drag) return; const x = e.clientX - drag.x, y = e.clientY - drag.y; moved = Math.max(moved, Math.hypot(x, y)); ry = drag.ry + x * .45; rx = Math.max(-35, Math.min(35, drag.rx - y * .25)); put() });
const up = () => { if (!drag) return; drag = null; if (moved < 6) return close(); /* м'яко повертаємо обличчям */ const a = box.style.transform; ry = Math.round(ry / 360) * 360; rx = 0; put(); if (!calm) box.animate([{ transform: a }, { transform: box.style.transform }], { duration: 700, easing: 'cubic-bezier(.2,1.3,.4,1)' }) };
stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
d.addEventListener('click', e => { if (e.target === d) close() }); d.querySelector('.x').onclick = close; d.addEventListener('cancel', e => { e.preventDefault(); close() });
})();
