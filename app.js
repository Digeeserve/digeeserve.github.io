(() => {
'use strict';
/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '₹' + Number(n).toLocaleString('en-IN');
const offPct = p => (p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (_) {} },
  sget(k) { try { return sessionStorage.getItem(k); } catch (_) { return null; } },
  sset(k, v) { try { sessionStorage.setItem(k, v); } catch (_) {} }
};
const FALLBACK = { storeName: 'Digeeserve', tagline: '', whatsapp: '917028773261', deliveryTowns: ['Basavakalyan', 'Humnabad'], showIntro: true,
  introVideo: 'intro.mp4', introPoster: 'intro-poster.jpg', offerHeadline: '80% OFF', offerSub: '', gifts: [], scratchPrize: '85% OFF',
  thankYouTitle: 'Thank you!', thankYouMessage: '', iitTitle: "IITian's Corner", iitTagline: '', founderTitle: '', founderText: '', footerNote: '' };
let S = FALLBACK, P = [], cur = null, curSize = '', curImg = 0, iitFilter = 'all';
const GIFT_ICONS = ['🛡️', '📱', '🔌', '🧷', '🎧', '🧼', '📌', '🔍', '🩺', '🔁', '✨', '🎀'];
const joinTowns = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' & ' + a[a.length - 1] : (a[0] || '');

let introOn = false, overlays = 0;
const syncLock = () => document.body.classList.toggle('lock', introOn || overlays > 0);

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600);
}

/* ---------- boot ---------- */
async function boot() {
  try {
    const r = await fetch('db.json?v=' + Date.now(), { cache: 'no-store' });
    const d = await r.json();
    S = Object.assign({}, FALLBACK, d.settings); P = d.products || [];
  } catch (_) { toast('Could not load the shop. Please refresh.'); }
  applySettings(); renderAll(); makeBubbles(); initScratch(); wire(); startIntro(); onScroll(); route();
  if (!('IntersectionObserver' in window)) $$('.reveal').forEach(e => e.classList.add('in'));
}

function applySettings() {
  document.title = S.storeName + ' | Second-hand iPhones';
  $$('#brandName,#introName,#footName').forEach(e => e.textContent = S.storeName);
  $('#introTag').textContent = S.tagline;
  $('#offerHeadline').textContent = S.offerHeadline;
  $('#offerSub').textContent = S.offerSub;
  $('#giftCount').textContent = S.gifts.length || 10;
  $('#giftCount2').textContent = S.gifts.length || 10;
  $('#prizeText').textContent = S.scratchPrize;
  $('#iitTitle').textContent = S.iitTitle;
  $('#iitTagline').textContent = S.iitTagline;
  $('#founderTitle').textContent = S.founderTitle;
  $('#founderText').textContent = S.founderText;
  $('#townList').textContent = joinTowns(S.deliveryTowns);
  $('#footerNote').textContent = S.footerNote;
  $('#yr').textContent = new Date().getFullYear();
  const wa = t => 'https://wa.me/' + S.whatsapp + '?text=' + encodeURIComponent(t);
  $('#topWa').href = wa('Hi ' + S.storeName + '! I want to know about your phones.');
  $('#footWa').href = wa('Hi ' + S.storeName + '! I have a question.');
  $('#sellWa').href = wa('Hi ' + S.storeName + '! I want to sell my phone.');
  const mq = $('#giftMarquee');
  mq.textContent = '';
  S.gifts.concat(S.gifts).forEach((g, i) => { const s = document.createElement('span'); s.textContent = GIFT_ICONS[i % GIFT_ICONS.length] + ' ' + g; mq.appendChild(s); });
  const gl = $('#gifts'); gl.textContent = '';
  S.gifts.forEach((g, i) => {
    const d = document.createElement('div'); d.className = 'gift reveal'; d.style.setProperty('--d', (i % 5) * 70 + 'ms');
    const ic = document.createElement('i'); ic.textContent = GIFT_ICONS[i % GIFT_ICONS.length];
    d.append(ic, document.createTextNode(g)); gl.appendChild(d);
  });
}

/* ---------- product lists ---------- */
function cardHtml(p, i) {
  const o = offPct(p), img = p.images[0] || 'bag.png';
  const catName = p.category === 'jacket' ? 'Jacket' : p.category === 'tshirt' ? 'T-shirt' : '';
  const chips = p.type === 'phone'
    ? [p.storage, p.condition, p.battery ? '🔋 ' + p.battery + '%' : '']
    : [catName, p.sizes.length ? p.sizes[0] + '–' + p.sizes[p.sizes.length - 1] : '', p.color];
  return `<article class="card reveal ${p.inStock ? '' : 'sold'}" style="--d:${(i % 4) * 80}ms" tabindex="0" role="button" data-id="${esc(p.id)}" aria-label="${esc(p.name)}, ${money(p.price)}">
    <div class="ph"><img loading="lazy" src="${esc(img)}" alt="${esc(p.name)}">${o ? `<span class="badge-off">${o}% OFF</span>` : ''}${p.inStock ? '' : '<span class="sold-tag">SOLD</span>'}</div>
    <div class="cb"><h3>${esc(p.name)}</h3><p class="chips">${chips.filter(Boolean).map(c => `<span>${esc(c)}</span>`).join('')}</p>
    <div class="price"><b>${money(p.price)}</b>${p.mrp > p.price ? `<s>${money(p.mrp)}</s>` : ''}</div><span class="view">${p.inStock ? 'View deal →' : 'Sold out'}</span></div></article>`;
}
function renderAll() { renderPhones(); renderIit(); }
function renderPhones() {
  const list = P.filter(p => p.type === 'phone');
  $('#phoneGrid').innerHTML = list.length ? list.map(cardHtml).join('') : '<div class="empty">New iPhones are being added. Check back very soon or chat with us on WhatsApp!</div>';
  observeReveal();
}
function renderIit() {
  const list = P.filter(p => p.type === 'iit' && (iitFilter === 'all' || p.category === iitFilter));
  $('#iitGrid').innerHTML = list.length ? list.map(cardHtml).join('') : '<div class="empty">New IIT t-shirts and jackets are landing soon!</div>';
  observeReveal();
}
let io;
function observeReveal() {
  if (!('IntersectionObserver' in window)) { $$('.reveal').forEach(e => e.classList.add('in')); return; }
  io = io || new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12, rootMargin: '0px 0px -6% 0px' });
  $$('.reveal:not(.in)').forEach(e => io.observe(e));
}

/* ---------- intro video ---------- */
function startIntro() {
  const intro = $('#intro'), v = $('#introVideo');
  const skip = !S.showIntro || !S.introVideo || store.sget('mm_intro') || location.hash.startsWith('#/p/');
  if (skip) { intro.remove(); finishIntro(true); return; }
  introOn = true; syncLock();
  let done = false;
  const end = () => {
    if (done) return; done = true; store.sset('mm_intro', '1');
    intro.classList.add('leaving');
    setTimeout(() => { intro.remove(); finishIntro(); }, reduce ? 50 : 1150);
    setTimeout(() => document.body.classList.add('ready'), reduce ? 0 : 500);
  };
  if (S.introPoster) v.poster = S.introPoster;
  v.src = S.introVideo;
  v.addEventListener('timeupdate', () => {
    if (v.duration) $('#introBar').style.width = (v.currentTime / v.duration * 100) + '%';
    if (v.currentTime > Math.min(3, (v.duration || 6) * .4)) intro.classList.add('titled');
  });
  v.addEventListener('ended', () => setTimeout(end, 450));
  v.addEventListener('error', end);
  $('#introSkip').addEventListener('click', end);
  $('#introSound').addEventListener('click', e => { v.muted = !v.muted; e.currentTarget.textContent = v.muted ? '🔇' : '🔊'; e.currentTarget.setAttribute('aria-label', v.muted ? 'Turn sound on' : 'Turn sound off'); if (v.paused) v.play().catch(() => {}); });
  const tap = $('#introTap');
  tap.addEventListener('click', () => { tap.hidden = true; v.play().catch(end); });
  const p = v.play(); if (p && p.catch) p.catch(() => { tap.hidden = false; });
  setTimeout(end, 30000);
}
function finishIntro(instant) {
  introOn = false; syncLock();
  document.body.classList.remove('intro-on');
  if (instant) document.body.classList.add('ready');
  observeReveal(); onScroll();
}

/* ---------- decorative bubbles ---------- */
function makeBubbles() {
  if (reduce) return;
  const c = $('#heroBubbles');
  for (let i = 0; i < 16; i++) {
    const s = document.createElement('span'), z = 10 + Math.random() * 46;
    s.style.cssText = `width:${z}px;height:${z}px;left:${Math.random() * 100}%;animation-duration:${9 + Math.random() * 12}s;animation-delay:${-Math.random() * 18}s;--sx:${(Math.random() - .5) * 90}px;opacity:${.35 + Math.random() * .5}`;
    c.appendChild(s);
  }
}

/* ---------- confetti ---------- */
const cf = $('#confetti'), cx = cf.getContext('2d');
let parts = [], cfRaf = 0;
function confetti(x, y, n = 130) {
  if (reduce) return;
  cf.width = innerWidth; cf.height = innerHeight;
  const colors = ['#ffc94a', '#ff6a5c', '#ff3d9a', '#19c39a', '#2146c7', '#ffffff'];
  for (let i = 0; i < n; i++) parts.push({ x, y, vx: (Math.random() - .5) * 15, vy: -Math.random() * 15 - 3, s: 5 + Math.random() * 8, r: Math.random() * 6, vr: (Math.random() - .5) * .5, c: colors[i % colors.length], round: Math.random() > .6 });
  if (!cfRaf) cfRaf = requestAnimationFrame(cfLoop);
}
function cfLoop() {
  cx.clearRect(0, 0, cf.width, cf.height);
  parts = parts.filter(p => p.y < cf.height + 30 && p.x > -40 && p.x < cf.width + 40);
  for (const p of parts) {
    p.vy += .34; p.vx *= .992; p.x += p.vx; p.y += p.vy; p.r += p.vr;
    cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.fillStyle = p.c;
    if (p.round) { cx.beginPath(); cx.arc(0, 0, p.s / 2, 0, 7); cx.fill(); } else cx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
    cx.restore();
  }
  cfRaf = parts.length ? requestAnimationFrame(cfLoop) : 0;
  if (!cfRaf) cx.clearRect(0, 0, cf.width, cf.height);
}

/* ---------- scratch card ---------- */
function getCoupon() { return store.get('mm_coupon') || ''; }
function makeCoupon() {
  const digits = (String(S.scratchPrize).match(/\d+/) || ['85'])[0];
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const b = new Uint8Array(4); crypto.getRandomValues(b);
  const code = (String(S.storeName).replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'SHP') + digits + '-' + [...b].map(x => a[x % a.length]).join('');
  store.set('mm_coupon', code); return code;
}
function initScratch() {
  const cv = $('#scratchCanvas'), box = $('#scratch'), ctx = cv.getContext('2d');
  const dpr = Math.min(2, devicePixelRatio || 1);
  let drawing = false, done = false, moves = 0, last = null;
  const W = cv.width = Math.round(360 * dpr), H = cv.height = Math.round(360 * 1.1 / 2 * dpr);
  function paint() {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#d9dee6'); g.addColorStop(.3, '#f7f9fc'); g.addColorStop(.55, '#b8c0cc'); g.addColorStop(.8, '#eef1f6'); g.addColorStop(1, '#aab3c0');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = .22; ctx.strokeStyle = '#fff'; ctx.lineWidth = 6 * dpr;
    for (let x = -H; x < W + H; x += 26 * dpr) { ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + H, 0); ctx.stroke(); }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#5b6574'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `800 ${26 * dpr}px Unbounded, Outfit, sans-serif`; ctx.fillText('SCRATCH & WIN', W / 2, H / 2 - 8 * dpr);
    ctx.font = `600 ${15 * dpr}px Outfit, sans-serif`; ctx.fillText('✨ drag to reveal your surprise ✨', W / 2, H / 2 + 26 * dpr);
  }
  const reveal = (instant) => {
    done = true; cv.classList.add('gone');
    let code = getCoupon() || makeCoupon();
    const m = $('#scratchMsg'); m.textContent = '';
    const b = document.createElement('b'); b.textContent = '🎉 Congratulations! You won ' + S.scratchPrize;
    const t = document.createTextNode('Your code is ');
    const c = document.createElement('code'); c.textContent = code;
    const t2 = document.createElement('div'); t2.textContent = 'It is added to your WhatsApp order automatically.'; t2.style.cssText = 'font-weight:500;margin-top:.4em;opacity:.8';
    m.append(b, t, c, t2);
    if (!instant) { const r = box.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + r.height / 2, 170); }
  };
  if (getCoupon()) { paint(); reveal(true); return; }
  paint();
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  const scratchAt = (x, y) => {
    ctx.globalCompositeOperation = 'destination-out'; ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = 38 * dpr;
    ctx.beginPath(); ctx.moveTo(last ? last[0] : x, last ? last[1] : y); ctx.lineTo(x + .01, y); ctx.stroke(); last = [x, y];
  };
  const check = () => {
    const d = ctx.getImageData(0, 0, W, H).data; let clear = 0, n = 0;
    for (let i = 3; i < d.length; i += 40) { n++; if (d[i] < 40) clear++; }
    if (clear / n > .4) reveal(false);
  };
  cv.addEventListener('pointerdown', e => { if (done) return; drawing = true; last = null; cv.setPointerCapture(e.pointerId); const [x, y] = pos(e); scratchAt(x, y); box.classList.remove('hint'); e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!drawing || done) return; const [x, y] = pos(e); scratchAt(x, y); if (++moves % 10 === 0) check(); });
  const up = () => { if (!drawing) return; drawing = false; if (!done) check(); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting && !done) { box.classList.add('hint'); o.disconnect(); } }, { threshold: .7 }).observe(box);
}

/* ---------- scrolling: hero curtain, dots, theme ---------- */
const hero = $('#home'), topbar = $('#topbar'), dots = $$('.dot');
let tick = false, activeIdx = -1;
function onScroll() {
  if (tick) return; tick = true;
  requestAnimationFrame(() => {
    tick = false;
    const y = scrollY, vh = innerHeight;
    if (!reduce) hero.style.setProperty('--p', Math.min(1, Math.max(0, y / vh)).toFixed(3));
    topbar.classList.toggle('solid', y > 40);
    const line = vh * .45, top = id => $(id).getBoundingClientRect().top;
    let idx = 0; if (top('#iphones') < line) idx = 1; if (top('#iit') < line) idx = 2;
    if (idx !== activeIdx) {
      activeIdx = idx; dots.forEach((d, i) => d.classList.toggle('active', i === idx));
      const nd = $('#dots'); nd.classList.add('peek'); clearTimeout(onScroll.t); onScroll.t = setTimeout(() => nd.classList.remove('peek'), 1600);
    }
    document.body.dataset.theme = (top('#surprise') < line && top('#iphones') >= line) ? 'cream' : 'dark';
  });
}
function goTo(t) {
  if (t === 'home') return scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  const el = $('#' + t); if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

/* ---------- product detail ---------- */
let lastFocus = null;
function openOverlay(el) { if (el.id === 'detail') lastFocus = document.activeElement; el.hidden = false; overlays++; syncLock(); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('open'))); }
function closeOverlay(el, cb) { el.classList.remove('open'); overlays = Math.max(0, overlays - 1); syncLock(); setTimeout(() => { el.hidden = true; if (cb) cb(); }, reduce ? 0 : 520); }

function fillDetail(p) {
  cur = p; curSize = ''; curImg = 0;
  const catName = p.category === 'jacket' ? 'IIT jacket' : p.category === 'tshirt' ? 'IIT t-shirt' : 'IIT merch';
  $('#dKind').textContent = p.type === 'phone' ? 'Second-hand iPhone' : catName;
  $('#dName').textContent = p.name + (p.type === 'phone' && p.storage ? ' · ' + p.storage : '');
  $('#dPrice').textContent = money(p.price);
  const o = offPct(p);
  $('#dMrp').textContent = p.mrp > p.price ? money(p.mrp) : ''; $('#dMrp').hidden = !(p.mrp > p.price);
  $('#dSave').textContent = o ? o + '% OFF' : ''; $('#dSave').hidden = !o;
  $('#dOff').textContent = o + '% OFF'; $('#dOff').hidden = !o;
  $('#dSold').hidden = p.inStock;
  const specs = p.type === 'phone'
    ? [['Storage', p.storage], ['Colour', p.color], ['Condition', p.condition], ['Battery health', p.battery ? p.battery + '%' : '']]
    : [['Colour', p.color], ['Type', p.category === 'jacket' ? 'Jacket' : p.category === 'tshirt' ? 'T-shirt' : 'Merch'], ['Condition', p.condition]];
  const sl = $('#dSpecs'); sl.textContent = '';
  specs.filter(s => s[1]).forEach(([k, v]) => { const li = document.createElement('li'); const sm = document.createElement('small'); sm.textContent = k; const b = document.createElement('b'); b.textContent = v; li.append(sm, b); sl.appendChild(li); });
  $('#dDesc').textContent = p.description || '';
  const hl = $('#dHigh'); hl.textContent = ''; p.highlights.forEach(h => { const li = document.createElement('li'); li.textContent = h; hl.appendChild(li); });
  const gb = $('#dGifts');
  if (p.type === 'phone' && S.gifts.length) { gb.hidden = false; gb.textContent = ''; const b = document.createElement('b'); b.textContent = '🎁 ' + S.gifts.length + ' assured gifts included'; const pp = document.createElement('p'); pp.textContent = S.gifts.join(' • '); gb.append(b, pp); } else gb.hidden = true;
  $('#dDeliver').textContent = '🚚 Delivery available only in ' + joinTowns(S.deliveryTowns) + '.';
  const sw = $('#dSizeWrap'), sz = $('#dSizes'); sz.textContent = '';
  if (p.type === 'iit' && p.sizes.length) {
    sw.hidden = false;
    p.sizes.forEach(s => { const b = document.createElement('button'); b.type = 'button'; b.textContent = s; b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', () => { curSize = s; $$('button', sz).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); }); sz.appendChild(b); });
  } else sw.hidden = true;
  const ob = $('#dOrder'); ob.disabled = !p.inStock; ob.textContent = p.inStock ? '🛍️ Order Now' : 'Sold out';
  const th = $('#dThumbs'); th.textContent = '';
  const imgs = p.images.length ? p.images : ['bag.png'];
  imgs.forEach((src, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Photo ' + (i + 1)); const im = document.createElement('img'); im.src = src; im.alt = ''; b.appendChild(im); b.addEventListener('click', () => setImg(i)); th.appendChild(b); });
  th.hidden = imgs.length < 2;
  setImg(0, true);
  $('#detail .panel').scrollTop = 0;
}
function setImg(i, instant) {
  const imgs = cur.images.length ? cur.images : ['bag.png'];
  curImg = (i + imgs.length) % imgs.length;
  const m = $('#dMain'); $('#dMainWrap').classList.remove('zoom');
  const apply = () => { m.src = imgs[curImg]; m.alt = cur.name + ' photo ' + (curImg + 1); m.classList.remove('swap'); };
  if (instant || reduce) apply(); else { m.classList.add('swap'); setTimeout(apply, 180); }
  $$('#dThumbs button').forEach((b, k) => b.classList.toggle('on', k === curImg));
}
function showDetail(id, push) {
  const p = P.find(x => x.id === id); if (!p) return;
  fillDetail(p);
  const d = $('#detail');
  if (d.hidden) openOverlay(d);
  if (push) history.pushState({ p: id }, '', '#/p/' + id);
}
function hideDetail() {
  const d = $('#detail'); if (d.hidden) return;
  closeOverlay(d, () => { if (lastFocus && lastFocus.focus) lastFocus.focus(); });
}
function route() {
  const m = location.hash.match(/^#\/p\/([\w-]+)$/);
  if (m) showDetail(m[1], false); else { hideCheckout(true); hideDetail(); }
}
function closeDetailUser() {
  if (/^#\/p\//.test(location.hash)) { if (history.state && history.state.p) history.back(); else { history.replaceState(null, '', location.pathname); route(); } } else hideDetail();
}

/* ---------- checkout ---------- */
function openCheckout() {
  if (!cur || !cur.inStock) return;
  if (cur.type === 'iit' && cur.sizes.length && !curSize) {
    const s = $('#dSizes'); s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake'); toast('Please choose a size first'); return;
  }
  $('#coItem').textContent = cur.name + (curSize ? ' • Size ' + curSize : '') + ' — ' + money(cur.price);
  const ts = $('#fTown'); ts.textContent = '';
  const ph = document.createElement('option'); ph.value = ''; ph.textContent = 'Select your town'; ts.appendChild(ph);
  S.deliveryTowns.forEach(t => { const o = document.createElement('option'); o.value = t; o.textContent = t; ts.appendChild(o); });
  $('#coNote').textContent = '🚚 We deliver only in ' + joinTowns(S.deliveryTowns) + '.';
  $('#fName').value = store.get('mm_name') || ''; $('#fMobile').value = store.get('mm_mobile') || ''; $('#fAddress').value = store.get('mm_addr') || '';
  const tw = store.get('mm_town'); if (tw && S.deliveryTowns.includes(tw)) ts.value = tw;
  $('#coErr').textContent = ''; $$('#orderForm .invalid').forEach(x => x.classList.remove('invalid'));
  $('#placeBtn').disabled = false;
  const m = $('#checkout'); if (m.hidden) openOverlay(m);
  setTimeout(() => $('#fName').focus({ preventScroll: true }), 350);
}
function hideCheckout(silent) {
  const m = $('#checkout'); if (m.hidden) return;
  if (silent) { m.classList.remove('open'); m.hidden = true; overlays = Math.max(0, overlays - 1); syncLock(); } else closeOverlay(m);
}
async function placeOrder(e) {
  e.preventDefault();
  const err = $('#coErr'), btn = $('#placeBtn');
  const name = $('#fName').value.trim(), town = $('#fTown').value, address = $('#fAddress').value.trim();
  let mobile = $('#fMobile').value.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
  $$('#orderForm .invalid').forEach(x => x.classList.remove('invalid'));
  const bad = (el, msg) => { el.classList.add('invalid'); el.focus(); err.textContent = msg; };
  if (name.length < 2) return bad($('#fName'), 'Please enter your name.');
  if (!/^[6-9]\d{9}$/.test(mobile)) return bad($('#fMobile'), 'Please enter a valid 10-digit mobile number.');
  if (!town) return bad($('#fTown'), 'Please select your delivery town (' + joinTowns(S.deliveryTowns) + ').');
  if (address.length < 5) return bad($('#fAddress'), 'Please enter your full delivery address.');
  err.textContent = ''; btn.disabled = true;
  store.set('mm_name', name); store.set('mm_mobile', mobile); store.set('mm_town', town); store.set('mm_addr', address);
  let res;
  try { res = buildOrder(name, mobile, town, address); } catch (e) { res = { ok: false, error: e.message || 'Something went wrong.' }; }
  if (!res.ok) { err.textContent = res.error || 'Something went wrong.'; btn.disabled = false; return; }
  bagAnimation(btn, res.waUrl);
}


function buildOrder(name, mobile, town, address) {
  const p = cur, inr = n => Number(n).toLocaleString('en-IN');
  if (!p || !p.inStock) throw new Error('Sorry, this item is already sold.');
  if ($('#hp').value) return { ok: true, waUrl: 'https://wa.me/' };
  if (!S.deliveryTowns.includes(town)) throw new Error('Sorry, we deliver only in ' + joinTowns(S.deliveryTowns) + '.');
  const coupon = /^[A-Z0-9\-]{4,20}$/.test(getCoupon()) ? getCoupon() : '';
  const id = 'MM' + Date.now().toString(36).toUpperCase().slice(-5);
  const lines = [
    '*New Order - ' + S.storeName + '*', 'Order ID: ' + id, '',
    '*Item:* ' + p.name + (p.storage ? ' ' + p.storage : '') + (p.color ? ' (' + p.color + ')' : ''),
    p.type === 'phone' ? 'Condition: ' + (p.condition || '-') + (p.battery ? '  |  Battery health: ' + p.battery + '%' : '') : (curSize ? 'Size: ' + curSize : ''),
    '*Price:* Rs. ' + inr(p.price) + (p.mrp > p.price ? ' (MRP Rs. ' + inr(p.mrp) + ')' : ''),
    p.type === 'phone' && S.gifts.length ? 'Gifts: ' + S.gifts.length + ' assured gifts included' : '',
    coupon ? 'Scratch card: ' + S.scratchPrize + ' (code ' + coupon + ')' : '',
    '', '*Name:* ' + name, '*Mobile:* ' + mobile, '*Town:* ' + town, '*Address:* ' + address,
    '', 'Item link: ' + location.origin + location.pathname + '#/p/' + p.id
  ];
  const text = lines.join('\n').replace(/\n{3,}/g, '\n\n');
  return { ok: true, orderId: id, waUrl: 'https://wa.me/' + S.whatsapp + '?text=' + encodeURIComponent(text) };
}

/* ---------- bag + phone + thank you ---------- */
const play = (el, kf, opt) => { const a = el.animate(kf, Object.assign({ fill: 'forwards' }, opt)); return a.finished.catch(() => {}); };
async function bagAnimation(btn, waUrl) {
  const fx = $('#fx'), bag = $('#fxBag'), ph = $('#fxPhone'), card = $('#thanks');
  const vw = innerWidth, vh = innerHeight;
  const br = btn.getBoundingClientRect(), bcx = br.left + br.width / 2, bcy = br.top + br.height / 2;
  const mr = $('#dMain').getBoundingClientRect();
  $('#thTitle').textContent = S.thankYouTitle; $('#thMsg').textContent = S.thankYouMessage;
  $('#thGo').href = waUrl;
  [bag, ph].forEach(e => e.getAnimations().forEach(a => a.cancel()));
  card.classList.remove('show'); $('#thBar').style.cssText = '';
  ph.src = $('#dMain').src; ph.style.visibility = 'hidden';
  fx.hidden = false; fx.classList.remove('on'); void fx.offsetWidth; fx.classList.add('on');
  overlays++; syncLock();
  hideCheckout(true);

  const bw = Math.min(230, vw * .52), bh = bw * 437 / 399;
  bag.style.width = bw + 'px'; bag.style.height = bh + 'px';
  const X0 = vw / 2 - bw / 2, Y0 = vh * .54 - bh / 2;
  const pw = bw * .5; ph.style.width = ph.style.height = pw + 'px';
  const px = X0 + bw * .42 - pw / 2, py = Y0 - pw * .95;
  const ms = Math.min(mr.width, mr.height, 320), mcx = mr.left + mr.width / 2, mcy = mr.top + mr.height / 2;
  const T = (x, y, s = 1, r = 0, sy) => `translate(${x}px,${y}px) rotate(${r}deg) scale(${s},${sy == null ? s : sy})`;

  if (reduce) {
    bag.style.transform = T(X0, vh * .19 - bh / 2, .7); ph.style.visibility = 'hidden';
    card.classList.add('show'); return finishRedirect(waUrl);
  }
  // 1) bag pops out of the button
  bag.style.transform = T(bcx - bw / 2, bcy - bh / 2, .05, -25); bag.style.opacity = 0;
  const pop = play(bag, [
    { transform: T(bcx - bw / 2, bcy - bh / 2, .05, -25), opacity: 0, offset: 0 },
    { transform: T(X0, Y0 - bh * .12, 1.14, 7), opacity: 1, offset: .62 },
    { transform: T(X0, Y0, 1, 0), opacity: 1, offset: 1 }], { duration: 800, easing: 'cubic-bezier(.3,.9,.3,1.1)' });
  // 2) phone leaves the product photo and flies over the bag
  await sleep(380);
  ph.style.transform = T(mcx - pw / 2, mcy - pw / 2, ms / pw); ph.style.visibility = 'visible';
  await play(ph, [
    { transform: T(mcx - pw / 2, mcy - pw / 2, ms / pw, 0) },
    { transform: T((mcx + px) / 2, Math.min(mcy, py) - 60, .9, -10), offset: .55 },
    { transform: T(px, py, 1, -6) }], { duration: 760, easing: 'cubic-bezier(.35,.7,.3,1)' });
  await pop;
  // 3) phone drops inside the bag (bag front covers it)
  await play(ph, [{ transform: T(px, py, 1, -6) }, { transform: T(px, py + pw * 1.7, .78, 3) }], { duration: 650, easing: 'cubic-bezier(.55,0,.85,.45)' });
  ph.style.visibility = 'hidden';
  // 4) squash & stretch + confetti
  bag.style.transformOrigin = '50% 100%';
  confetti(X0 + bw / 2, Y0 + bh * .45, 150);
  await play(bag, [
    { transform: T(X0, Y0, 1, 0, 1) }, { transform: T(X0, Y0, 1.1, 0, .86), offset: .25 },
    { transform: T(X0, Y0, .95, 0, 1.08), offset: .55 }, { transform: T(X0, Y0, 1.02, 0, .98), offset: .8 }, { transform: T(X0, Y0, 1, 0, 1) }], { duration: 650 });
  // 5) bag moves up, thank-you card appears
  bag.style.transformOrigin = '50% 50%';
  await play(bag, [{ transform: T(X0, Y0, 1, 0) }, { transform: T(X0, vh * .2 - bh / 2, .72, 0) }], { duration: 750, easing: 'cubic-bezier(.3,.9,.3,1)' });
  card.classList.add('show');
  confetti(vw / 2, vh * .25, 90);
  finishRedirect(waUrl);
}
function finishRedirect(waUrl) {
  const ms = 4200, bar = $('#thBar');
  bar.animate([{ width: '0%' }, { width: '100%' }], { duration: ms, fill: 'forwards', easing: 'linear' });
  clearTimeout(finishRedirect.t);
  finishRedirect.t = setTimeout(() => { location.href = waUrl; }, ms);
}
function resetFx() {
  clearTimeout(finishRedirect.t);
  const fx = $('#fx'); if (fx.hidden) return;
  fx.hidden = true; fx.classList.remove('on'); $('#thanks').classList.remove('show');
  overlays = Math.max(0, overlays - 1); syncLock();
}

/* ---------- bubble pop effect ---------- */
function popBubbles(x, y) {
  if (reduce) return;
  for (let i = 0; i < 7; i++) {
    const s = document.createElement('i'), z = 6 + Math.random() * 12; s.className = 'pop';
    s.style.cssText = `left:${x - z / 2}px;top:${y - z / 2}px;width:${z}px;height:${z}px`;
    document.body.appendChild(s);
    const a = Math.random() * Math.PI * 2, d = 30 + Math.random() * 40;
    s.animate([{ transform: 'translate(0,0) scale(.4)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 30}px) scale(1.1)`, opacity: 0 }], { duration: 650 + Math.random() * 300, easing: 'cubic-bezier(.2,.8,.3,1)' }).finished.then(() => s.remove(), () => s.remove());
  }
}

/* ---------- wiring ---------- */
function wire() {
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll);
  dots.forEach(d => d.addEventListener('click', () => goTo(d.dataset.t)));
  $$('[data-go]').forEach(b => b.addEventListener('click', () => goTo(b.dataset.go)));
  $('#brand').addEventListener('click', e => { e.preventDefault(); goTo('home'); });
  document.addEventListener('pointerdown', e => { const b = e.target.closest('.bubble'); if (b && !b.disabled) popBubbles(e.clientX, e.clientY); });
  const open = e => { const c = e.target.closest('.card'); if (c) showDetail(c.dataset.id, true); };
  ['#phoneGrid', '#iitGrid'].forEach(s => { const g = $(s); g.addEventListener('click', open); g.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('card')) { e.preventDefault(); open(e); } }); });
  $('#iitFilters').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; iitFilter = b.dataset.f; $$('#iitFilters .bubble').forEach(x => x.classList.toggle('on', x === b)); renderIit(); });
  $('#dClose').addEventListener('click', closeDetailUser);
  $('#dOrder').addEventListener('click', openCheckout);
  $('#coClose').addEventListener('click', () => hideCheckout());
  $('#checkout').addEventListener('pointerdown', e => { if (e.target.id === 'checkout') hideCheckout(); });
  $('#orderForm').addEventListener('submit', placeOrder);
  $('#fMobile').addEventListener('input', e => { e.target.value = e.target.value.replace(/[^\d\s+]/g, ''); });
  // gallery: swipe + tap to zoom
  const mw = $('#dMainWrap'); let sx = 0, sy = 0, moved = false;
  mw.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; moved = false; });
  mw.addEventListener('pointerup', e => {
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4 && cur) setImg(curImg + (dx < 0 ? 1 : -1));
    else if (Math.abs(dx) < 8 && Math.abs(dy) < 8) mw.classList.toggle('zoom');
  });
  mw.addEventListener('mousemove', e => { if (!mw.classList.contains('zoom')) return; const r = mw.getBoundingClientRect(); $('#dMain').style.transformOrigin = ((e.clientX - r.left) / r.width * 100) + '% ' + ((e.clientY - r.top) / r.height * 100) + '%'; });
  addEventListener('popstate', route); addEventListener('hashchange', route);
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !$('#fx').hidden) return;
    if (!$('#checkout').hidden) hideCheckout(); else if (!$('#detail').hidden) closeDetailUser();
  });
  addEventListener('pageshow', e => { if (e.persisted) { resetFx(); } });
}

boot();
})();
