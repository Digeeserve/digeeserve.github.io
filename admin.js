(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const money = n => '₹' + Number(n).toLocaleString('en-IN');
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'text') e.textContent = v; else e.setAttribute(k, v === true ? '' : v);
  }
  kids.flat().forEach(c => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
  return e;
}
let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3200); }

/* ---------- GitHub API ---------- */
const LS = 'mm_gh';
let cfg = null; try { cfg = JSON.parse(localStorage.getItem(LS) || 'null'); } catch (_) {}
let D = { settings: {}, products: [] };
const preview = {}; // path -> local blob url, so new photos show before the site redeploys
const rid = () => [...crypto.getRandomValues(new Uint8Array(5))].map(b => b.toString(16).padStart(2, '0')).join('');
const enc = s => { let bin = ''; new TextEncoder().encode(s).forEach(x => bin += String.fromCharCode(x)); return btoa(bin); };
const dec = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g, '')), c => c.charCodeAt(0)));
const blobB64 = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(b); });

async function gh(method, path, body) {
  const url = 'https://api.github.com/repos/' + cfg.repo + (path ? '/contents/' + path : '') + (method === 'GET' ? '?t=' + Date.now() : '');
  const headers = { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github+json' };
  if (body) headers['Content-Type'] = 'application/json';
  const r = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let j = {}; try { j = await r.json(); } catch (_) {}
  if (!r.ok) {
    const e = new Error(r.status === 401 ? 'Your GitHub key is wrong or expired. Log out and connect again.' : r.status === 403 || r.status === 404 ? 'GitHub says no access. Check the repository name and that your key allows "Contents: Read and write".' : r.status === 409 || r.status === 422 ? 'Conflict, please try again.' : (j.message || 'GitHub error ' + r.status));
    e.status = r.status; throw e;
  }
  return j;
}
async function getFile(path) { try { const j = await gh('GET', path); return { sha: j.sha, text: j.content ? dec(j.content) : '' }; } catch (e) { if (e.status === 404 && /contents/.test('contents')) return null; throw e; } }
const putFile = (path, b64, msg, sha) => gh('PUT', path, { message: msg, content: b64, sha: sha || undefined });

async function loadDb() { const f = await getFile('data/db.json'); if (!f) throw new Error('data/db.json not found in your repository. Did you upload all the files?'); D = JSON.parse(f.text); D.products = D.products || []; D.settings = D.settings || {}; }
async function commitDb(msg, mutate) {
  for (let i = 0; i < 2; i++) {
    const f = await getFile('data/db.json'); const db = JSON.parse(f.text); db.products = db.products || []; db.settings = db.settings || {};
    mutate(db);
    try { await putFile('data/db.json', enc(JSON.stringify(db, null, 1)), msg, f.sha); D = db; return; }
    catch (e) { if (e.status === 409 && i === 0) continue; throw e; }
  }
}
async function removeFiles(paths) { // best-effort cleanup of photos nobody uses any more
  const used = new Set(D.products.flatMap(p => p.images)); [D.settings.introVideo, D.settings.introPoster].forEach(x => x && used.add(x));
  for (const p of paths) { if (!/^uploads\/[\w.\-]+$/.test(p) || used.has(p)) continue; try { const f = await gh('GET', p); await gh('DELETE', p, { message: 'Remove unused file', sha: f.sha }); } catch (_) {} }
}

/* ---------- connect ---------- */
function showLogin() { $('#app').hidden = true; $('#login').hidden = false; }
async function enter() {
  await loadDb();
  $('#login').hidden = true; $('#app').hidden = false;
  $('#aName').textContent = (D.settings.storeName || 'Shop') + ' – owner';
  renderAll();
}
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault(); $('#loginErr').textContent = '';
  const m = $('#repo').value.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/, '').replace(/\/+$/, '');
  if (!/^[\w.\-]+\/[\w.\-]+$/.test(m)) { $('#loginErr').textContent = 'Write it like username/repository-name'; return; }
  cfg = { repo: m, token: $('#tok').value.trim() };
  const btn = e.target.querySelector('button'); btn.disabled = true;
  try {
    const r = await gh('GET', '');
    if (!r.permissions || !r.permissions.push) throw new Error('This key cannot change the repository. Give it "Contents: Read and write".');
    await enter();
    try { localStorage.setItem(LS, JSON.stringify(cfg)); } catch (_) {}
    $('#tok').value = '';
  } catch (err) { cfg = null; $('#loginErr').textContent = err.message; }
  btn.disabled = false;
});
$('#logout').addEventListener('click', () => { try { localStorage.removeItem(LS); } catch (_) {} cfg = null; showLogin(); });
(async () => { if (cfg && cfg.repo && cfg.token) { try { await enter(); } catch (e) { toast(e.message); showLogin(); } } })();

$('#tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  $$('#tabs button').forEach(x => x.classList.toggle('on', x === b));
  $$('.tab').forEach(t => t.hidden = t.id !== 'tab-' + b.dataset.tab);
});

/* ---------- lists ---------- */
const imgSrc = p => preview[p] || p;
function renderAll() { renderList('phone', $('#phoneList')); renderList('iit', $('#iitList')); renderSettings(); }
function renderList(type, box) {
  box.textContent = '';
  const items = D.products.filter(p => p.type === type);
  if (!items.length) { box.append(h('div', { class: 'empty', text: type === 'phone' ? 'No phones yet. Tap “+ Add phone”.' : 'No items yet. Tap “+ Add item”.' })); return; }
  items.forEach(p => box.append(h('div', { class: 'item' },
    h('img', { src: imgSrc(p.images[0] || 'img/bag.png'), alt: '' }),
    h('div', {}, h('h3', { text: p.name }), h('div', { class: 'meta', text: [p.storage, p.color, p.condition].filter(Boolean).join(' · ') }),
      h('div', {}, h('span', { class: 'price', text: money(p.price) }), p.mrp > p.price ? h('span', { class: 'meta', text: '  (MRP ' + money(p.mrp) + ')' }) : '', ' ', h('span', { class: 'tag' + (p.inStock ? '' : ' sold'), text: p.inStock ? 'In stock' : 'Sold' }))),
    h('div', { class: 'acts' },
      h('button', { class: 'btn sm', type: 'button', onclick: () => openEditor(type, p), text: '✏️ Edit' }),
      h('button', { class: 'btn sm', type: 'button', onclick: () => toggleStock(p), text: p.inStock ? '✅ Mark as sold' : '↩️ Back in stock' }),
      h('button', { class: 'btn sm danger', type: 'button', onclick: () => removeProduct(p), text: '🗑 Delete' })))));
}
async function run(label, fn) { toast(label + '…'); try { await fn(); renderAll(); return true; } catch (e) { toast(e.message); return false; } }
const toggleStock = p => run('Saving', async () => { await commitDb((p.inStock ? 'Mark sold: ' : 'Back in stock: ') + p.name, db => { const x = db.products.find(i => i.id === p.id); if (x) x.inStock = !x.inStock; }); toast('Saved'); });
async function removeProduct(p) {
  if (!confirm('Delete “' + p.name + '” permanently?')) return;
  await run('Deleting', async () => { await commitDb('Delete: ' + p.name, db => { db.products = db.products.filter(i => i.id !== p.id); }); await removeFiles(p.images); toast('Deleted'); });
}
document.addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (b) openEditor(b.dataset.add, null); });

/* ---------- editor ---------- */
let editing = null, edType = 'phone', edImages = [];
const field = (label, input, hint) => h('label', {}, label, hint ? h('small', { text: hint }) : '', input);
function openEditor(type, p) {
  editing = p; edType = type; edImages = p ? p.images.slice() : [];
  $('#edTitle').textContent = (p ? 'Edit ' : 'Add ') + (type === 'phone' ? 'phone' : 'IIT item'); $('#edErr').textContent = '';
  const v = (k, d = '') => (p && p[k] != null ? p[k] : d);
  const f = $('#edFields'); f.textContent = '';
  f.append(field(type === 'phone' ? 'Phone name' : 'Item name', h('input', { name: 'name', type: 'text', maxlength: 80, value: v('name'), placeholder: type === 'phone' ? 'e.g. iPhone 13' : 'e.g. IIT Varsity Jacket' })));
  if (type === 'iit') f.append(field('Type', h('select', { name: 'category' }, [['tshirt', 'T-shirt'], ['jacket', 'Jacket'], ['other', 'Other']].map(([val, t]) => h('option', { value: val, selected: v('category', 'tshirt') === val, text: t })))));
  f.append(h('div', { class: 'two' },
    field('Selling price (₹)', h('input', { name: 'price', type: 'number', inputmode: 'numeric', min: 1, value: v('price', '') })),
    field('Original price / MRP (₹)', h('input', { name: 'mrp', type: 'number', inputmode: 'numeric', min: 0, value: v('mrp', '') || '' }), 'Shown crossed out. Leave empty for no discount badge')));
  if (type === 'phone') {
    f.append(h('div', { class: 'two' }, field('Storage', h('input', { name: 'storage', type: 'text', value: v('storage'), placeholder: '128 GB' })), field('Colour', h('input', { name: 'color', type: 'text', value: v('color'), placeholder: 'Midnight' }))));
    f.append(h('div', { class: 'two' }, field('Condition', h('input', { name: 'condition', type: 'text', value: v('condition'), placeholder: 'Like New', list: 'conds' })), field('Battery health (%)', h('input', { name: 'battery', type: 'number', inputmode: 'numeric', min: 1, max: 100, value: v('battery', '') || '' }))));
    f.append(h('datalist', { id: 'conds' }, ['Like New', 'Excellent', 'Good', 'Fair'].map(x => h('option', { value: x }))));
  } else {
    f.append(h('div', { class: 'two' }, field('Colour', h('input', { name: 'color', type: 'text', value: v('color'), placeholder: 'Navy' })), field('Sizes', h('input', { name: 'sizes', type: 'text', value: (p ? p.sizes : ['S', 'M', 'L', 'XL', 'XXL']).join(', ') }), 'Separate with commas')));
  }
  f.append(field('Description', h('textarea', { name: 'description', rows: 4, maxlength: 2000, text: v('description') })));
  f.append(field('Key points', h('textarea', { name: 'highlights', rows: 4, placeholder: 'One point per line', text: (p ? p.highlights : []).join('\n') }), 'One per line, shown with ✓ ticks'));
  f.append(h('div', {}, h('p', { style: 'font-weight:600;margin-bottom:6px', text: 'Photos (first photo is the cover)' }), h('div', { class: 'photos', id: 'photoBox' })));
  f.append(h('label', { class: 'chk' }, h('input', { type: 'checkbox', name: 'inStock', checked: p ? p.inStock : true }), 'Available to buy'));
  renderPhotos(); $('#editor').hidden = false; document.body.style.overflow = 'hidden'; $('#editor .sheet').scrollTop = 0;
}
function closeEditor() { $('#editor').hidden = true; document.body.style.overflow = ''; }
$('#edClose').addEventListener('click', closeEditor); $('#edCancel').addEventListener('click', closeEditor);
function renderPhotos() {
  const box = $('#photoBox'); box.textContent = '';
  edImages.forEach((src, i) => box.append(h('div', { class: 'ph' }, h('img', { src: imgSrc(src), alt: '' }), i === 0 ? h('span', { class: 'cover', text: 'Cover' }) : '',
    h('div', { class: 'tools' },
      h('button', { type: 'button', 'aria-label': 'Move left', onclick: () => move(i, -1), text: '◀' }),
      h('button', { type: 'button', 'aria-label': 'Remove photo', onclick: () => { edImages.splice(i, 1); renderPhotos(); }, text: '✕' }),
      h('button', { type: 'button', 'aria-label': 'Move right', onclick: () => move(i, 1), text: '▶' })))));
  if (edImages.length < 8) box.append(h('label', { class: 'add-photo', id: 'addPhoto' }, '＋ Add photos', h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: e => addPhotos([...e.target.files]) })));
}
function move(i, d) { const j = i + d; if (j < 0 || j >= edImages.length) return; [edImages[i], edImages[j]] = [edImages[j], edImages[i]]; renderPhotos(); }
async function shrink(file) {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise(r => c.toBlob(r, 'image/webp', .85));
  if (!blob || !blob.size) throw new Error('Could not read this photo.');
  return blob;
}
async function addPhotos(files) {
  const lab = $('#addPhoto'); if (lab) lab.classList.add('busy');
  let ok = 0;
  for (const f of files) {
    if (edImages.length >= 8) break;
    try {
      toast('Uploading photo ' + (ok + 1) + '…');
      const blob = await shrink(f);
      const ext = blob.type === 'image/webp' ? '.webp' : blob.type === 'image/png' ? '.png' : '.jpg';
      const path = 'uploads/img-' + rid() + ext;
      await putFile(path, await blobB64(blob), 'Add photo');
      preview[path] = URL.createObjectURL(blob); edImages.push(path); ok++;
    } catch (e) { toast(e.message); }
  }
  renderPhotos(); if (ok) toast(ok + ' photo' + (ok > 1 ? 's' : '') + ' added');
}
const T = (v, n) => String(v == null ? '' : v).replace(/[<>\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, n);
const N = (v, max) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0; };
$('#editForm').addEventListener('submit', async e => {
  e.preventDefault();
  const fd = new FormData(e.target), g = k => (fd.get(k) || '').toString();
  const name = T(g('name'), 80).replace(/\s+/g, ' '), price = N(g('price'), 1e7);
  if (!name) { $('#edErr').textContent = 'Please enter a name.'; return; }
  if (!price) { $('#edErr').textContent = 'Please enter the selling price.'; return; }
  const prod = {
    id: editing ? editing.id : rid(), type: edType, category: edType === 'phone' ? 'iphone' : (g('category') || 'tshirt'), name, price, mrp: N(g('mrp'), 1e7),
    storage: T(g('storage'), 30), color: T(g('color'), 40), condition: T(g('condition'), 40) || (edType === 'iit' ? 'Brand new' : ''), battery: N(g('battery'), 100) || null,
    description: T(g('description'), 2000), highlights: g('highlights').split('\n').map(x => T(x, 120)).filter(Boolean).slice(0, 10),
    images: edImages.filter(x => /^(uploads|img)\/[\w.\-\/]+$/.test(x) && !x.includes('..')),
    sizes: edType === 'iit' ? g('sizes').split(',').map(s => T(s, 8)).filter(Boolean).slice(0, 10) : [], inStock: fd.has('inStock'), featured: true, createdAt: editing ? editing.createdAt : Date.now()
  };
  const btn = $('#edSave'); btn.disabled = true; $('#edErr').textContent = '';
  const old = editing ? editing.images.slice() : [];
  const ok = await run('Saving to GitHub', async () => {
    await commitDb((editing ? 'Update: ' : 'Add: ') + name, db => { const i = db.products.findIndex(x => x.id === prod.id); if (i >= 0) db.products[i] = prod; else db.products.unshift(prod); });
    await removeFiles(old.filter(x => !prod.images.includes(x)));
  });
  btn.disabled = false;
  if (ok) { closeEditor(); toast('Saved. Your website updates in about 1 minute.'); } else $('#edErr').textContent = 'Could not save. Please try again.';
});

/* ---------- settings ---------- */
const FIELDS = [
  ['storeName', 'Shop name', 'text'], ['tagline', 'Tagline (shown on the opening video)', 'text'],
  ['whatsapp', 'WhatsApp number for orders', 'tel', 'Orders open this number. Example: 7028773261'],
  ['deliveryTowns', 'Delivery towns', 'lines', 'One town per line. Customers can only order from these towns'],
  ['offerHeadline', 'Big offer text', 'text', 'Example: 80% OFF'], ['offerSub', 'Offer subtitle', 'text'],
  ['gifts', 'Assured gifts', 'lines', 'One gift per line (10 recommended)'], ['scratchPrize', 'Scratch card prize', 'text', 'Example: 85% OFF'],
  ['thankYouTitle', 'Thank-you title', 'text'], ['thankYouMessage', 'Thank-you message', 'area'],
  ['iitTitle', 'IIT section title', 'text'], ['iitTagline', 'IIT section tagline', 'text'],
  ['founderTitle', 'Startup story title', 'text'], ['founderText', 'Startup story', 'area'], ['footerNote', 'Footer note', 'text'],
  ['showIntro', 'Show the opening video to visitors', 'check']
];
function renderSettings() {
  const f = $('#settingsForm'); f.textContent = ''; const s = D.settings;
  FIELDS.forEach(([k, label, type, hint]) => {
    let el;
    if (type === 'lines') el = h('textarea', { name: k, rows: Math.min(12, Math.max(3, (s[k] || []).length + 1)), text: (s[k] || []).join('\n') });
    else if (type === 'area') el = h('textarea', { name: k, rows: 3, text: s[k] || '' });
    else if (type === 'check') { f.append(h('label', { class: 'chk' }, h('input', { type: 'checkbox', name: k, checked: !!s[k] }), label)); return; }
    else el = h('input', { name: k, type: type === 'tel' ? 'tel' : 'text', value: k === 'whatsapp' ? String(s[k] || '').replace(/^91(?=\d{10}$)/, '') : (s[k] || '') });
    f.append(field(label, el, hint));
  });
  f.append(h('button', { class: 'btn primary', type: 'submit', text: 'Save settings' }));
  const vp = $('#vidPreview'); if (vp.getAttribute('src') !== imgSrc(s.introVideo || '')) vp.src = imgSrc(s.introVideo || ''); if (s.introPoster) vp.poster = s.introPoster; else vp.removeAttribute('poster');
}
$('#settingsForm').addEventListener('submit', async e => {
  e.preventDefault();
  const fd = new FormData(e.target), o = {};
  const lines = k => fd.get(k).split('\n').map(x => T(x, 60).replace(/\s+/g, ' ')).filter(Boolean);
  FIELDS.forEach(([k, , type]) => { if (type === 'check') o[k] = fd.has(k); else if (type === 'lines') o[k] = lines(k).slice(0, 12); else o[k] = T(fd.get(k), k === 'founderText' ? 700 : 400); });
  let wa = o.whatsapp.replace(/\D/g, ''); if (wa.length === 10) wa = '91' + wa;
  if (wa.length < 11 || wa.length > 15) return toast('Enter a valid WhatsApp number');
  o.whatsapp = wa;
  if (!o.deliveryTowns.length) return toast('Add at least one delivery town');
  if (await run('Saving settings', async () => { await commitDb('Update settings', db => Object.assign(db.settings, o)); })) toast('Settings saved. Website updates in about 1 minute.');
});
$('#vidFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const m = $('#vidMsg');
  if (f.size > 20e6) { m.textContent = 'Video is too big (max 20 MB). Please compress it first.'; return; }
  const ext = f.type === 'video/webm' ? '.webm' : f.type === 'video/mp4' ? '.mp4' : '';
  if (!ext) { m.textContent = 'Please choose an MP4 or WebM video.'; return; }
  m.textContent = 'Uploading… please wait'; const path = 'uploads/video-' + rid() + ext;
  try {
    await putFile(path, await blobB64(f), 'Add intro video'); preview[path] = URL.createObjectURL(f);
    const old = D.settings.introVideo;
    await commitDb('Change intro video', db => { db.settings.introVideo = path; db.settings.introPoster = ''; });
    await removeFiles([old]); renderAll(); m.textContent = 'New video saved. Live in about 1 minute.';
  } catch (err) { m.textContent = err.message; }
});
$('#vidDefault').addEventListener('click', async () => {
  try { await commitDb('Restore default video', db => { db.settings.introVideo = 'media/intro.mp4'; db.settings.introPoster = 'media/intro-poster.jpg'; }); renderAll(); $('#vidMsg').textContent = 'Original peacock video restored.'; } catch (err) { $('#vidMsg').textContent = err.message; }
});
})();
