'use strict';
/* Ryder's Garden — planting guide + weather watch + garden tracker.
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
const SEASON_LINE = [
  'Peak summer. Keep water up to everything and harvest daily.',
  'Late summer. Sow autumn brassicas and keep picking.',
  'Early autumn. The best planting weather of the year starts now.',
  'Mid autumn. Garlic, peas and broad beans go in.',
  'Late autumn. Plant winter greens and bare-rooted fruit soon.',
  'Early winter. Bare-rooted trees, garlic growing, peas climbing.',
  'Mid winter. Plan spring, prune fruit trees, sow peas.',
  'Late winter. Potatoes and early spring sowings under cover.',
  'Early spring. Soil warming — hold tender seedlings a little longer.',
  'Mid spring. Tomatoes out after the last frost, beans sown.',
  'Late spring. Everything warm-season goes in now.',
  'Early summer. Warm soil and long days.'
];

const store = {
  get(k, d){ try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch(e){ return d; } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }
};
const state = {
  prefs: Object.assign({cityId:'werribee', zoneId:'cool_temperate', scheme:'explorer'}, store.get('ryders-garden-prefs', {})),
  garden: store.get('ryders-garden-log', []),
  month: new Date().getMonth() + 1,
  nowCat: 'All', searchCat: 'All', query: '',
  weather: null, openId: null
};
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const city = () => CITIES.find(c => c.id === state.prefs.cityId) || CITIES[0];
const savePrefs = () => store.set('ryders-garden-prefs', state.prefs);
if (!state.prefs.kidLook){ state.prefs.scheme = 'explorer'; state.prefs.kidLook = true; savePrefs(); }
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
  state.garden.unshift({uid: uid(), name: p.name, botanical: p.botanical, weeks: p.weeks, planted: todayISO(), notes: ''});
  saveGarden(); renderGarden();
  toast(p.name + ' added to your garden. Harvest ' + harvestDateText(state.garden[0]) + '.');
}
function addCustomToGarden(name, botanical){
  state.garden.unshift({uid: uid(), name, botanical, weeks: 12, planted: todayISO(), notes: 'From iNaturalist search — no curated harvest estimate, adjust as it grows.'});
  saveGarden(); renderGarden();
  toast(name + ' added to your garden.');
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
  updateHero(days);
  renderStart();
}
function updateHero(days){
  if (!state.garden.length){
    $('#hero-sentence').innerHTML = 'Five easy plants, one sunny spot, and a watering can. <b>Start there.</b>';
    return;
  }
  const m = new Date().getMonth();
  let line = SEASON_LINE[m];
  const goodNow = window.PLANTS.filter(p => zoneMonths(p, state.prefs.zoneId).includes(m + 1) && p.category === 'Vegetables').slice(0, 3);
  if (goodNow.length && (m >= 9 || m <= 1)) {
    line = SEASON_LINE[m].replace(/\.$/, '') + ' — <b>' + goodNow.map(p => p.name.toLowerCase()).join(', ') + '</b> are all good to plant.';
  }
  if (days){
    const hot = days.findIndex(x => x.max >= 37);
    const frost = days.findIndex(x => x.min <= 2);
    if (hot >= 0) line += ' Heat coming ' + (hot === 0 ? 'today' : hot === 1 ? 'tomorrow' : days[hot].date.toLocaleDateString('en-AU', {weekday:'long'})) + ' — shade cloth ready.';
    else if (frost >= 0) line += ' Frost risk this week — cover anything tender.';
  }
  $('#hero-sentence').innerHTML = line;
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
  const payload = {app:"Ryder's Garden", version:1, exportedAt:new Date().toISOString(), prefs:state.prefs, garden:state.garden};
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
      notes: e.notes || ''
    }));
    saveGarden(); renderGarden();
    toast('Imported ' + state.garden.length + ' garden records.');
  }).catch(() => toast('That file isn\'t a garden backup.'));
  ev.target.value = '';
};


/* ---------- start my garden (first garden, for a beginner) ---------- */
const STARTERS = [
  {name:'Radish', pic:'🫜', bg:'#ffe3ec', blurb:'Fastest win in gardening. Seeds in, radishes out.', where:'Bed or a wide pot', buy:'Radish seeds', price:4, when:'~4 weeks', whenNote:'first harvest'},
  {name:'Dwarf beans', pic:'🫛', bg:'#dff3d8', blurb:'Big seeds, easy to plant, beans you can eat off the bush.', where:'Big pot or bed', buy:'Dwarf bean seeds', price:4, when:'~8 weeks', whenNote:'picking'},
  {name:'Cherry tomatoes', pic:'🍅', bg:'#ffe0d6', blurb:'One seedling, one tall stake, snacks all summer.', where:'Biggest pot, full sun', buy:'Cherry tomato seedling + tall stake', price:9, when:'~9 weeks', whenNote:'first red ones'},
  {name:'Basil', pic:'🌿', bg:'#e2f2df', blurb:'Lives next to the tomato. Pinch the tops, smell your fingers.', where:'In with the tomato', buy:'Basil seedling', price:4, when:'~6 weeks', whenNote:'picking leaves'},
  {name:'Sunflowers', pic:'🌻', bg:'#fff3bf', blurb:'Taller than you by February. Measure yourself against them.', where:'Bed, along a fence', buy:'Sunflower seeds', price:4, when:'~10 weeks', whenNote:'flowers'},
  {name:'Lettuce', pic:'🥬', bg:'#e6f4d7', blurb:'Pick the outside leaves and it keeps growing more.', where:'Shady end of the bed or a pot', buy:'Lettuce seedlings (punnet)', price:5, when:'~7 weeks', whenNote:'picking leaves'},
  {name:'Zucchini', pic:'🥒', bg:'#e6f4d7', blurb:'Grows like a monster. One plant is plenty — check it every day.', where:'Bed only, lots of room', buy:'Zucchini seedling', price:4, when:'~8 weeks', whenNote:'picking'},
  {name:'Cucumber', pic:'🥒', bg:'#dff3e4', blurb:'Climbs up a trellis. Pick them small and crunchy.', where:'Bed with something to climb', buy:'Cucumber seedling + trellis', price:12, when:'~8 weeks', whenNote:'picking'},
  {name:'Marigolds', pic:'🌼', bg:'#fff0d6', blurb:'Orange flowers that help keep bugs away from your vegies.', where:'Pots and bed edges', buy:'Marigold seedlings (punnet)', price:5, when:'~8 weeks', whenNote:'flowers'},
  {name:'Carrots', pic:'🥕', bg:'#ffe8d6', blurb:'Slow and sneaky — you only find out at the end. Worth the wait.', where:'Bed or a deep pot', buy:'Carrot seeds', price:4, when:'~12 weeks', whenNote:'the big reveal'}
];
const startState = Object.assign(
  {space:['pots','bed'], picked:['Radish','Dwarf beans','Cherry tomatoes','Basil','Sunflowers'], ticked:[], plantedDate:null},
  store.get('ryders-garden-start', {}));
const saveStart = () => store.set('ryders-garden-start', startState);
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

function shoppingItems(){
  const items = [];
  if (startState.space.includes('pots')) items.push({id:'potting-mix', label:'Potting mix, big bag (50 L)', why:'For filling the pots', price:18});
  if (startState.space.includes('bed')) items.push({id:'compost', label:'Compost or soil improver, 1 bag', why:'Mix into the garden bed before planting', price:14});
  items.push({id:'mulch', label:'Mulch', why:'A blanket on the soil so it does not dry out', price:12});
  STARTERS.filter(s => startState.picked.includes(s.name)).forEach(s =>
    items.push({id:'buy-' + slug(s.name), label:s.buy, why:s.where, price:s.price}));
  items.push({id:'watering-can', label:'Watering can', why:'Your size, not a grown-up one', price:10});
  items.push({id:'tools', label:'Trowel + gloves', why:'Your own tools', price:15});
  items.push({id:'labels', label:'Plant labels + pencil', why:'So you remember what is what', price:5});
  return items;
}
function plantingDayAdvice(){
  if (!state.weather) return 'Checking the weather for the best planting day…';
  const d = state.weather.daily;
  const days = d.time.map((t, i) => ({date:new Date(t + 'T00:00:00'), max:d.temperature_2m_max[i], rain:d.precipitation_sum[i] || 0}));
  const heatSoon = days.slice(0, 3).some(x => x.max >= 35);
  const good = days.findIndex((x, i) => i > 0 && x.max <= 32 && x.rain < 15 && !(heatSoon && i < 3));
  const fmt = x => x.date.toLocaleDateString('en-AU', {weekday:'long'});
  if (heatSoon && good > 0)
    return 'It is going to be <b>' + Math.round(Math.max(...days.slice(0,3).map(x => x.max))) + '°</b> in the next few days — too hot for baby plants. '
      + 'Shop first, keep seedlings in the shade with a drink of water, and plant on <b>' + fmt(days[good]) + '</b> when it cools to ' + Math.round(days[good].max) + '°.';
  if (days[0].max <= 32)
    return 'Good planting weather. Plant in the <b>late afternoon</b> so new plants get a cool night to settle in, then water them in well.';
  return 'Wait for a cooler day (under about 32°) before planting, and plant in the late afternoon.';
}
function weekJobs(){
  const jobs = [];
  const planted = state.garden.length > 0;
  if (!planted){
    jobs.push(['Pick the sunniest spot','Watch where the sun is at lunch time. Your plants want sun most of the day, near a tap.','Spot','']);
    jobs.push(['Do the shopping','Tick the list off at the shop.','Shop','']);
    jobs.push(['Plant on the good day','See planting day above. Water everything in well when it goes in.','Plant','']);
    return jobs;
  }
  jobs.push(['Finger test, every morning','Poke your finger into the soil. Dry underneath? Water slowly until it drips out the bottom of the pot. Damp? Leave it.','Water','']);
  if (state.weather){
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
function renderStart(){
  $('#start-intro').innerHTML = '<p class="start-lead">'
    + (state.garden.length
      ? 'Your garden is growing. Keep up the finger test, watch the weather jobs below, and add a new plant whenever you are ready.'
      : 'You do not need much to start. <b>Five easy plants, your pots and bed, and a watering can.</b> Here is exactly what to get.')
    + '</p>';
  const spaces = [['pots','Pots'],['bed','Garden bed']];
  $('#space-chips').innerHTML = spaces.map(([id, label]) =>
    '<button type="button" data-space="' + id + '" class="' + (startState.space.includes(id) ? 'on' : '') + '">' + label + '</button>').join('');
  $$('#space-chips button').forEach(b => b.onclick = () => {
    const id = b.dataset.space;
    startState.space = startState.space.includes(id)
      ? startState.space.filter(x => x !== id) : [...startState.space, id];
    if (!startState.space.length) startState.space = [id];
    saveStart(); renderStart();
  });
  $('#space-note').textContent = startState.space.length === 2
    ? 'Pots for the tomato and basil, bed for the big growers. Best of both.'
    : startState.space[0] === 'pots' ? 'Everything in pots — use the biggest ones you have for tomatoes and beans.'
    : 'Everything in the bed — give zucchini and sunflowers the back row so they do not shade the rest.';
  $('#starter-plants').innerHTML = STARTERS.map(s => {
    const on = startState.picked.includes(s.name);
    return '<button type="button" class="pick' + (on ? ' on' : '') + '" data-pick="' + esc(s.name) + '">'
      + '<span class="pic" style="background:' + s.bg + '">' + s.pic + '</span>'
      + '<span><span class="tt">' + esc(s.name) + '</span><div class="why">' + esc(s.blurb) + ' ' + esc(s.where) + '.</div></span>'
      + '<span class="when"><b>' + esc(s.when) + '</b>' + esc(s.whenNote) + '</span>'
      + '<span class="box">' + (on ? '✓' : '') + '</span></button>';
  }).join('');
  $$('#starter-plants [data-pick]').forEach(b => b.onclick = () => {
    const name = b.dataset.pick;
    startState.picked = startState.picked.includes(name)
      ? startState.picked.filter(x => x !== name) : [...startState.picked, name];
    saveStart(); renderStart();
  });
  const items = shoppingItems();
  $('#shopping-list').innerHTML = items.map(it => {
    const done = startState.ticked.includes(it.id);
    return '<button type="button" class="pick' + (done ? ' on' : '') + '" data-shop="' + it.id + '">'
      + '<span class="box">' + (done ? '✓' : '') + '</span>'
      + '<span><span class="tt">' + esc(it.label) + '</span><div class="why">' + esc(it.why) + '</div></span>'
      + '<span class="when"><b>~$' + it.price + '</b></span></button>';
  }).join('');
  $$('#shopping-list [data-shop]').forEach(b => b.onclick = () => {
    const id = b.dataset.shop;
    startState.ticked = startState.ticked.includes(id)
      ? startState.ticked.filter(x => x !== id) : [...startState.ticked, id];
    saveStart(); renderStart();
  });
  const left = items.filter(it => !startState.ticked.includes(it.id)).reduce((s, it) => s + it.price, 0);
  const starCount = items.length ? Math.round(startState.ticked.filter(id => items.some(it => it.id === id)).length / items.length * 5) : 0;
  $('#shopping-stars').innerHTML = [0,1,2,3,4].map(i => '<span class="' + (i < starCount ? 'on' : '') + '">⭐</span>').join('');
  $('#sprout-tip').innerHTML = '<b>Sprout says:</b> ' + (
    state.garden.length ? 'finger in the soil every morning. Dry underneath? Time for a drink.'
    : left === 0 ? 'shopping done! Now wait for planting day — baby plants hate hot days.'
    : startState.ticked.length ? 'good ticking. ' + items.filter(it => !startState.ticked.includes(it.id)).length + ' things left on the list.'
    : 'pick the plants that look fun. Radishes are ready first — about 4 weeks!');
  $('#shopping-total').textContent = left === 0 ? 'All done!' : '~$' + left;
  $('#planting-day').innerHTML = '<p class="advice">' + plantingDayAdvice() + '</p>';
  $('#plant-starter-btn').textContent = startState.plantedDate ? 'Planted ' + fmtDate(new Date(startState.plantedDate + 'T00:00:00')) + ' — add more' : 'We planted them!';
  $('#week-jobs').innerHTML = weekJobs().map(j =>
    '<div class="job"><span><span class="tt">' + esc(j[0]) + '</span><div class="why">' + esc(j[1]) + '</div></span>'
    + '<span class="tag ' + j[3] + '">' + esc(j[2]) + '</span></div>').join('');
}
$('#plant-starter-btn').onclick = () => {
  const names = startState.picked.filter(n => !state.garden.some(e => e.name === n));
  names.forEach(n => {
    const p = window.PLANTS.find(x => x.name === n);
    if (p) state.garden.unshift({uid:uid(), name:p.name, botanical:p.botanical, weeks:p.weeks, planted:todayISO(), notes:''});
  });
  startState.plantedDate = todayISO();
  saveStart(); saveGarden(); renderGarden(); renderStart(); updateHero(state.weather ? undefined : undefined);
  toast(names.length ? 'Planted! ' + names.join(', ') + ' are in My garden.' : 'Those are already in your garden.');
};

/* ---------- wiring ---------- */
function setTab(tab){
  $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  ['start','now','search','mine','settings'].forEach(t => $('#tab-' + t).hidden = t !== tab);
  window.scrollTo({top:0});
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
renderStart();
updateHero();
loadWeather();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('service-worker.js').catch(() => {}));
}
