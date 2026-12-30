'use strict';
/* Ryder's Garden — camera identification + planting guide + weather watch + garden tracker.
   Planting months in data.js are cool-temperate; other zones are derived
   by plant kind and labelled as a general guide in the UI. */

const CITIES = [
  {id:'werribee', name:'Werribee, VIC', zone:'cool_temperate', lat:-37.90, lon:144.66},
  {id:'melbourne', name:'Melbourne, VIC', zone:'cool_temperate', lat:-37.81, lon:144.96},
  {id:'geelong', name:'Geelong, VIC', zone:'cool_temperate', lat:-38.15, lon:144.36},
  {id:'ballarat', name:'Ballarat, VIC', zone:'cool_temperate', lat:-37.56, lon:143.85},
  {id:'hobart', name:'Hobart, TAS', zone:'cool_temperate', lat:-42.88, lon:147.33},
  {id:'canberra', name:'Canberra, ACT', zone:'cool_temperate', lat:-35.28, lon:149.13},
  {id:'sydney', name:'Sydney, NSW', zone:'warm_temperate', lat:-33.87, lon:151.21},
  {id:'newcastle', name:'Newcastle, NSW', zone:'warm_temperate', lat:-32.93, lon:151.78},
  {id:'perth', name:'Perth, WA', zone:'warm_temperate', lat:-31.95, lon:115.86},
  {id:'adelaide', name:'Adelaide, SA', zone:'warm_temperate', lat:-34.93, lon:138.60},
  {id:'brisbane', name:'Brisbane, QLD', zone:'subtropical', lat:-27.47, lon:153.03},
  {id:'gold_coast', name:'Gold Coast, QLD', zone:'subtropical', lat:-28.02, lon:153.40},
  {id:'cairns', name:'Cairns, QLD', zone:'tropical', lat:-16.92, lon:145.78},
  {id:'darwin', name:'Darwin, NT', zone:'tropical', lat:-12.46, lon:130.85},
  {id:'alice_springs', name:'Alice Springs, NT', zone:'arid', lat:-23.70, lon:133.88},
  {id:'mildura', name:'Mildura, VIC', zone:'arid', lat:-34.21, lon:142.12},
  {id:'jindabyne', name:'Jindabyne, NSW', zone:'alpine', lat:-36.41, lon:148.62}
];
const ZONE_NAMES = {
  cool_temperate:'cool temperate', warm_temperate:'warm temperate',
  subtropical:'sub-tropical', tropical:'tropical', arid:'arid / semi-arid', alpine:'alpine'
};
const MN = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const FULL = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const CATS = ['All','Vegetables','Fruit','Herbs','Natives','Flowers'];
const CAT_COL = {Vegetables:'#3e7c3a',Fruit:'#c96f2e',Herbs:'#7a9a3d',Natives:'#b8542a',Flowers:'#a05a8a'};
const SEASONS = ['mid summer','late summer','early autumn','mid autumn','late autumn','early winter','mid winter','late winter','early spring','mid spring','late spring','early summer'];

const store = {
  get(k, d){ try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch(e){ return d; } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }
};
const state = {
  prefs: Object.assign({cityId:'werribee', zoneId:'cool_temperate', scheme:'explorer'}, store.get('ryders-garden-prefs', {})),
  garden: store.get('ryders-garden-log', []),
  month: new Date().getMonth() + 1,
  nowCat: 'All', searchCat: 'All', query: '',
  weather: null, openId: null,
  tab: 'identify', idMode: 'plant', idBusy: false, chartOpen: {}, chartMetric: {},
  idResult: null, idAdded: false, idPhotoUrl: null
};
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const city = () => CITIES.find(c => c.id === state.prefs.cityId) || CITIES[0];
const savePrefs = () => store.set('ryders-garden-prefs', state.prefs);
if (!state.prefs.kidLook){ state.prefs.scheme = 'explorer'; state.prefs.kidLook = true; savePrefs(); }
if (!state.prefs.identifyLook){ state.prefs.scheme = 'explorer'; state.prefs.identifyLook = true; state.prefs.kidLook = true; savePrefs(); }
const saveGarden = () => store.set('ryders-garden-log', state.garden);

/* ---------- planting months by zone ---------- */
function zoneMonths(p, zone){
  const base = p.months;
  if (zone === 'cool_temperate') return base;
  if (zone === 'warm_temperate'){
    if (p.kind === 'warm') return expand(base, 1);
    if (p.kind === 'cool') return base.filter(m => m !== 12 && m !== 1).length ? base.filter(m => m !== 12 && m !== 1) : base;
    return expand(base, 1);
  }
  const T = {
    subtropical:{warm:[8,9,10,2,3],cool:[4,5,6,7,8],perennial:[3,4,5,8,9,10],native:[4,5,6,7,8,9]},
    tropical:{warm:[5,6,7],cool:[5,6,7],perennial:[4,5,6,7,8,9],native:[5,6,7,8]},
    arid:{warm:[8,9,10,2,3],cool:[3,4,5,6,7,8],perennial:[3,4,9,10],native:[3,4,5,8,9]},
    alpine:{warm:[11,12,1],cool:[9,10,11,2,3],perennial:[9,10,11],native:[10,11]}
  }[zone];
  if (!T) return base;
  return T[p.kind] || T.perennial;
}
function expand(months, n){
  const out = new Set(months);
  months.forEach(m => { for (let i = 1; i <= n; i++){ out.add(((m - 1 + i) % 12) + 1); out.add(((m - 1 - i + 12) % 12) + 1); } });
  return [...out].sort((a,b) => a - b);
}
function nextGoodMonth(months, from){
  for (let i = 1; i <= 12; i++){ const m = ((from - 1 + i) % 12) + 1; if (months.includes(m)) return m; }
  return null;
}
function sunWater(p){
  if (p.category === 'Natives') return ['Full sun','Low once established'];
  if (p.kind === 'warm') return ['Full sun (6–8 hrs)','Deep, regular in heat'];
  if (p.kind === 'cool') return ['Full sun to part shade','Regular, keep moist'];
  if (p.category === 'Fruit') return ['Full sun','Deep weekly soak in summer'];
  if (p.category === 'Herbs') return ['Full sun','Moderate; dry between waterings'];
  return ['Full sun','Regular'];
}
function harvestText(p){
  if (p.weeks >= 52) return 'a long-term plant';
  if (p.weeks >= 26) return 'harvest in about ' + Math.round(p.weeks / 4.33) + ' months';
  return 'harvest in ~' + p.weeks + ' weeks';
}

/* ---------- plant rows ---------- */
function plantRow(p, context){
  const months = zoneMonths(p, state.prefs.zoneId);
  const good = months.includes(state.month);
  const next = nextGoodMonth(months, state.month);
  const id = context + '-' + p.name;
  const open = state.openId === id;
  const [sun, water] = sunWater(p);
  const strip = MN.map((m, i) =>
    '<span class="' + (months.includes(i + 1) ? 'y' : 'n') + (i + 1 === state.month ? ' sel' : '') + '">' + m[0] + '</span>').join('');
  return '<button type="button" class="row" data-row="' + esc(id) + '">'
    + '<span class="dot" style="background:' + CAT_COL[p.category] + '"></span>'
    + '<span><span class="name">' + esc(p.name) + '</span> <span class="bot">' + esc(p.botanical) + '</span></span>'
    + '<span class="how"><b' + (good ? '' : ' class="notnow"') + '>' + (good ? esc(p.how) : 'Wait until ' + MN[next - 1]) + '</b>'
    + esc(harvestText(p)) + '</span></button>'
    + (open ? '<div class="detail"><p>' + esc(p.note) + '</p>'
      + '<div class="strip">' + strip + '</div>'
      + '<p class="muted small">Good months in ' + esc(city().name.split(',')[0]) + ' (' + ZONE_NAMES[state.prefs.zoneId] + ') highlighted'
      + (state.prefs.zoneId !== 'cool_temperate' ? ' — adjusted guide for this zone' : '') + '.</p>'
      + '<div class="ledger">'
      + '<div><span>Sun</span>' + esc(sun) + '</div>'
      + '<div><span>Water</span>' + esc(water) + '</div>'
      + '<div><span>Spacing</span>' + (p.spacing >= 100 ? (p.spacing / 100) + ' m apart' : p.spacing + ' cm apart') + '</div>'
      + '<div><span>Good with</span>' + esc(p.companions) + '</div>'
      + '</div>'
      + '<button type="button" class="primary" data-plant="' + esc(p.name) + '">+ Plant today</button>'
      + '</div>' : '');
}
function bindRows(container){
  container.querySelectorAll('[data-row]').forEach(el => el.onclick = () => {
    state.openId = state.openId === el.dataset.row ? null : el.dataset.row;
    renderLists();
  });
  container.querySelectorAll('[data-plant]').forEach(el => el.onclick = () => addToGarden(el.dataset.plant));
}
function chipsHTML(active){
  return CATS.map(c => '<button type="button" data-cat="' + c + '" class="' + (c === active ? 'on' : '') + '">' + c + '</button>').join('');
}
function renderLists(){
  // Plant now
  $('#month-label').textContent = 'Planting month · ' + FULL[state.month - 1];
  $$('#months button').forEach(b => b.classList.toggle('on', +b.dataset.m === state.month));
  $('#now-chips').innerHTML = chipsHTML(state.nowCat);
  $$('#now-chips button').forEach(b => b.onclick = () => { state.nowCat = b.dataset.cat; renderLists(); });
  const nowList = window.PLANTS.filter(p =>
    zoneMonths(p, state.prefs.zoneId).includes(state.month) &&
    (state.nowCat === 'All' || p.category === state.nowCat));
  $('#now-count').textContent = nowList.length + ' good to plant in ' + FULL[state.month - 1] + ' · tap a plant for detail';
  $('#now-list').innerHTML = nowList.length
    ? nowList.map(p => plantRow(p, 'now')).join('')
    : '<p class="muted pad">Nothing in this category for ' + FULL[state.month - 1] + '. Try another month.</p>';
  bindRows($('#now-list'));
  $('#zone-note').textContent = state.prefs.zoneId === 'cool_temperate'
    ? 'Months are for cool-temperate Australia. Frost dates vary street to street — tender seedlings still want a calm, mild week.'
    : 'Months adjusted for the ' + ZONE_NAMES[state.prefs.zoneId] + ' zone from the cool-temperate library — a general guide, not gospel.';

  // Search
  $('#search-chips').innerHTML = chipsHTML(state.searchCat);
  $$('#search-chips button').forEach(b => b.onclick = () => { state.searchCat = b.dataset.cat; renderLists(); });
  const q = state.query.trim().toLowerCase();
  const results = window.PLANTS.filter(p =>
    (state.searchCat === 'All' || p.category === state.searchCat) &&
    (!q || (p.name + ' ' + p.botanical + ' ' + p.category).toLowerCase().includes(q)));
  $('#search-count').textContent = results.length + ' of ' + window.PLANTS.length + ' plants in the library';
  $('#search-list').innerHTML = results.length
    ? results.map(p => plantRow(p, 'search')).join('')
    : '<p class="muted pad">No match in the library. Checking iNaturalist below for identification…</p>';
  bindRows($('#search-list'));
}

/* ---------- external identification (iNaturalist) ---------- */
let extTimer = null, extAbort = null;
function scheduleExternal(){
  clearTimeout(extTimer);
  const q = state.query.trim();
  if (q.length < 3){ $('#external').innerHTML = ''; return; }
  extTimer = setTimeout(() => searchExternal(q), 450);
}
async function searchExternal(q){
  if (extAbort) extAbort.abort();
  extAbort = new AbortController();
  try {
    const url = 'https://api.inaturalist.org/v1/taxa/autocomplete?q=' + encodeURIComponent(q) + '&taxon_id=47126&per_page=8';
    const res = await fetch(url, {signal: extAbort.signal});
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const known = new Set(window.PLANTS.map(p => p.botanical.toLowerCase()));
    const items = (data.results || []).filter(t => t && t.name && !known.has(String(t.name).toLowerCase())).slice(0, 5);
    if (!items.length){ $('#external').innerHTML = ''; return; }
    $('#external').innerHTML = '<h2 class="label">Found on iNaturalist · identification only</h2>'
      + '<p class="muted small">These aren\'t in the curated library, so there\'s no local planting calendar for them — just what they are. Add one to your garden if you\'re growing it.</p>'
      + items.map(t => {
          const common = t.preferred_common_name || t.name;
          const img = t.default_photo && t.default_photo.square_url;
          return '<div class="ext-row">'
            + (img ? '<img src="' + esc(img) + '" alt="" loading="lazy">' : '<span class="dot" style="background:var(--mut);width:12px;height:12px"></span>')
            + '<div class="grow"><span class="name">' + esc(common) + '</span> <span class="bot">' + esc(t.name) + '</span>'
            + '<div class="muted small">' + esc(t.rank || 'species') + (t.observations_count ? ' · ' + Number(t.observations_count).toLocaleString('en-AU') + ' observations' : '') + '</div></div>'
            + '<button type="button" class="smallbtn" data-ext-add="' + esc(common) + '" data-ext-bot="' + esc(t.name) + '">+ Plant today</button>'
            + '</div>';
        }).join('');
    $$('#external [data-ext-add]').forEach(b => b.onclick = () => addCustomToGarden(b.dataset.extAdd, b.dataset.extBot));
  } catch(e){
    if (e.name !== 'AbortError') $('#external').innerHTML = '<p class="muted small pad">iNaturalist search unavailable right now (offline?). The library above still works.</p>';
  }
}

/* ---------- my garden ---------- */
function addToGarden(name){
  const p = window.PLANTS.find(x => x.name === name);
  if (!p) return;
  state.garden.unshift({uid: uid(), name: p.name, botanical: p.botanical, weeks: p.weeks, planted: todayISO(), notes: '', logs: []});
  saveGarden(); renderGarden();
  toast(p.name + ' added to your garden. Harvest ' + harvestDateText(state.garden[0]) + '.');
}
function addCustomToGarden(name, botanical){
  state.garden.unshift({uid: uid(), name, botanical, weeks: 12, planted: todayISO(), notes: 'From iNaturalist search — no curated harvest estimate, adjust as it grows.', logs: []});
  saveGarden(); renderGarden();
  toast(name + ' added to your garden. Measure it today — future you wants the graph!');
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
function harvestDate(entry){
  const d = new Date(entry.planted + 'T00:00:00');
  d.setDate(d.getDate() + entry.weeks * 7);
  return d;
}
const fmtDate = d => d.toLocaleDateString('en-AU', {day:'numeric', month:'short', year:'numeric'});
const harvestDateText = e => 'around ' + fmtDate(harvestDate(e));

/* ---------- growth charting ---------- */
const LOG_FIELDS = [
  {key:'heightCm', label:'Height cm', step:1, decimal:true},
  {key:'flowers', label:'Flowers', step:1},
  {key:'fruit', label:'Fruit & veg', step:1},
  {key:'picked', label:'Picked today', step:1}
];
const CHART_METRICS = [
  {key:'heightCm', label:'Height', unit:' cm'},
  {key:'flowers', label:'Flowers', unit:''},
  {key:'fruit', label:'Fruit & veg', unit:''},
  {key:'picked', label:'Picked', unit:''}
];
function cleanLog(l){
  if (!l || typeof l !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(l.date || '')) return null;
  const out = {date: l.date};
  let any = false;
  LOG_FIELDS.forEach(f => {
    const v = l[f.key];
    out[f.key] = (v === null || v === undefined || v === '' || isNaN(+v)) ? null : Math.max(0, +v);
    if (out[f.key] !== null) any = true;
  });
  return any ? out : null;
}
function cleanLogs(logs){
  if (!Array.isArray(logs)) return [];
  const byDate = {};
  logs.map(cleanLog).filter(Boolean).forEach(l => {
    if (!byDate[l.date]) byDate[l.date] = l;
    else LOG_FIELDS.forEach(f => { if (l[f.key] !== null) byDate[l.date][f.key] = l[f.key]; });
  });
  return Object.values(byDate).sort((a, b) => a.date < b.date ? -1 : 1);
}
const fmtShort = iso => new Date(iso + 'T00:00:00').toLocaleDateString('en-AU', {day:'numeric', month:'short'});
const fmtNum = v => (Math.round(v * 10) / 10).toString().replace(/\.0$/, '');
function logSummary(e){
  const logs = cleanLogs(e.logs);
  const maxOf = k => { const vs = logs.map(l => l[k]).filter(v => v !== null); return vs.length ? Math.max(...vs) : null; };
  const totalPicked = logs.reduce((s, l) => s + (l.picked || 0), 0);
  const heights = logs.filter(l => l.heightCm !== null);
  let growth = '';
  if (heights.length >= 2){
    const first = heights[0], last = heights[heights.length - 1];
    const days = Math.round((new Date(last.date) - new Date(first.date)) / 86400000);
    const diff = last.heightCm - first.heightCm;
    if (days > 0) growth = (diff >= 0 ? '+' : '') + fmtNum(diff) + ' cm in '
      + (days >= 14 ? Math.round(days / 7) + ' weeks' : days + (days === 1 ? ' day' : ' days'));
  }
  return {logs, tallest: maxOf('heightCm'), mostFlowers: maxOf('flowers'),
    mostFruit: maxOf('fruit'), totalPicked, growth};
}
function chartSVG(e, metricKey){
  const metric = CHART_METRICS.find(m => m.key === metricKey) || CHART_METRICS[0];
  const logs = cleanLogs(e.logs);
  if (!logs.length)
    return '<p class="chart-empty">🌱 Sprout says: measure it today — future you wants the graph.</p>';
  const points = logs.filter(l => l[metric.key] !== null)
    .map(l => ({date: l.date, value: l[metric.key]}));
  if (!points.length)
    return '<p class="chart-empty">🌱 No ' + esc(metric.label.toLowerCase()) + ' logged yet. Add a number above and the graph starts.</p>';
  const W = 320, H = 180, L = 36, R = 12, T = 16, B = 30;
  const iw = W - L - R, ih = H - T - B;
  const t0 = new Date(points[0].date).getTime();
  const t1 = new Date(points[points.length - 1].date).getTime();
  const x = i => points.length === 1 ? L + iw / 2
    : L + (new Date(points[i].date).getTime() - t0) / Math.max(1, t1 - t0) * iw;
  let body = '';
  if (metric.key === 'picked'){
    const maxDaily = Math.max(1, ...points.map(p => p.value));
    let running = 0;
    const totals = points.map(p => running += p.value);
    const maxTotal = Math.max(1, totals[totals.length - 1]);
    const bw = Math.max(10, Math.min(34, iw / points.length * 0.55));
    body += points.map((p, i) => {
      const h = p.value / maxDaily * ih;
      return '<rect x="' + (x(i) - bw / 2).toFixed(1) + '" y="' + (T + ih - h).toFixed(1)
        + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="3" class="chart-bar"><title>'
        + esc(fmtShort(p.date)) + ': picked ' + fmtNum(p.value) + '</title></rect>';
    }).join('');
    if (points.length > 1)
      body += '<polyline class="chart-line total" points="' + totals.map((v, i) =>
        x(i).toFixed(1) + ',' + (T + ih - v / maxTotal * ih).toFixed(1)).join(' ') + '"/>';
    body += totals.map((v, i) => '<circle class="chart-dot" cx="' + x(i).toFixed(1) + '" cy="'
      + (T + ih - v / maxTotal * ih).toFixed(1) + '" r="3.5"><title>Total picked by '
      + esc(fmtShort(points[i].date)) + ': ' + fmtNum(v) + '</title></circle>').join('');
    body += '<text class="chart-axis" x="' + L + '" y="11">bars: picked that day (max ' + fmtNum(maxDaily)
      + ') · line: running total ' + fmtNum(maxTotal) + '</text>';
  } else {
    const maxV = Math.max(1, ...points.map(p => p.value));
    const y = v => T + ih - v / maxV * ih;
    if (points.length > 1)
      body += '<polyline class="chart-line" points="' + points.map((p, i) =>
        x(i).toFixed(1) + ',' + y(p.value).toFixed(1)).join(' ') + '"/>';
    body += points.map((p, i) => '<circle class="chart-dot" cx="' + x(i).toFixed(1) + '" cy="'
      + y(p.value).toFixed(1) + '" r="4"><title>' + esc(fmtShort(p.date)) + ': '
      + fmtNum(p.value) + metric.unit + '</title></circle>').join('');
    const top = points.reduce((a, b) => b.value > a.value ? b : a, points[0]);
    body += '<text class="chart-value" x="' + Math.min(W - 4, Math.max(L, x(points.indexOf(top)))) + '" y="'
      + Math.max(10, y(top.value) - 8) + '" text-anchor="middle">' + fmtNum(top.value) + metric.unit + '</text>';
    body += '<text class="chart-axis" x="2" y="' + (T + 4) + '">' + fmtNum(maxV) + '</text>'
      + '<text class="chart-axis" x="2" y="' + (T + ih) + '">0</text>';
  }
  const labelIdx = points.length === 1 ? [0]
    : points.length === 2 ? [0, 1] : [0, Math.floor((points.length - 1) / 2), points.length - 1];
  body += [...new Set(labelIdx)].map(i =>
    '<text class="chart-axis" x="' + x(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">'
    + esc(fmtShort(points[i].date)) + '</text>').join('');
  return '<svg class="growth-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="'
    + esc(metric.label) + ' chart for ' + esc(e.name) + '">'
    + '<line class="chart-grid" x1="' + L + '" y1="' + T + '" x2="' + (W - R) + '" y2="' + T + '"/>'
    + '<line class="chart-grid" x1="' + L + '" y1="' + (T + ih) + '" x2="' + (W - R) + '" y2="' + (T + ih) + '"/>'
    + body + '</svg>';
}
function chartSection(e){
  const s = logSummary(e);
  const metric = state.chartMetric[e.uid] || 'heightCm';
  const todayLog = s.logs.find(l => l.date === todayISO()) || {};
  const tile = (label, value) => '<div class="tile"><span>' + label + '</span>'
    + (value === null || value === undefined ? '—' : value) + '</div>';
  const field = f => '<label class="log-field"><span>' + f.label + '</span>'
    + '<span class="stepper"><button type="button" data-step="-1" data-field="' + f.key + '" data-uid="' + e.uid + '" aria-label="Less ' + f.label + '">−</button>'
    + '<input type="number" inputmode="' + (f.decimal ? 'decimal' : 'numeric') + '" min="0" step="' + f.step + '"'
    + ' data-log-input="' + f.key + '" data-uid="' + e.uid + '" placeholder="—"'
    + (todayLog[f.key] != null ? ' value="' + todayLog[f.key] + '"' : '') + '>'
    + '<button type="button" data-step="1" data-field="' + f.key + '" data-uid="' + e.uid + '" aria-label="More ' + f.label + '">+</button></span></label>';
  const history = [...s.logs].reverse().map(l => {
    const bits = LOG_FIELDS.filter(f => l[f.key] !== null)
      .map(f => f.label.replace(' today', '') + ' ' + fmtNum(l[f.key]) + (f.key === 'heightCm' ? ' cm' : '')).join(' · ');
    return '<div class="log-row"><button type="button" class="log-del" data-log-del="' + l.date + '" data-uid="' + e.uid
      + '" aria-label="Delete log for ' + esc(fmtShort(l.date)) + '">×</button>'
      + '<span class="log-date">' + esc(fmtShort(l.date)) + '</span><span>' + esc(bits) + '</span></div>';
  }).join('');
  return '<details class="chart-section" data-chart="' + e.uid + '"' + (state.chartOpen[e.uid] ? ' open' : '') + '>'
    + '<summary>📈 Chart its growth' + (s.growth ? ' · ' + esc(s.growth) : '') + '</summary>'
    + '<div class="chart-body">'
    + '<div class="tiles summary-tiles">'
    + tile('Tallest so far', s.tallest === null ? null : fmtNum(s.tallest) + ' cm')
    + tile('Most flowers', s.mostFlowers === null ? null : fmtNum(s.mostFlowers))
    + tile('Most fruit & veg', s.mostFruit === null ? null : fmtNum(s.mostFruit))
    + tile('Total picked', s.logs.length ? fmtNum(s.totalPicked) : null)
    + '</div>'
    + (s.growth ? '<p class="growth-line">Growth since first measure: <b>' + esc(s.growth) + '</b></p>' : '')
    + '<div class="chips chart-chips">' + CHART_METRICS.map(m =>
        '<button type="button" data-chart-metric="' + m.key + '" data-uid="' + e.uid + '" class="'
        + (m.key === metric ? 'on' : '') + '">' + m.label + '</button>').join('') + '</div>'
    + chartSVG(e, metric)
    + '<h3 class="log-title">Log today’s numbers</h3>'
    + '<label class="log-date-field">Date <input type="date" value="' + todayISO() + '" data-log-date data-uid="' + e.uid + '"></label>'
    + '<div class="log-grid">' + LOG_FIELDS.map(field).join('') + '</div>'
    + '<button type="button" class="primary log-save" data-log-save data-uid="' + e.uid + '">Save log</button>'
    + (history ? '<h3 class="log-title">Past logs</h3>' + history : '')
    + '</div></details>';
}
function bindChartSections(){
  $$('#mine-list details[data-chart]').forEach(d => d.addEventListener('toggle', () => {
    state.chartOpen[d.dataset.chart] = d.open;
  }));
  $$('#mine-list [data-chart-metric]').forEach(b => b.onclick = () => {
    state.chartMetric[b.dataset.uid] = b.dataset.chartMetric;
    state.chartOpen[b.dataset.uid] = true;
    renderGarden();
  });
  $$('#mine-list [data-step]').forEach(b => b.onclick = () => {
    const input = document.querySelector('[data-log-input="' + b.dataset.field + '"][data-uid="' + b.dataset.uid + '"]');
    if (!input) return;
    const current = input.value === '' ? 0 : +input.value || 0;
    input.value = Math.max(0, current + (+b.dataset.step));
  });
  $$('#mine-list [data-log-date]').forEach(inp => inp.onchange = () => {
    const e = state.garden.find(x => x.uid === inp.dataset.uid);
    const log = e && cleanLogs(e.logs).find(l => l.date === inp.value);
    LOG_FIELDS.forEach(f => {
      const input = document.querySelector('[data-log-input="' + f.key + '"][data-uid="' + inp.dataset.uid + '"]');
      if (input) input.value = log && log[f.key] !== null ? log[f.key] : '';
    });
  });
  $$('#mine-list [data-log-save]').forEach(b => b.onclick = () => {
    const e = state.garden.find(x => x.uid === b.dataset.uid);
    if (!e) return;
    const dateInput = document.querySelector('[data-log-date][data-uid="' + b.dataset.uid + '"]');
    const date = (dateInput && dateInput.value) || todayISO();
    const entry = {date};
    let any = false;
    LOG_FIELDS.forEach(f => {
      const input = document.querySelector('[data-log-input="' + f.key + '"][data-uid="' + b.dataset.uid + '"]');
      const v = input && input.value !== '' ? +input.value : null;
      entry[f.key] = (v === null || isNaN(v)) ? null : Math.max(0, v);
      if (entry[f.key] !== null) any = true;
    });
    if (!any){ toast('Put at least one number in first.'); return; }
    const logs = cleanLogs(e.logs);
    const existing = logs.find(l => l.date === date);
    if (existing) LOG_FIELDS.forEach(f => { if (entry[f.key] !== null) existing[f.key] = entry[f.key]; });
    else logs.push(entry);
    e.logs = cleanLogs(logs);
    state.chartOpen[e.uid] = true;
    saveGarden(); renderGarden();
    toast('Logged for ' + e.name + ' (' + fmtShort(date) + ').');
  });
  $$('#mine-list [data-log-del]').forEach(b => b.onclick = () => {
    const e = state.garden.find(x => x.uid === b.dataset.uid);
    if (!e) return;
    if (!confirm('Delete the ' + fmtShort(b.dataset.logDel) + ' log for ' + e.name + '?')) return;
    e.logs = cleanLogs(e.logs).filter(l => l.date !== b.dataset.logDel);
    state.chartOpen[e.uid] = true;
    saveGarden(); renderGarden();
    toast('Log deleted.');
  });
}

function renderGarden(){
  const badge = $('#garden-badge');
  badge.hidden = state.garden.length === 0;
  badge.textContent = state.garden.length;
  $('#mine-empty').hidden = state.garden.length > 0;
  const now = new Date(); now.setHours(0,0,0,0);
  $('#mine-list').innerHTML = state.garden.map(e => {
    const planted = new Date(e.planted + 'T00:00:00');
    const total = e.weeks * 7;
    const elapsed = Math.max(0, Math.floor((now - planted) / 86400000));
    const left = total - elapsed;
    const pct = Math.min(100, Math.round(elapsed / total * 100));
    const status = e.weeks >= 52 ? 'long-term plant'
      : left <= 0 ? 'ready to check for harvest'
      : left + ' days to harvest';
    return '<div class="mine">'
      + '<div class="mine-head"><span class="name">' + esc(e.name) + '</span> <span class="bot">' + esc(e.botanical || '') + '</span>'
      + '<span class="when">' + esc(status) + '</span></div>'
      + '<div class="bar"><i style="width:' + pct + '%"></i></div>'
      + '<div class="meta">Planted ' + fmtDate(planted) + ' · day ' + elapsed + (e.weeks < 52 ? ' of ~' + total + ' · harvest ' + harvestDateText(e) : '') + '</div>'
      + '<div class="controls"><label class="muted small">Planted <input type="date" value="' + esc(e.planted) + '" data-date="' + e.uid + '"></label>'
      + '<button type="button" class="smallbtn danger" data-remove="' + e.uid + '">Remove</button></div>'
      + '<textarea placeholder="Bed notes — variety, where it is, what you fed it…" data-notes="' + e.uid + '">' + esc(e.notes || '') + '</textarea>'
      + chartSection(e)
      + '</div>';
  }).join('');
  $$('#mine-list [data-remove]').forEach(b => b.onclick = () => {
    const e = state.garden.find(x => x.uid === b.dataset.remove);
    if (e && confirm('Remove ' + e.name + ' from your garden?')) {
      state.garden = state.garden.filter(x => x.uid !== e.uid);
      saveGarden(); renderGarden(); toast(e.name + ' removed.');
    }
  });
  $$('#mine-list [data-date]').forEach(inp => inp.onchange = () => {
    const e = state.garden.find(x => x.uid === inp.dataset.date);
    if (e && inp.value){ e.planted = inp.value; saveGarden(); renderGarden(); }
  });
  $$('#mine-list [data-notes]').forEach(t => t.onchange = () => {
    const e = state.garden.find(x => x.uid === t.dataset.notes);
    if (e){ e.notes = t.value; saveGarden(); }
  });
  bindChartSections();
  renderJobs();
}

/* ---------- weather watch ---------- */
async function loadWeather(){
  const c = city();
  $('#wx').innerHTML = '<p class="muted pad">Checking the forecast for ' + esc(c.name) + '…</p>';
  $('#wx-advice').innerHTML = '';
  try {
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + c.lat + '&longitude=' + c.lon
      + '&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_gusts_10m_max'
      + '&hourly=soil_temperature_6cm&timezone=auto&forecast_days=7';
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    state.weather = data;
    renderWeather();
  } catch(e){
    $('#wx').innerHTML = '<p class="muted pad">Forecast unavailable (offline?). The planting guide still works.</p>';
    updateHero();
    renderJobs();
  }
}
function renderWeather(){
  const d = state.weather.daily;
  const days = d.time.map((t, i) => ({
    date: new Date(t + 'T00:00:00'),
    max: d.temperature_2m_max[i], min: d.temperature_2m_min[i],
    rain: d.precipitation_sum[i] || 0, prob: d.precipitation_probability_max[i],
    gust: d.wind_gusts_10m_max[i] || 0
  }));
  $('#wx').innerHTML = days.map((x, i) => {
    const cls = x.max >= 35 ? 'hot' : x.min <= 3 ? 'cold' : x.rain >= 5 ? 'wet' : '';
    const label = i === 0 ? 'Today' : x.date.toLocaleDateString('en-AU', {weekday:'short'});
    return '<div class="' + cls + '"><div class="d">' + label + '</div>'
      + '<div class="t">' + Math.round(x.max) + '°</div>'
      + '<div class="r">' + Math.round(x.min) + '° night</div>'
      + '<div class="r rain">' + (x.rain >= 0.5 ? '~' + Math.round(x.rain) + ' mm' : 'dry') + '</div></div>';
  }).join('');

  const advice = [];
  const hot = days.findIndex(x => x.max >= 35);
  const frost = days.findIndex(x => x.min <= 3);
  const wet = days.findIndex(x => x.rain >= 10);
  const windy = days.findIndex(x => x.gust >= 55);
  const dayName = i => i === 0 ? 'today' : i === 1 ? 'tomorrow' : days[i].date.toLocaleDateString('en-AU', {weekday:'long'});
  const young = state.garden.filter(e => (Date.now() - new Date(e.planted + 'T00:00:00')) < 21 * 86400000);
  if (hot >= 0) advice.push('<b>Heat ' + dayName(hot) + ' (' + Math.round(days[hot].max) + '°).</b> Water deeply the evening before'
    + (young.length ? ' and shade young ' + esc(young.slice(0, 3).map(e => e.name.toLowerCase()).join(', ')) : ' and shade seedlings') + '.');
  if (frost >= 0) advice.push('<b>Frost risk ' + dayName(frost) + ' (' + Math.round(days[frost].min) + '°).</b> Cover tomatoes, basil and zucchini overnight; hold off planting tender seedlings.');
  if (wet >= 0) advice.push('<span class="good"><b>Proper rain ' + dayName(wet) + ' (~' + Math.round(days[wet].rain) + ' mm).</b></span> Skip watering around it, and sow carrots and peas after it while the soil is moist.');
  if (windy >= 0) advice.push('<b>Strong gusts ' + dayName(windy) + ' (' + Math.round(days[windy].gust) + ' km/h).</b> Check stakes and ties on tomatoes and climbing beans.');
  if (!advice.length) advice.push('<span class="good"><b>Settled week.</b></span> No frost, heat or heavy rain in the forecast — good planting weather. Water new plantings in well.');

  // modelled soil temperature, averaged over the next 24 hours
  const soil = (state.weather.hourly && state.weather.hourly.soil_temperature_6cm || []).slice(0, 24).filter(v => v != null);
  if (soil.length){
    const avg = soil.reduce((a, b) => a + b, 0) / soil.length;
    const verdict = avg >= 18 ? 'warm enough for beans, corn and zucchini seed'
      : avg >= 14 ? 'fine for most seedlings; beans and corn will be slow'
      : avg >= 10 ? 'cool — peas, brassicas and leafy greens are happy, summer veg will sulk'
      : 'cold — only the hardiest winter crops will germinate';
    advice.push('Modelled soil temperature about <b>' + Math.round(avg) + '°</b> — ' + verdict + '.');
  }
  $('#wx-advice').innerHTML = advice.map(a => '<p class="advice">' + a + '</p>').join('');
  updateHero();
  renderJobs();
}
function updateHero(){
  $('#hero-sentence').innerHTML = 'Got a mystery plant or seed packet? <b>Point the camera at it.</b>';
}

/* ---------- toast (dismiss on the left, for left-handed use) ---------- */
let toastTimer = null;
function toast(msg){
  $('#toast-text').textContent = msg;
  $('#toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').hidden = true, 4200);
}
$('#toast-close').onclick = () => $('#toast').hidden = true;

/* ---------- backup ---------- */
$('#export-btn').onclick = () => {
  const safePrefs = Object.assign({}, state.prefs);
  delete safePrefs.geminiKey; delete safePrefs.apiKey; delete safePrefs.gemini_key;
  const payload = {app:"Ryder's Garden", version:1, exportedAt:new Date().toISOString(), prefs:safePrefs, garden:state.garden};
  const blob = new Blob([JSON.stringify(payload, null, 2)], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'ryders-garden-backup-' + todayISO() + '.json';
  a.click();
  URL.revokeObjectURL(a.href);
  toast('Backup downloaded.');
};
$('#import-input').onchange = ev => {
  const file = ev.target.files[0];
  if (!file) return;
  file.text().then(text => {
    const parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.garden)) throw new Error('bad format');
    // Accept both this app's format and the old Ryder's Gardens export.
    state.garden = parsed.garden.map(e => ({
      uid: e.uid || uid(),
      name: e.name || e.customName || 'Plant',
      botanical: e.botanical || e.customBotanical || '',
      weeks: e.weeks || e.harvestWeeks || 12,
      planted: e.planted || e.sowDate || todayISO(),
      notes: e.notes || '',
      logs: cleanLogs(e.logs)
    }));
    saveGarden(); renderGarden();
    toast('Imported ' + state.garden.length + ' garden records.');
  }).catch(() => toast('That file isn\'t a garden backup.'));
  ev.target.value = '';
};


/* ---------- jobs this week (My garden) ---------- */
function weekJobs(){
  const jobs = [];
  if (!state.garden.length){
    jobs.push(['Identify your first plant','Point the camera at a plant, seed packet or seeds in the Identify tab, then tap Add to My garden.','Camera','']);
    jobs.push(['Finger test, every morning','Poke your finger into the soil. Dry underneath? Water slowly until it drips out the bottom of the pot. Damp? Leave it.','Water','']);
    jobs.push(['Pick the sunniest spot','Watch where the sun is at lunch time. Most vegies want sun most of the day, near a tap.','Spot','']);
    return jobs;
  }
  jobs.push(['Finger test, every morning','Poke your finger into the soil. Dry underneath? Water slowly until it drips out the bottom of the pot. Damp? Leave it.','Water','']);
  if (state.weather && state.weather.daily){
    const d = state.weather.daily;
    const hot = d.temperature_2m_max.findIndex(v => v >= 35);
    const wet = (d.precipitation_sum || []).findIndex(v => v >= 10);
    const dayName = i => i === 0 ? 'today' : i === 1 ? 'tomorrow' : new Date(d.time[i] + 'T00:00:00').toLocaleDateString('en-AU', {weekday:'long'});
    if (hot >= 0) jobs.push(['Heat coming ' + dayName(hot) + ' (' + Math.round(d.temperature_2m_max[hot]) + '°)','Water well the evening before. Pots dry out fastest — they get first drink.','Heat','heat']);
    if (wet >= 0) jobs.push(['Rain coming ' + dayName(wet),'Skip watering and let the sky do it. Check pots are not sitting in puddles after.','Rain','']);
  }
  const soonest = [...state.garden].filter(e => e.weeks < 52).sort((a,b) => harvestDate(a) - harvestDate(b))[0];
  if (soonest) jobs.push(['First harvest: ' + soonest.name,'Expected ' + harvestDateText(soonest) + '. Keep checking — plants do not read calendars.','Harvest','']);
  jobs.push(['Look under the leaves','Once a week, peek underneath for bugs. Found some? Squash or hose them off, or ask a grown-up.','Check','']);
  return jobs;
}
function renderJobs(){
  const el = $('#week-jobs');
  if (!el) return;
  el.innerHTML = weekJobs().map(j =>
    '<div class="job"><span><span class="tt">' + esc(j[0]) + '</span><div class="why">' + esc(j[1]) + '</div></span>'
    + '<span class="tag ' + j[3] + '">' + esc(j[2]) + '</span></div>').join('');
}

/* ---------- camera identification (Gemini) ---------- */
const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/' + GEMINI_MODEL + ':generateContent';
const GEMINI_MODEL_URL = 'https://generativelanguage.googleapis.com/v1beta/models/' + GEMINI_MODEL;
const KEY_STORE = 'ryders-garden-gemini-key';
const getGeminiKey = () => { try { return (localStorage.getItem(KEY_STORE) || '').trim(); } catch(e){ return ''; } };
const ID_MODES = {
  plant:  {label:'Plant',       hint:'Fill the frame with the leaves'},
  packet: {label:'Seed packet', hint:'Get the whole packet in frame, no glare'},
  seeds:  {label:'Loose seeds', hint:'Spread seeds on white paper, coin beside them'}
};
const SPROUT = {
  nokey:   'a grown-up needs to add the Gemini key in Settings first. Then I can name your mystery plants!',
  ready:   'fill the frame with the leaves. Blurry photos make me guess, and guessing is my least favourite game.',
  packet:  'get the whole packet in frame and watch out for shiny glare. I will read the small print for you.',
  seeds:   'spread the seeds on white paper with a coin beside them. Loose seeds are tricky — I will only be guessing.',
  thinking:'thinking… looking at the leaves, the shape, the colours. One moment.',
  result:  'here is my best guess. Tap the sections to learn its story and fun facts!',
  guess:   'that one is only a guess. Growing one in a pot is the best way to find out for sure.',
  notfound:'hmm, that does not look like a plant, seed packet or seeds. Try again closer up?',
  error:   'something went wrong that time. The message below says what to try next.'
};
function setSprout(key){
  const el = $('#sprout-tip');
  if (el) el.innerHTML = '<b>Sprout says:</b> ' + esc(SPROUT[key] || SPROUT.ready);
}
function refreshIdentifySetup(){
  const hasKey = !!getGeminiKey();
  $('#id-setup').hidden = hasKey;
  if (!state.idBusy && !state.idResult) setSprout(hasKey ? (state.idMode === 'packet' ? 'packet' : state.idMode === 'seeds' ? 'seeds' : 'ready') : 'nokey');
}

/* camera stream */
let camStream = null, camStarting = false, camFacing = 'environment';
function camStatus(msg){
  const el = $('#cam-status');
  el.hidden = !msg;
  el.textContent = msg || '';
}
async function startCamera(){
  if (camStream || camStarting || state.tab !== 'identify' || document.hidden) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){
    camStatus('No camera available in this browser. Gallery still works — tap Gallery below.');
    return;
  }
  camStarting = true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {facingMode: {ideal: camFacing}}, audio: false
    });
    if (state.tab !== 'identify' || document.hidden){
      stream.getTracks().forEach(tr => tr.stop());
      return;
    }
    camStream = stream;
    const video = $('#cam-video');
    video.srcObject = stream;
    camStatus('');
    try { await video.play(); } catch(e){}
  } catch(e){
    camStream = null;
    if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError'))
      camStatus('Camera permission was not allowed. You can allow it in the browser settings, or tap Gallery below to pick a photo.');
    else if (e && (e.name === 'NotFoundError' || e.name === 'OverconstrainedError'))
      camStatus('No camera found on this device. Gallery still works — tap Gallery below.');
    else if (e && e.name === 'NotReadableError')
      camStatus('The camera is busy in another app. Close that app, or tap Gallery below.');
    else
      camStatus('The camera would not start. Gallery still works — tap Gallery below.');
  } finally {
    camStarting = false;
  }
}
function stopCamera(){
  if (camStream){ camStream.getTracks().forEach(tr => tr.stop()); camStream = null; }
  const video = $('#cam-video');
  if (video) video.srcObject = null;
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopCamera();
  else if (state.tab === 'identify') startCamera();
});
window.addEventListener('pagehide', stopCamera);

function setIdMode(mode){
  state.idMode = mode;
  $$('.modes button').forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
  $('#cam-hint').textContent = ID_MODES[mode].hint;
  clearIdResult();
  refreshIdentifySetup();
}
$$('.modes button').forEach(b => b.onclick = () => { if (!state.idBusy) setIdMode(b.dataset.mode); });

$('#flip-btn').onclick = () => {
  if (state.idBusy) return;
  camFacing = camFacing === 'environment' ? 'user' : 'environment';
  stopCamera();
  startCamera();
};
$('#gallery-btn').onclick = () => { if (!state.idBusy) $('#gallery-input').click(); };
$('#gallery-input').onchange = async ev => {
  const file = ev.target.files && ev.target.files[0];
  ev.target.value = '';
  if (!file || state.idBusy) return;
  if (!getGeminiKey()){ refreshIdentifySetup(); toast('A grown-up needs to add the Gemini key in Settings first.'); return; }
  try {
    const bmp = await loadImageFile(file);
    const shot = await imageToJpeg(bmp.source, bmp.width, bmp.height);
    if (bmp.close) bmp.close();
    identifyPhoto(shot.blob, shot.dataUrl);
  } catch(e){
    setSprout('error');
    showIdError('That photo could not be opened. Try a JPG or PNG photo from the gallery.');
  }
};
async function loadImageFile(file){
  if (window.createImageBitmap){
    try {
      const bmp = await createImageBitmap(file);
      return {source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close && bmp.close()};
    } catch(e){ /* fall through to <img> */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    return {source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url)};
  } catch(e){
    URL.revokeObjectURL(url);
    throw e;
  }
}
function imageToJpeg(source, width, height){
  const max = 1280;
  const scale = Math.min(1, max / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
  return new Promise((resolve, reject) => {
    if (canvas.toBlob) canvas.toBlob(b => b ? resolve({blob: b, dataUrl}) : reject(new Error('encode')), 'image/jpeg', 0.85);
    else resolve({blob: dataUrlToBlob(dataUrl), dataUrl});
  });
}
function dataUrlToBlob(dataUrl){
  const [head, b64] = dataUrl.split(',');
  const mime = (head.match(/:(.*?);/) || [])[1] || 'image/jpeg';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], {type: mime});
}
$('#shutter-btn').onclick = async () => {
  if (state.idBusy) return;
  if (!getGeminiKey()){
    refreshIdentifySetup();
    $('#id-setup').scrollIntoView({behavior:'smooth', block:'center'});
    toast('A grown-up needs to add the Gemini key in Settings first.');
    return;
  }
  const video = $('#cam-video');
  if (!camStream || !video.videoWidth){
    toast('Camera is not ready yet — tap Gallery to pick a photo instead.');
    startCamera();
    return;
  }
  try {
    const shot = await imageToJpeg(video, video.videoWidth, video.videoHeight);
    identifyPhoto(shot.blob, shot.dataUrl);
  } catch(e){
    setSprout('error');
    showIdError('That photo could not be taken. Try Gallery instead.');
  }
};

/* Gemini request */
function idPrompt(){
  const month = FULL[new Date().getMonth()];
  const library = window.PLANTS.map(p => p.name + ' (' + p.botanical + ')').join('; ');
  const modeLine = state.idMode === 'packet'
    ? 'The photo shows a seed packet. Read the text on the packet carefully. Fill packet.brand/depth/spacing/sow_when only with what is actually readable; leave unreadable fields as empty strings and never invent them. confidence_word should be "read off packet" when the name is clearly readable.'
    : state.idMode === 'seeds'
    ? 'The photo shows loose seeds. Loose seeds are genuinely hard to identify: keep confidence at or below 55, use confidence_word "only a guess", and say in safety that mystery seeds must never be eaten and growing one in a pot is the way to find out.'
    : 'The photo shows a plant or seedling. Use leaf shape, arrangement, stem, flowers or fruit as telltales.';
  return 'You are Sprout, a friendly garden helper for a 9-year-old beginner gardener and their parent in '
    + city().name + ', Australia (' + ZONE_NAMES[state.prefs.zoneId] + ' climate). It is currently ' + month + '.\n'
    + modeLine + '\n'
    + 'Identify what is in the photo and teach the child about it. Plain English a 9-year-old can follow, Australian spelling, metric units.\n'
    + 'Facts must be accurate and checkable. Never invent dates, places or history. If something is uncertain, say "people think..." instead of stating it as fact.\n'
    + 'If the photo does not show a plant, seedling, seed packet or seeds, set found=false, give a friendly why, and leave other fields empty (arrays empty).\n'
    + 'confidence is your honest 0-100 estimate. confidence_word must be one of "fairly sure", "probably", "only a guess", "read off packet".\n'
    + 'library_match must be an exact name from this library list, or "" if none matches well: ' + library + '\n'
    + 'safety: mention poisonous parts or lookalikes if relevant, wash hands, and that a grown-up must check before anything is eaten. If the plant is poisonous or not edible, say so clearly at the start of safety.\n'
    + 'Return ONLY a JSON object with exactly these fields: '
    + '{"found":boolean,"name":string,"variety":string,"botanical":string,"confidence":number,"confidence_word":string,'
    + '"why":string (1-2 sentences of visual telltales),'
    + '"plant_it":string (what to do with it now, here, this month),'
    + '"water":string,"harvest":string (how long until harvest/picking, e.g. "About 9 weeks"),"watch_out":string,'
    + '"library_match":string,'
    + '"packet":{"brand":string,"depth":string,"spacing":string,"sow_when":string},'
    + '"safety":string,'
    + '"history":string (2-3 sentences: where it comes from and how people first grew or used it),'
    + '"ideal_times":string (best months/season to sow or plant here, plus best time of day to water if relevant),'
    + '"fun_facts":[3 short surprising true facts],'
    + '"growing_tips":[3 short tips],'
    + '"companions":string (good neighbours and what to keep it away from),'
    + '"pests":string (common pests and a gentle kid-safe fix),'
    + '"harvest_signs":string (how to tell it is ready),'
    + '"eat_or_use":string (how to eat or use it safely, or a clear not-edible warning),'
    + '"kid_job":string (one job the child can own, starting with a first height measurement today to chart its growth, e.g. measure it weekly, pinch the tips, count the flowers)}';
}
function blobToBase64(blob){
  return blob.arrayBuffer().then(buf => {
    const bytes = new Uint8Array(buf);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000)
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  });
}
function geminiError(status){
  if (status === 400) return 'Google rejected that photo or request. Try a clearer, closer photo.';
  if (status === 401 || status === 403) return 'That Gemini key was not accepted. A grown-up should check the key in Settings.';
  if (status === 404) return 'The identification model is unavailable right now. Try again later.';
  if (status === 429) return 'The free Gemini limit is used up for now. Wait a bit and try again.';
  if (status >= 500) return 'Google had a hiccup. Wait a moment and try again.';
  return 'Identification failed (error ' + status + '). Try again.';
}
async function identifyPhoto(blob, dataUrl){
  const key = getGeminiKey();
  if (!key){ refreshIdentifySetup(); return; }
  state.idBusy = true;
  state.idAdded = false;
  setIdBusyUI(true);
  setSprout('thinking');
  clearIdResult();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 45000);
  try {
    const b64 = await blobToBase64(blob);
    const res = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: {'Content-Type':'application/json', 'x-goog-api-key': key},
      signal: ctrl.signal,
      body: JSON.stringify({
        contents: [{parts: [
          {text: idPrompt()},
          {inline_data: {mime_type: 'image/jpeg', data: b64}}
        ]}],
        generationConfig: {temperature: 0, responseMimeType: 'application/json'}
      })
    });
    if (!res.ok) throw new Error(geminiError(res.status));
    const data = await res.json();
    const text = (((data.candidates || [])[0] || {}).content || {}).parts;
    const joined = Array.isArray(text) ? text.map(part => part.text || '').join('') : '';
    if (!joined) throw new Error('Sprout could not read that photo. Try a clearer, closer one.');
    const result = normaliseResult(JSON.parse(joined.replace(/^```(?:json)?|```$/g, '').trim()));
    state.idResult = result;
    state.idPhotoUrl = dataUrl;
    renderIdResult();
    setSprout(!result.found ? 'notfound' : result.confidence < 60 ? 'guess' : 'result');
  } catch(e){
    setSprout('error');
    if (e && e.name === 'AbortError') showIdError('That took too long. Check the internet connection and try again.');
    else if (e instanceof TypeError) showIdError('No internet connection. Identification needs the internet — the rest of the app still works.');
    else if (e instanceof SyntaxError) showIdError('Sprout got a muddled answer. Try the photo again.');
    else showIdError(e.message || 'Identification failed. Try again.');
  } finally {
    clearTimeout(timer);
    state.idBusy = false;
    setIdBusyUI(false);
  }
}
function setIdBusyUI(busy){
  $('#shutter-btn').disabled = busy;
  $('#shutter-btn').classList.toggle('busy', busy);
  $('#gallery-btn').disabled = busy;
  $('#flip-btn').disabled = busy;
  $$('.modes button').forEach(b => b.disabled = busy);
}
const str = v => typeof v === 'string' ? v.trim() : '';
const strList = v => Array.isArray(v) ? v.map(str).filter(Boolean).slice(0, 4) : [];
function normaliseResult(r){
  r = r || {};
  const words = ['fairly sure','probably','only a guess','read off packet'];
  let confidence = Math.max(0, Math.min(100, Math.round(+r.confidence || 0)));
  if (state.idMode === 'seeds') confidence = Math.min(confidence, 55);
  let word = words.includes(r.confidence_word) ? r.confidence_word
    : confidence >= 80 ? 'fairly sure' : confidence >= 55 ? 'probably' : 'only a guess';
  if (state.idMode === 'seeds' && word !== 'read off packet') word = 'only a guess';
  let match = str(r.library_match);
  const exact = window.PLANTS.find(p => p.name === match)
    || window.PLANTS.find(p => p.name.toLowerCase() === match.toLowerCase());
  match = exact ? exact.name : '';
  const packet = r.packet || {};
  return {
    found: r.found !== false && !!str(r.name),
    name: str(r.name), variety: str(r.variety), botanical: str(r.botanical),
    confidence, confidence_word: word,
    why: str(r.why), plant_it: str(r.plant_it), water: str(r.water),
    harvest: str(r.harvest), watch_out: str(r.watch_out),
    library_match: match,
    packet: {brand: str(packet.brand), depth: str(packet.depth), spacing: str(packet.spacing), sow_when: str(packet.sow_when)},
    safety: str(r.safety), history: str(r.history), ideal_times: str(r.ideal_times),
    fun_facts: strList(r.fun_facts), growing_tips: strList(r.growing_tips),
    companions: str(r.companions), pests: str(r.pests),
    harvest_signs: str(r.harvest_signs), eat_or_use: str(r.eat_or_use),
    kid_job: str(r.kid_job), mode: state.idMode
  };
}
function clearIdResult(){
  state.idResult = null;
  state.idAdded = false;
  state.idPhotoUrl = null;
  const el = $('#id-result');
  el.hidden = true;
  el.innerHTML = '';
}
function showIdError(msg){
  const el = $('#id-result');
  el.hidden = false;
  el.innerHTML = '<div class="result-card error"><p class="why">' + esc(msg) + '</p>'
    + '<div class="btnrow"><button type="button" class="primary" id="id-retry">Try another</button></div></div>';
  $('#id-retry').onclick = () => { clearIdResult(); refreshIdentifySetup(); };
  el.scrollIntoView({behavior:'smooth', block:'nearest'});
}
const CAT_PIC = {Vegetables:['🥬','#e6f4d7'], Fruit:['🍎','#ffe3ec'], Herbs:['🌿','#e2f2df'], Natives:['🌼','#fff0d6'], Flowers:['🌸','#ffe3f1']};
function resultPic(r, lib){
  const n = (r.name + ' ' + r.variety).toLowerCase();
  const known = [['tomato','🍅','#ffe0d6'],['bean','🫛','#dff3d8'],['pea','🫛','#dff3d8'],['carrot','🥕','#ffe8d6'],
    ['sunflower','🌻','#fff3bf'],['basil','🌿','#e2f2df'],['lettuce','🥬','#e6f4d7'],['cucumber','🥒','#dff3e4'],
    ['zucchini','🥒','#e6f4d7'],['strawberr','🍓','#ffe3ec'],['lemon','🍋','#fff3bf'],['orange','🍊','#ffe8d6'],
    ['apple','🍎','#ffe3ec'],['corn','🌽','#fff3bf'],['pumpkin','🎃','#ffe8d6'],['potato','🥔','#f2e3d5'],
    ['chilli','🌶️','#ffe0d6'],['capsicum','🫑','#dff3d8'],['marigold','🌼','#fff0d6'],['mint','🌿','#dff3e4']];
  const hit = known.find(k => n.includes(k[0]));
  if (hit) return [hit[1], hit[2]];
  if (lib && CAT_PIC[lib.category]) return CAT_PIC[lib.category];
  if (r.mode === 'packet') return ['✉️','#dff4ff'];
  if (r.mode === 'seeds') return ['🫘','#fff0d6'];
  return ['🌱','#dff3d8'];
}
function isPoisonous(r){
  const text = (r.safety + ' ' + r.eat_or_use + ' ' + r.watch_out).toLowerCase();
  return /poison|toxic|not edible|do not eat|don't eat|never eat|inedible/.test(text);
}
function infoSection(title, bodyHtml, open){
  if (!bodyHtml) return '';
  return '<details class="info-section"' + (open ? ' open' : '') + '><summary>' + esc(title) + '</summary>'
    + '<div class="info-body">' + bodyHtml + '</div></details>';
}
function renderIdResult(){
  const r = state.idResult;
  const el = $('#id-result');
  if (!r){ el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false;
  if (!r.found){
    el.innerHTML = '<div class="result-card"><div class="rhead">'
      + (state.idPhotoUrl ? '<img class="id-thumb" src="' + state.idPhotoUrl + '" alt="Your photo">' : '')
      + '<div><div class="rname">Not a plant?</div></div></div>'
      + '<p class="why">' + esc(r.why || 'That does not look like a plant, seed packet or seeds.') + '</p>'
      + '<div class="btnrow"><button type="button" class="primary" id="id-again">Try another</button></div></div>';
    $('#id-again').onclick = () => { clearIdResult(); refreshIdentifySetup(); };
    el.scrollIntoView({behavior:'smooth', block:'nearest'});
    return;
  }
  const lib = r.library_match ? window.PLANTS.find(p => p.name === r.library_match) : null;
  const [pic, bg] = resultPic(r, lib);
  const lowConf = r.confidence < 60;
  const frame = lowConf ? 'If it really is ' + r.name + ', ' : '';
  const packetBits = [r.packet.brand && 'Brand: ' + r.packet.brand, r.packet.depth && 'Sow depth: ' + r.packet.depth,
    r.packet.spacing && 'Spacing: ' + r.packet.spacing, r.packet.sow_when && 'Packet says sow: ' + r.packet.sow_when].filter(Boolean);
  let monthStrip = '';
  if (lib){
    const months = zoneMonths(lib, state.prefs.zoneId);
    monthStrip = '<div class="strip">' + MN.map((m, i) =>
      '<span class="' + (months.includes(i + 1) ? 'y' : 'n') + (i + 1 === state.month ? ' sel' : '') + '">' + m[0] + '</span>').join('') + '</div>'
      + '<p class="muted small">Library guide: good planting months in ' + esc(city().name.split(',')[0]) + ' highlighted. '
      + esc(lib.how) + ', spacing ' + (lib.spacing >= 100 ? (lib.spacing / 100) + ' m' : lib.spacing + ' cm') + '.</p>';
  }
  const story = r.history ? '<p>' + esc(frame + r.history.charAt(0).toLowerCase() + r.history.slice(1)) + '</p>'
    + '<p class="muted small">Sprout’s research — history can be fuzzy, so treat it as probably-true.</p>' : '';
  const bestTimes = (r.ideal_times ? '<p>' + esc(r.ideal_times) + '</p>' : '') + monthStrip;
  const funFacts = r.fun_facts.length
    ? (lowConf ? '<p class="muted small">About ' + esc(r.name) + ', if that is what these are:</p>' : '')
      + r.fun_facts.map(f => '<p class="star-row"><span aria-hidden="true">⭐</span>' + esc(f) + '</p>').join('') : '';
  const growWell = [
    r.growing_tips.length ? r.growing_tips.map(tip => '<p class="tip-row">' + esc(tip) + '</p>').join('') : '',
    lib ? '<p><b>Library note:</b> ' + esc(lib.note) + '</p>' : '',
    (r.companions || lib) ? '<p><b>Good neighbours:</b> ' + esc(r.companions || lib.companions) + '</p>' : '',
    r.pests ? '<p><b>Pests:</b> ' + esc(r.pests) + '</p>' : ''
  ].join('');
  const picking = [
    r.harvest_signs ? '<p><b>Ready when:</b> ' + esc(r.harvest_signs) + '</p>' : '',
    r.eat_or_use ? '<p>' + esc(r.eat_or_use) + '</p>' : ''
  ].join('');
  el.innerHTML = '<div class="result-card">'
    + '<div class="label">Probably</div>'
    + '<div class="rhead"><span class="pic" style="background:' + bg + '">' + pic + '</span>'
    + '<div class="grow"><div class="rname">' + esc(r.name) + (r.variety ? ' — ' + esc(r.variety) : '') + '</div>'
    + (r.botanical ? '<div class="bot">' + esc(r.botanical) + '</div>' : '') + '</div>'
    + '<span class="conf-pill">' + esc(r.confidence_word) + '</span></div>'
    + (state.idPhotoUrl ? '<img class="id-photo" src="' + state.idPhotoUrl + '" alt="Your photo">' : '')
    + (isPoisonous(r) ? '<p class="danger-tile">⚠️ Careful: ' + esc(r.safety || r.eat_or_use) + '</p>' : '')
    + (r.why ? '<p class="why">' + esc(r.why) + '</p>' : '')
    + '<div class="tiles">'
    + '<div class="tile"><span>Plant it</span>' + esc(r.plant_it || 'Ask a grown-up where it should go.') + '</div>'
    + '<div class="tile"><span>Water</span>' + esc(r.water || 'Finger-test the soil every morning.') + '</div>'
    + '<div class="tile"><span>Harvest</span>' + esc(r.harvest || 'Wait and watch it grow.') + '</div>'
    + '<div class="tile"><span>Watch out</span>' + esc(r.watch_out || 'Slugs, snails and hot days.') + '</div>'
    + '</div>'
    + (packetBits.length ? '<p class="packet-row">' + packetBits.map(esc).join(' · ') + '</p>' : '')
    + (!isPoisonous(r) && r.safety ? '<p class="muted small">' + esc(r.safety) + '</p>' : '')
    + infoSection('Its story', story)
    + infoSection('Best times', bestTimes)
    + infoSection('Fun facts', funFacts)
    + infoSection('Grow it well', growWell)
    + infoSection('Picking & eating', picking)
    + (r.kid_job ? '<div class="kid-job"><span class="label">Ryder’s job</span><p>' + esc(r.kid_job) + '</p></div>' : '')
    + '<div class="btnrow">'
    + '<button type="button" class="primary" id="id-add"' + (state.idAdded ? ' disabled' : '') + '>'
    + (state.idAdded ? 'Added ✓' : 'Add to My garden') + '</button>'
    + (lib ? '<button type="button" class="primary ghost" id="id-library">See in library</button>' : '')
    + '<button type="button" class="primary ghost" id="id-again">Try another</button>'
    + '</div></div>';
  $('#id-add').onclick = addIdentifiedToGarden;
  $('#id-again').onclick = () => { clearIdResult(); refreshIdentifySetup(); if (!camStream) startCamera(); };
  const libBtn = $('#id-library');
  if (libBtn) libBtn.onclick = () => {
    state.query = lib.name;
    $('#q').value = lib.name;
    state.searchCat = 'All';
    state.openId = 'search-' + lib.name;
    $('#external').innerHTML = '';
    renderLists();
    setTab('search');
    const row = document.querySelector('[data-row="search-' + lib.name + '"]');
    if (row) row.scrollIntoView({behavior:'smooth', block:'center'});
  };
  el.scrollIntoView({behavior:'smooth', block:'nearest'});
}
function parseHarvestWeeks(text){
  const m = String(text || '').toLowerCase().match(/(\d+(?:\.\d+)?)\s*(week|month|year)/);
  if (!m) return 12;
  const n = parseFloat(m[1]);
  const weeks = m[2] === 'week' ? n : m[2] === 'month' ? n * 4.33 : n * 52;
  return Math.max(1, Math.min(104, Math.round(weeks)));
}
function addIdentifiedToGarden(){
  const r = state.idResult;
  if (!r || !r.found || state.idAdded) return;
  const lib = r.library_match ? window.PLANTS.find(p => p.name === r.library_match) : null;
  const name = r.name + (r.variety && !r.name.toLowerCase().includes(r.variety.toLowerCase()) ? ' — ' + r.variety : '');
  const notes = [
    'Identified by camera (' + ID_MODES[r.mode].label.toLowerCase() + '), ' + r.confidence_word + ' (' + r.confidence + '%).',
    r.why, r.plant_it ? 'Plant it: ' + r.plant_it : '',
    r.water ? 'Water: ' + r.water : '',
    r.watch_out ? 'Watch out: ' + r.watch_out : '',
    r.kid_job ? 'Ryder’s job: ' + r.kid_job : '',
    r.safety ? 'Safety: ' + r.safety : ''
  ].filter(Boolean).join(' ');
  state.garden.unshift({
    uid: uid(), name,
    botanical: (lib && lib.botanical) || r.botanical,
    weeks: lib ? lib.weeks : parseHarvestWeeks(r.harvest),
    planted: todayISO(), notes, logs: []
  });
  state.idAdded = true;
  saveGarden(); renderGarden(); renderJobs();
  renderIdResult();
  toast(name + ' added to your garden. Measure it today — future you wants the graph!');
}

/* Gemini key settings (stored only on this phone, never exported) */
function refreshKeyUI(){
  const hasKey = !!getGeminiKey();
  $('#gemini-key').placeholder = hasKey ? 'Key saved on this phone — paste to replace' : 'Paste key here';
  $('#key-status').textContent = hasKey
    ? 'Key saved on this phone. Identification is ready.'
    : 'No key saved yet. A grown-up pastes the free Gemini key here.';
  $('#key-remove').disabled = !hasKey;
}
$('#key-save').onclick = () => {
  const value = $('#gemini-key').value.trim();
  if (!value){ toast('Paste the key first, then tap Save key.'); return; }
  try { localStorage.setItem(KEY_STORE, value); } catch(e){ toast('Could not save the key on this phone.'); return; }
  $('#gemini-key').value = '';
  refreshKeyUI(); refreshIdentifySetup();
  toast('Gemini key saved on this phone.');
};
$('#key-test').onclick = async () => {
  const value = $('#gemini-key').value.trim() || getGeminiKey();
  if (!value){ toast('Paste the key first, then tap Test key.'); return; }
  const btn = $('#key-test');
  btn.disabled = true;
  $('#key-status').textContent = 'Testing the key…';
  try {
    const res = await fetch(GEMINI_MODEL_URL, {headers: {'x-goog-api-key': value}});
    if (res.ok){
      $('#key-status').textContent = $('#gemini-key').value.trim()
        ? 'That key works — tap Save key to keep it on this phone.'
        : 'Saved key works. Identification is ready.';
    } else {
      $('#key-status').textContent = geminiError(res.status);
    }
  } catch(e){
    $('#key-status').textContent = 'Could not test — no internet connection.';
  } finally {
    btn.disabled = false;
  }
};
$('#key-remove').onclick = () => {
  if (!getGeminiKey()) return;
  if (!confirm('Remove the Gemini key from this phone? Camera identification will stop until a key is saved again.')) return;
  try { localStorage.removeItem(KEY_STORE); } catch(e){}
  $('#gemini-key').value = '';
  refreshKeyUI(); refreshIdentifySetup();
  toast('Gemini key removed.');
};

/* ---------- wiring ---------- */
function setTab(tab){
  state.tab = tab;
  $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  ['identify','now','search','mine','settings'].forEach(t => $('#tab-' + t).hidden = t !== tab);
  window.scrollTo({top:0});
  if (tab === 'identify') startCamera(); else stopCamera();
}
$$('.tabs button').forEach(b => b.onclick = () => setTab(b.dataset.tab));
$$('[data-goto]').forEach(b => b.onclick = () => setTab(b.dataset.goto));

function applyScheme(){
  document.body.dataset.scheme = state.prefs.scheme;
  $$('#scheme-chips button').forEach(b => b.classList.toggle('on', b.dataset.schemeBtn === state.prefs.scheme));
  document.querySelector('meta[name="theme-color"]').content =
    state.prefs.scheme === 'night' ? '#14201a' : state.prefs.scheme === 'terra' ? '#b8542a' : state.prefs.scheme === 'explorer' ? '#8fd3ff' : '#3e7c3a';
}
$$('[data-scheme-btn]').forEach(b => b.onclick = () => {
  state.prefs.scheme = b.dataset.schemeBtn; savePrefs(); applyScheme();
});

function applyPlace(){
  $('#place-line').textContent = city().name + ' · ' + ZONE_NAMES[state.prefs.zoneId];
  $('#city-select').value = state.prefs.cityId;
  $('#zone-select').value = state.prefs.zoneId;
}
$('#city-select').innerHTML = CITIES.map(c => '<option value="' + c.id + '">' + esc(c.name) + '</option>').join('');
$('#city-select').onchange = e => {
  state.prefs.cityId = e.target.value;
  state.prefs.zoneId = city().zone;
  savePrefs(); applyPlace(); renderLists(); loadWeather();
};
$('#zone-select').onchange = e => {
  state.prefs.zoneId = e.target.value;
  savePrefs(); applyPlace(); renderLists();
};

const thisMonth = new Date().getMonth() + 1;
$('#months').innerHTML = MN.map((m, i) =>
  '<button type="button" data-m="' + (i + 1) + '"' + (i + 1 === thisMonth ? ' class="today"' : '') + '>' + m + '</button>').join('');
$$('#months button').forEach(b => b.onclick = () => { state.month = +b.dataset.m; state.openId = null; renderLists(); });

$('#q').oninput = e => { state.query = e.target.value; state.openId = null; renderLists(); scheduleExternal(); };

const now = new Date();
$('#dateline').textContent = now.toLocaleDateString('en-AU', {weekday:'long', day:'numeric', month:'long'})
  + ' · ' + SEASONS[now.getMonth()];

applyScheme();
applyPlace();
renderLists();
renderGarden();
renderJobs();
updateHero();
refreshKeyUI();
refreshIdentifySetup();
loadWeather();
startCamera();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('service-worker.js').catch(() => {}));
}
