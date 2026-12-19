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
  prefs: Object.assign({cityId:'werribee', zoneId:'cool_temperate', scheme:'euc'}, store.get('ryders-garden-prefs', {})),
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
}
function updateHero(days){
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

/* ---------- wiring ---------- */
function setTab(tab){
  $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  ['now','search','mine','settings'].forEach(t => $('#tab-' + t).hidden = t !== tab);
  window.scrollTo({top:0});
}
$$('.tabs button').forEach(b => b.onclick = () => setTab(b.dataset.tab));
$$('[data-goto]').forEach(b => b.onclick = () => setTab(b.dataset.goto));

function applyScheme(){
  document.body.dataset.scheme = state.prefs.scheme;
  $$('#scheme-chips button').forEach(b => b.classList.toggle('on', b.dataset.schemeBtn === state.prefs.scheme));
  document.querySelector('meta[name="theme-color"]').content =
    state.prefs.scheme === 'night' ? '#14201a' : state.prefs.scheme === 'terra' ? '#b8542a' : '#3e7c3a';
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
updateHero();
loadWeather();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('service-worker.js').catch(() => {}));
}
