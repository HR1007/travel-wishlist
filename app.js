/* ══════════════════════════════════════
   DATA
══════════════════════════════════════ */
const PRESET_COLORS = [
  '#FF6B35','#E91E8C','#9C27B0','#3F51B5',
  '#2196F3','#009688','#4CAF50','#FFC107',
  '#FF5722','#607D8B','#795548','#1C1C1E'
];

const DEFAULT_TAGS = [
  { id: 't1', name: '食品', color: '#FF6B35' },
  { id: 't2', name: '美妝', color: '#E91E8C' },
  { id: 't3', name: '服飾', color: '#9C27B0' },
  { id: 't4', name: '伴手禮', color: '#3F51B5' },
  { id: 't5', name: '生活雜貨', color: '#009688' },
];

function load(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
}
function save(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}

let tags  = load('tw_tags',  DEFAULT_TAGS);
let items = load('tw_items', []);
let activeFilter = 'all'; // 'all' | tag id
let viewMode = 'all'; // 'all' | 'bought'
let editingId = null;
let pendingImgBase64 = null;
let newTagColor = '#FF6B35';

/* ══════════════════════════════════════
   RENDER
══════════════════════════════════════ */
function getFilteredItems() {
  let list = items;
  if (viewMode === 'bought') list = list.filter(i => i.bought);
  if (activeFilter !== 'all') list = list.filter(i => i.tagIds && i.tagIds.includes(activeFilter));
  return list;
}

function renderAll() {
  renderStats();
  renderTagBar();
  renderCards();
}

function renderStats() {
  const total  = items.length;
  const bought = items.filter(i => i.bought).length;
  document.getElementById('statsBar').innerHTML = `
    <div class="stat"><span class="stat-num">${total}</span><span class="stat-label">件商品</span></div>
    <span class="stat-sep">·</span>
    <div class="stat"><span class="stat-num">${bought}</span><span class="stat-label">已購買</span></div>
    <span class="stat-sep">·</span>
    <div class="stat"><span class="stat-num">${total - bought}</span><span class="stat-label">待購買</span></div>
  `;
}

function renderTagBar() {
  const bar = document.getElementById('tagBar');
  bar.innerHTML = '';

  const allPill = document.createElement('div');
  allPill.className = 'tag-pill tag-pill-all' + (activeFilter === 'all' ? ' active' : '');
  allPill.textContent = '全部';
  allPill.onclick = () => { activeFilter = 'all'; renderAll(); };
  bar.appendChild(allPill);

  tags.forEach(tag => {
    const pill = document.createElement('div');
    pill.className = 'tag-pill' + (activeFilter === tag.id ? ' active' : '');
    pill.style.color = tag.color;
    pill.innerHTML = `<span class="tag-dot" style="background:${tag.color}"></span>${tag.name}`;
    if (activeFilter === tag.id) pill.style.borderColor = tag.color;
    pill.onclick = () => { activeFilter = tag.id; renderAll(); };
    bar.appendChild(pill);
  });
}

function renderCards() {
  const grid   = document.getElementById('cardsGrid');
  const empty  = document.getElementById('emptyState');
  const list   = getFilteredItems();

  if (!list.length) {
    grid.style.display  = 'none';
    empty.style.display = 'flex';
    empty.querySelector('p').innerHTML = items.length
      ? '此篩選條件<br>沒有商品'
      : '還沒有清單項目<br>點下方 + 開始加入商品';
    return;
  }
  empty.style.display = 'none';
  grid.style.display  = 'grid';
  grid.innerHTML = '';

  list.forEach(item => {
    const card = document.createElement('div');
    card.className = 'item-card';
    card.onclick = () => openDetail(item.id);

    const itemTags = (item.tagIds || []).map(tid => tags.find(t => t.id === tid)).filter(Boolean);

    card.innerHTML = `
      ${item.img
        ? `<img class="card-img" src="${item.img}" alt="${item.name}" loading="lazy">`
        : `<div class="card-img-placeholder">🛍️</div>`}
      ${item.link ? `<div class="card-link-badge">🔗</div>` : ''}
      ${item.bought ? `<div class="card-bought">✅</div>` : ''}
      <div class="card-body">
        ${itemTags.length ? `<div class="card-tags">${itemTags.map(t =>
          `<span class="card-tag" style="background:${t.color}22;color:${t.color}">${t.name}</span>`
        ).join('')}</div>` : ''}
        <div class="card-name">${escHtml(item.name)}</div>
        ${item.desc ? `<div class="card-desc">${escHtml(item.desc)}</div>` : ''}
      </div>
    `;
    grid.appendChild(card);
  });
}

/* ══════════════════════════════════════
   VIEW MODE
══════════════════════════════════════ */
function setView(mode) {
  viewMode = mode;
  document.getElementById('navAll').classList.toggle('active', mode === 'all');
  document.getElementById('navBought').classList.toggle('active', mode === 'bought');
  renderCards();
}

/* ══════════════════════════════════════
   ADD / EDIT MODAL
══════════════════════════════════════ */
function openAddModal(prefillId = null) {
  editingId = prefillId;
  pendingImgBase64 = null;

  const item = prefillId ? items.find(i => i.id === prefillId) : null;
  document.getElementById('addModalTitle').textContent = item ? '編輯商品' : '新增商品';
  document.getElementById('inputName').value  = item ? item.name  : '';
  document.getElementById('inputDesc').value  = item ? item.desc  : '';
  document.getElementById('inputLink').value  = item ? item.link  : '';

  // image preview
  const area = document.getElementById('imgUploadArea');
  area.innerHTML = `
    <input type="file" id="imgFileInput" accept="image/*" onchange="handleImgUpload(event)">
    <span class="img-upload-icon">📷</span>
    <span>點擊上傳照片</span>
  `;
  if (item && item.img) {
    pendingImgBase64 = item.img;
    const img = document.createElement('img');
    img.src = item.img;
    area.appendChild(img);
  }

  // tag selector
  const row = document.getElementById('tagSelectRow');
  const selectedIds = item ? (item.tagIds || []) : [];
  renderTagSelector(row, selectedIds);

  openModal('addModal');
  setTimeout(() => document.getElementById('inputName').focus(), 350);
}

function renderTagSelector(row, selectedIds) {
  row.innerHTML = '';
  if (!tags.length) { row.innerHTML = '<span style="font-size:13px;color:#A0A09A">還沒有標籤，先去管理標籤新增</span>'; return; }
  tags.forEach(tag => {
    const pill = document.createElement('div');
    pill.className = 'tag-select-pill' + (selectedIds.includes(tag.id) ? ' selected' : '');
    pill.style.background = tag.color + '22';
    pill.style.color = tag.color;
    pill.dataset.tagId = tag.id;
    if (selectedIds.includes(tag.id)) pill.style.borderColor = tag.color;
    pill.innerHTML = `<span style="width:8px;height:8px;border-radius:50%;background:${tag.color};flex-shrink:0;display:inline-block"></span>${tag.name}`;
    pill.onclick = () => {
      pill.classList.toggle('selected');
      if (pill.classList.contains('selected')) { pill.style.borderColor = tag.color; }
      else { pill.style.borderColor = 'transparent'; }
    };
    row.appendChild(pill);
  });
}

function handleImgUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    pendingImgBase64 = ev.target.result;
    const area = document.getElementById('imgUploadArea');
    // keep input but show preview
    const input = area.querySelector('input');
    area.innerHTML = '';
    area.appendChild(input);
    const img = document.createElement('img');
    img.src = pendingImgBase64;
    area.appendChild(img);
  };
  reader.readAsDataURL(file);
}

function saveItem() {
  const name = document.getElementById('inputName').value.trim();
  if (!name) { document.getElementById('inputName').focus(); shake(document.getElementById('inputName')); return; }

  const selectedTagIds = [...document.querySelectorAll('#tagSelectRow .tag-select-pill.selected')]
    .map(p => p.dataset.tagId);

  const payload = {
    name,
    desc:   document.getElementById('inputDesc').value.trim(),
    link:   document.getElementById('inputLink').value.trim(),
    tagIds: selectedTagIds,
    img:    pendingImgBase64,
  };

  if (editingId) {
    const idx = items.findIndex(i => i.id === editingId);
    if (idx >= 0) items[idx] = { ...items[idx], ...payload };
  } else {
    items.unshift({ id: 'i' + Date.now(), bought: false, createdAt: Date.now(), ...payload });
  }

  save('tw_items', items);
  closeModal('addModal');
  renderAll();
}

/* ══════════════════════════════════════
   DETAIL MODAL
══════════════════════════════════════ */
function openDetail(id) {
  const item = items.find(i => i.id === id);
  if (!item) return;
  const itemTags = (item.tagIds || []).map(tid => tags.find(t => t.id === tid)).filter(Boolean);

  document.getElementById('detailContent').innerHTML = `
    ${item.img
      ? `<img class="detail-img" src="${item.img}" alt="${item.name}">`
      : `<div class="detail-img-placeholder">🛍️</div>`}
    <div class="detail-body">
      ${itemTags.length ? `<div class="detail-tags">${itemTags.map(t =>
        `<span class="card-tag" style="background:${t.color}22;color:${t.color};font-size:12px;padding:4px 10px;border-radius:12px;font-weight:600">${t.name}</span>`
      ).join('')}</div>` : ''}
      <div class="detail-name">${escHtml(item.name)}</div>
      ${item.desc ? `<div class="detail-desc">${escHtml(item.desc)}</div>` : ''}
      ${item.link ? `<a class="detail-link-btn" href="${item.link}" target="_blank" rel="noopener">🔗 前往購買連結</a>` : ''}
      <div class="detail-actions">
        <button class="btn-bought${item.bought ? ' active' : ''}" onclick="toggleBought('${id}')">
          ${item.bought ? '✅ 已購買' : '☑ 標記購買'}
        </button>
        <button class="btn-edit" onclick="closeModal('detailModal');openAddModal('${id}')">✏️ 編輯</button>
        <button class="btn-delete" onclick="deleteItem('${id}')">🗑</button>
      </div>
    </div>
  `;
  openModal('detailModal');
}

function toggleBought(id) {
  const item = items.find(i => i.id === id);
  if (!item) return;
  item.bought = !item.bought;
  save('tw_items', items);
  openDetail(id); // re-render
  renderAll();
}

function deleteItem(id) {
  if (!confirm('確定刪除這個商品？')) return;
  items = items.filter(i => i.id !== id);
  save('tw_items', items);
  closeModal('detailModal');
  renderAll();
}

/* ══════════════════════════════════════
   TAG MANAGE MODAL
══════════════════════════════════════ */
function openTagModal() {
  renderTagManageList();
  renderColorPresets();
  openModal('tagModal');
}

function renderTagManageList() {
  const list = document.getElementById('tagManageList');
  if (!tags.length) { list.innerHTML = '<div style="font-size:13px;color:#A0A09A;text-align:center;padding:12px">還沒有標籤</div>'; return; }
  list.innerHTML = '';
  tags.forEach(tag => {
    const row = document.createElement('div');
    row.className = 'tag-manage-item';
    row.dataset.tagId = tag.id;
    row.innerHTML = `
      <input type="color" class="tag-manage-dot" style="border:none;padding:0;cursor:pointer;background:${tag.color};width:20px;height:20px;border-radius:50%;-webkit-appearance:none" value="${tag.color}" oninput="updateTagColor('${tag.id}',this.value)">
      <input class="tag-manage-name" type="text" value="${tag.name}" maxlength="12"
        onchange="updateTagName('${tag.id}',this.value)">
      <button class="tag-manage-del" onclick="deleteTag('${tag.id}')">✕</button>
    `;
    list.appendChild(row);
  });
}

function renderColorPresets() {
  const el = document.getElementById('colorPresets');
  el.innerHTML = '';
  PRESET_COLORS.forEach(c => {
    const dot = document.createElement('div');
    dot.className = 'color-preset-dot' + (c === newTagColor ? ' selected' : '');
    dot.style.background = c;
    dot.onclick = () => {
      newTagColor = c;
      document.getElementById('newTagColor').value = c;
      document.getElementById('colorPreviewBtn').style.background = c;
      el.querySelectorAll('.color-preset-dot').forEach(d => d.classList.remove('selected'));
      dot.classList.add('selected');
    };
    el.appendChild(dot);
  });
}

function syncColorPreview(val) {
  newTagColor = val;
  document.getElementById('colorPreviewBtn').style.background = val;
  document.getElementById('colorPresets').querySelectorAll('.color-preset-dot').forEach(d => d.classList.remove('selected'));
}

function addTag() {
  const name = document.getElementById('newTagName').value.trim();
  if (!name) { shake(document.getElementById('newTagName')); return; }
  const color = document.getElementById('newTagColor').value;
  tags.push({ id: 't' + Date.now(), name, color });
  save('tw_tags', tags);
  document.getElementById('newTagName').value = '';
  renderTagManageList();
  renderAll();
}

function updateTagColor(id, color) {
  const tag = tags.find(t => t.id === id);
  if (tag) { tag.color = color; save('tw_tags', tags); renderAll(); }
}

function updateTagName(id, name) {
  const tag = tags.find(t => t.id === id);
  if (tag && name.trim()) { tag.name = name.trim(); save('tw_tags', tags); renderAll(); }
}

function deleteTag(id) {
  if (!confirm('刪除標籤後，商品上的此標籤也會移除。確定刪除？')) return;
  tags = tags.filter(t => t.id !== id);
  items.forEach(item => { item.tagIds = (item.tagIds || []).filter(tid => tid !== id); });
  save('tw_tags', tags);
  save('tw_items', items);
  if (activeFilter === id) activeFilter = 'all';
  renderTagManageList();
  renderAll();
}

/* ══════════════════════════════════════
   MODAL HELPERS
══════════════════════════════════════ */
function openModal(id) {
  document.getElementById(id).classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeModal(id) {
  document.getElementById(id).classList.remove('open');
  document.body.style.overflow = '';
}
function closeIfOverlay(e, id) {
  if (e.target === document.getElementById(id)) closeModal(id);
}

/* ══════════════════════════════════════
   UTILS
══════════════════════════════════════ */
function escHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function shake(el) {
  el.style.animation = 'none';
  el.style.borderColor = '#FF3B30';
  setTimeout(() => el.style.borderColor = '', 1000);
}

/* ══════════════════════════════════════
   INIT
══════════════════════════════════════ */
renderAll();
