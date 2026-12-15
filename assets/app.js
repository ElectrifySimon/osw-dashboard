/* Offshore wind dashboard — rendering.
   Data layer: window.__DATA__ (one JSON, inlined at build).
   Every figure on the page is computed here from that object. */
(() => {
  'use strict';
  const D = window.__DATA__;
  const S = D.series, T = D.tables, X = D.derived;

  /* ---------- small helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const cssv = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const arr = (r, i) => (r && r.length > i ? r[i] : null);
  const num = v => (v === null || v === undefined || v === '' || Number.isNaN(v)) ? 'n/a' : v;

  const nf = new Intl.NumberFormat('en-GB');
  function fmt(v, dec = 0) {
    if (v === null || v === undefined || Number.isNaN(v)) return 'n/a';
    const a = Math.abs(v);
    if (a >= 10000 && dec === 0) return nf.format(Math.round(v));
    if (dec === 0) return nf.format(Math.round(v));
    return nf.format(Number(v.toFixed(dec)));
  }
  function compact(v) {
    const a = Math.abs(v);
    if (a >= 1e6) return (v / 1e6).toFixed(a >= 1e7 ? 0 : 1) + 'm';
    if (a >= 1e4) return nf.format(Math.round(v));
    if (a >= 1000) return nf.format(Math.round(v));
    return fmt(v, a < 10 ? 2 : 1);
  }
  const signPct = v => (v > 0 ? '+' : '') + v.toFixed(1) + '%';

  /* ---------- theme ---------- */
  const THEME_KEY = 'osw-theme';
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    localStorage.setItem(THEME_KEY, t);
    const b = $('#themeLabel');
    if (b) b.textContent = t === 'dark' ? 'Light' : 'Dark';
    const btn = $('#theme');
    if (btn) btn.setAttribute('aria-label', t === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    window.dispatchEvent(new Event('osw-theme'));
  }
  const savedTheme = localStorage.getItem(THEME_KEY);
  applyTheme(savedTheme || 'light');

  /* ---------- chart primitives (read tokens at call time) ---------- */
  function tokens() {
    return {
      ink: cssv('--ink'), muted: cssv('--muted'), line: cssv('--line'),
      accent: cssv('--accent'), surface: cssv('--surface'), soft: cssv('--accent-soft'),
      warn: cssv('--warn'),
    };
  }
  let t0 = {};
  function topShare(n) {
    const rows = (T.potential_table.rows || []).map(r => r[2] + r[3]).sort((a, b) => b - a);
    const tot = rows.reduce((a, b) => a + b, 0);
    return tot ? Math.round(100 * rows.slice(0, n).reduce((a, b) => a + b, 0) / tot) : 0;
  }
  const PALETTE = () => {
    const t = tokens();
    return ['#0073a7', '#f3913a', '#0b7c7f', '#c3ccd4', '#c3ccd4', '#c3ccd4', '#c3ccd4', '#c3ccd4'];
  };

  function axisCommon(t) {
    return {
      axisLine: { show: false }, axisTick: { show: false },
      axisLabel: { color: t.muted, fontSize: 11, fontFamily: "Instrument Sans" },
      splitLine: { show: false },
    };
  }
  function catAxis(t, data, extra = {}) {
    return Object.assign({
      type: 'category', data, boundaryGap: true,
      axisLine: { show: false }, axisTick: { show: false },
      axisLabel: { color: t.muted, fontSize: 11, fontFamily: "Instrument Sans", hideOverlap: true, width: 168, overflow: 'break', lineHeight: 12 },
      splitLine: { show: false },
    }, extra);
  }
  function valAxis(t, extra = {}) {
    return Object.assign({
      type: 'value',
      axisLine: { show: false }, axisTick: { show: false },
      axisLabel: { color: t.muted, fontSize: 11, fontFamily: "Instrument Sans", formatter: v => compact(v) },
      splitLine: { show: true, lineStyle: { color: t.line, width: 1 } },
    }, axisName(), extra);
  }
  function axisName() {
    const m = (window.__axisUnit || '').match(/\(([^)]+)\)/);
    if (!m) return {};
    const name = m[1].split(',')[0].trim();
    return {
      name: name, nameLocation: 'end', nameGap: 12,
      nameTextStyle: { color: t0.muted, fontSize: 10.5, align: 'left' },
    };
  }
  function xValAxis(t, extra = {}) {
    const nm = axisName();
    if (nm.name) { nm.nameLocation = 'start'; nm.nameGap = 10; nm.nameTextStyle.align = 'left'; nm.nameTextStyle.verticalAlign = 'bottom'; }
    const a = valAxis(t, Object.assign({ splitLine: { show: false } }, extra));
    return Object.assign(a, nm);
  }
  function base(t, grid = {}) {
    return {
      animationDuration: 480,
      textStyle: { fontFamily: "Instrument Sans", color: t.ink, fontSize: 12 },
      grid: Object.assign({ left: 8, right: 26, top: 46, bottom: 18, containLabel: true }, grid),
      tooltip: {
        trigger: 'axis', confine: true,
        backgroundColor: t.surface, borderColor: t.line, borderWidth: 1,
        textStyle: { color: t.ink, fontSize: 12, fontFamily: "Instrument Sans" },
        padding: [8, 10], extraCssText: 'box-shadow:0 8px 24px -12px rgba(0,0,0,.35);border-radius:8px;',
        axisPointer: { type: 'line', lineStyle: { color: t.line, width: 1 } },
      },
      legend: {
        bottom: 0, left: 0, icon: 'circle', itemWidth: 7, itemHeight: 7, itemGap: 14,
        textStyle: { color: t.muted, fontSize: 11, fontFamily: "Instrument Sans" },
        type: 'scroll', pageIconSize: 9, pageTextStyle: { color: t.muted, fontSize: 10 },
      },
    };
  }
  const areaStyle = (t, op = 0.11) => ({
    color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
      { offset: 0, color: hexa(t.accent, op + 0.06) },
      { offset: 1, color: hexa(t.accent, 0.01) },
    ]),
  });
  function hexa(hex, a) {
    const h = hex.replace('#', '');
    const s = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
    const n = parseInt(s, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  const charts = new Map(); // id -> instance

  function unitAtTop(opt) {
    const t = tokens();
    const val = a => a && (Array.isArray(a) ? a[0] : a);
    const xa = val(opt.xAxis), ya = val(opt.yAxis);
    let name = null;
    if (ya && ya.type === 'value' && ya.name) { name = ya.name; delete ya.name; }
    else if (xa && xa.type === 'value' && xa.name) { name = xa.name; delete xa.name; }
    if (!name) {
      const m = (window.__axisUnit || '').match(/\(([^)]+)\)/);
      if (m) name = m[1].split(',')[0].trim();
    }
    if (name) {
      opt.graphic = (opt.graphic || []).filter(el => el.id !== 'unit').concat([{
        id: 'unit', type: 'text', left: 0, top: 0, silent: true,
        style: { text: name, fill: t.muted, fontSize: 10.5, fontWeight: 600, fontFamily: 'Instrument Sans' },
      }]);
      opt.grid = Object.assign({ left: 10, right: 26, top: 40, bottom: 18 }, opt.grid || {}, { top: Math.max((opt.grid || {}).top || 0, 40) });
    }
    return opt;
  }
  /* the unit sits on the value axis start, not on the card edge */
  function placeUnit(c) {
    const grid = c.getModel() && c.getModel().getComponent('grid');
    const rect = grid && grid.coordinateSystem && grid.coordinateSystem.getRect();
    if (!rect) return;
    const o = c.getOption();
    const cur = (o.graphic && o.graphic[0] && o.graphic[0].elements || []).find(el => el.id === 'unit');
    if (!cur) return;
    c.setOption({ graphic: [{ id: 'unit', type: 'text', left: Math.round(rect.x),
      top: Math.max(4, Math.round(rect.y) - 20), silent: true, style: cur.style }] }, { silent: true, lazyUpdate: false });
  }
  function mount(id, build) {
    const el = document.getElementById(id);
    if (!el) return;
    if (charts.has(id)) { charts.get(id).resize(); return; }
    const c = echarts.init(el, null, { renderer: 'canvas' });
    c.setOption(unitAtTop(build()));
    placeUnit(c);
    charts.set(id, c);
  }
  function remountAll() {
    charts.forEach((c, id) => {
      const el = document.getElementById(id);
      if (!el) return;
      c.setOption(unitAtTop(buildById[id]()), true);
      placeUnit(c);
    });
  }
  const buildById = {};
  function reg(id, fn) { buildById[id] = fn; }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-zoom]');
    if (!b) return;
    const src = document.querySelector('#card-' + b.dataset.zoom + ' svg');
    if (!src) return;
    const wrap = document.createElement('div');
    wrap.className = 'zoomlayer';
    wrap.innerHTML = `<div class="zoominner">${src.outerHTML}</div>`;
    wrap.querySelector('svg').setAttribute('width', '1180');
    wrap.querySelector('svg').setAttribute('height', '340');
    wrap.addEventListener('click', () => wrap.remove());
    document.body.appendChild(wrap);
  });

  window.addEventListener('osw-theme', () => {
    if (charts.size) remountAll();
    document.querySelectorAll('[data-theme-drawn]').forEach(el => { delete el.dataset.done; el.innerHTML = ''; });
    if (document.querySelector('[data-theme-drawn]')) { mountTab(current); setTimeout(markSwipable, 400); }
    if (document.getElementById('map') && document.getElementById('map').querySelector('svg')) drawMap();
  });
  let rt;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => charts.forEach(c => { c.resize(); placeUnit(c); }), 160);
  });

  /* ---------- panels ---------- */
  const PANELS = [
    /* overview */
        { tab: 'overview', id: 'map3', span: 'full', h: 'hauto', title: "Offshore wind phases by stage, February 2026", unit: "GW · phases of 100 MW and above", src: 'Global Wind Power Tracker, Global Energy Monitor, February 2026 release. Shelved and cancelled projects excluded', draw: 'pipeline' },
    { tab: 'overview', id: 'capacity', span: 'two', h: 'h330', title: "Installed offshore wind capacity, 2016 to 2025", unit: "GW · cumulative · world", src: 'IRENA (2026b), Renewable energy statistics', draw: 'capacity' },
    { tab: 'overview', id: 'regions', span: 'third', h: 'h330', title: "Installed capacity by region, 2025", unit: "GW · world", src: 'IRENA (2026b)', draw: 'regions' },
    { tab: 'overview', id: 'generation', span: 'half', h: 'h300', title: "Offshore wind generation, 2010 to 2024", unit: "TWh · world", src: 'IRENA (2026b)', draw: 'generation' },
    { tab: 'overview', id: 'gentop', span: 'half', h: 'h300', title: "Generation by country and area, 2024", unit: "TWh", src: 'IRENA (2026b)', draw: 'gentop' },
    { tab: 'overview', id: 'gap', span: 'third', h: 'h300', title: "Annual capacity additions against the 2030 pathway", unit: "GW/year", src: 'IRENA and GRA (2026)', draw: 'gap' },
    { tab: 'overview', id: 'ambition', span: 'third', h: 'h300', title: "Installed capacity against the 2030 pathway, 2025", unit: "GW", src: 'IRENA and GRA (2026)', draw: 'ambition' },
    { tab: 'overview', id: 't-overview', span: 'third', h: 'hauto', title: "Headline measures and reference years", unit: "GW · TWh · MW · USD/kWh", src: 'IRENA (2026a); ESMAP (2021)', kind: 'summary' },

    /* outlook */
    { tab: 'outlook', id: 'outlook-additions', span: 'half', h: 'h330', title: "Additions against the 81 GW requirement, 2017 to 2025", unit: "GW a year · world · annual additions", src: 'IRENA (2026b), Renewable energy statistics 2026; IRENA, COP31 Presidency and GRA (2026) for the 2030 pathway requirement.', desc: "No year since 2017 reached the requirement. The best was 19.9 GW in 2021; 2025 added 8.4 GW, 10% of the 81 GW a year the pathway needs." },
    { tab: 'outlook', id: 'outlook-invest', span: 'half', h: 'h330', title: "Cumulative investment gap at the 2025 build rate", unit: "USD bn · 2017 to 2025 · at USD 2,931/kW", src: 'IRENA (2026b); IRENA (2026c), Renewable power generation costs 2025, installed cost USD 2,931/kW; IRENA, COP31 Presidency and GRA (2026). Own calculation.', desc: "Each year's shortfall against the requirement valued at the 2025 installed cost of USD 2,931/kW. The 2025 gap alone is USD 213 bn." },
    { tab: 'outlook', id: 'outlook-path', span: 'full', h: 'h330', title: "Capacity at the 2025 build rate to 2030", unit: "GW · world · 2025 to 2030", src: 'IRENA (2026b), Renewable energy statistics 2026; IRENA, COP31 Presidency and GRA (2026). Extrapolation at 8.4 GW a year and a straight line to the 494 GW pathway, own calculation.', desc: "Additions held at the 2025 rate of 8.4 GW a year reach 133 GW in 2030. The pathway asks for 494 GW." },

    /* resource */
    { tab: 'resource', id: 'map2', span: 'full', h: 'hauto', title: "Technical potential by country", unit: "GW · 2021 dataset", src: 'ESMAP (2021), Offshore wind technical potential. Sea depth bands: Natural Earth 10m bathymetry (public domain)', draw: 'map2'  , desc: 'Countries shaded by the technical potential of their waters.' , note: 'Technical potential here is water within 200 km of shore with winds above 7 m/s at 100 m. ESMAP counts fixed foundations below 50 m and floating from 50 to 1,000 m.' },    { tab: 'parked', id: 'map5', span: 'full', h: 'hauto', title: "Floating share of technical potential by country", unit: "% · 2021 dataset", src: 'ESMAP (2021), Offshore wind technical potential. Sea depth bands: Natural Earth 10m bathymetry (public domain)', draw: 'map5', desc: 'Countries shaded by the share of their technical potential that requires floating turbines, which rises with water depth.' , note: 'Technical potential here is water within 200 km of shore with winds above 7 m/s at 100 m. ESMAP counts fixed foundations below 50 m and floating from 50 to 1,000 m.' },
    { tab: 'resource', id: 'potregion', span: 'half', h: 'h330', title: "Technical potential by region, fixed and floating", unit: "GW · World Bank regions", src: 'ESMAP (2021)', draw: 'potregion'  , desc: 'Technical potential by region, split between fixed and floating foundations.' , note: 'Technical potential here is water within 200 km of shore with winds above 7 m/s at 100 m. ESMAP counts fixed foundations below 50 m and floating from 50 to 1,000 m.' },
    { tab: 'resource', id: 't-potential', span: 'full', h: 'hauto', title: "Technical potential by country and area", unit: "GW · all entries", src: 'ESMAP (2021)', kind: 'table' , note: 'Technical potential here is water within 200 km of shore with winds above 7 m/s at 100 m. ESMAP counts fixed foundations below 50 m and floating from 50 to 1,000 m.' },

    /* technology */
    { tab: 'technology', kind: 'divider', id: 'tech-dep', label: 'Deployment and scale', note: 'Capacity additions, average machine size and project size move together, and together they set the demand for vessels, blades and cable.' },
    { tab: 'technology', id: 'additions', span: 'half', h: 'h300', title: "Annual capacity additions, 2010 to 2025", unit: "GW/year", src: 'IRENA (2026b)', draw: 'additions'  },
    { tab: 'technology', id: 'turbine', span: 'half', h: 'h300', title: "Average turbine capacity, 2010 to 2025", unit: "MW · weighted average · 5th to 95th percentile band", src: 'IRENA (2026c)', draw: 'turbine'  },
    { tab: 'technology', id: 'size', span: 'half', h: 'h300', title: "Average offshore wind farm capacity", unit: "MW · mean per project", src: 'IRENA (2026c)', draw: 'size'  },
    { tab: 'technology', kind: 'divider', id: 'tech-inv', label: 'Innovation and industry' },
    { tab: 'technology', id: 'patents', span: 'half', h: 'h300', title: "Patent families by technology component", unit: "families · international", src: 'IRENA (2026a)', draw: 'patents'  },
    /* costs */
    { tab: 'costs', kind: 'lead', id: 'costs-lead', text: 'Costs fell for a decade, then flattened as materials, vessels and financing tightened. Building cost, running cost and the price of money now explain most of the difference between markets.' },
    { tab: 'costs', kind: 'divider', id: 'cost-perf', label: 'Cost and performance', note: 'Installed cost, levelised price and capacity factor describe one project from three angles: what it costs to build, what it costs to produce, and how much it produces.' },
    { tab: 'costs', id: 'lcoe', span: 'full', h: 'h330', title: "Levelised electricity price, 2010 to 2025", unit: "per kWh · real, 2025 US dollars · global and regional", src: 'IRENA (2026c)', draw: 'lcoe'  , desc: 'Levelised price per kWh, globally and by region, in real 2025 US dollars.' },
    { tab: 'costs', id: 'breakdown', span: 'third', h: 'h330', title: "Capital expenditure split by component, %", unit: "%", src: 'IRENA (2026c)', draw: 'breakdown'  },
    { tab: 'costs', id: 'tic', span: 'third', h: 'h300', title: "Installed capex, 2010 to 2025", unit: "per kW · real, 2025 US dollars · weighted average · 5th to 95th percentile band", src: 'IRENA (2026c)', draw: 'tic'  , desc: 'Installed capex per kW, with the 5th to 95th percentile band.' },
    { tab: 'costs', id: 'cf', span: 'third', h: 'h300', title: "Capacity factor of new projects, 2010 to 2025, %", unit: "% · newly commissioned", src: 'IRENA (2026c)', draw: 'cf'  , desc: 'Capacity factor of newly commissioned projects.' },
    { tab: 'costs', kind: 'divider', id: 'cost-fin', label: 'Operation and finance', note: 'Running costs and financing rates feed the price a developer offers, and both vary more between markets than between years.' },
    { tab: 'costs', id: 'omtrend', span: 'third', h: 'h300', title: "Fixed O&M expenditure, 2010 to 2025", unit: "per kW/year · real, 2025 US dollars", src: 'IRENA (2026c)', draw: 'omtrend'  , desc: 'Fixed running cost per kW per year.' },
    { tab: 'costs', id: 'omcountry', span: 'third', h: 'h300', title: "Fixed O&M expenditure by country, 2025", unit: "per kW/year · real, 2025 US dollars", src: 'IRENA (2026c)', draw: 'omcountry'  , desc: 'Fixed running cost per kW per year by country.' },
    { tab: 'costs', id: 'invest', span: 'third', h: 'h300', title: "Annual offshore wind investment", unit: "USD billion/year · real, 2025 US dollars", src: 'IRENA (2026c)', draw: 'invest'  , desc: 'Annual investment, in real 2025 US dollars.' },
    { tab: 'costs', id: 'wacc', span: 'third', h: 'h300', title: "Financing rate by market, 2025", unit: "% · real · after tax", src: 'IRENA (2026c)', draw: 'wacc'  , desc: 'Financing rate by market, after tax, in real terms.' },
    /* new */
    { tab: 'new', kind: 'lead', id: 'new-lead', text: 'The next farms move into deeper water and further from shore, and the price they need comes from support schemes and wholesale markets. Depth, distance and capacity factor describe those sites.' },
    { tab: 'new', kind: 'divider', id: 'div-econ', label: 'Economics' },
    { tab: 'costs', id: 'price-lcoe', span: 'two', h: 'h360', title: "Wholesale price against offshore LCOE, 2015 to 2025", unit: "USD/MWh · real, 2025 US dollars · annual mean", src: 'Ember (2026), European wholesale electricity prices; ECB HICP and reference rates; IRENA (2026c)', draw: 'price_lcoe' },
    { tab: 'new', kind: 'divider', id: 'new-mkt', label: 'Market and support', note: 'Whether a project recovers its cost depends on wholesale prices and support auctions.' },
    { tab: 'costs', id: 'cfd', span: 'third', h: 'h360', title: "UK CfD strike price and capacity by round", unit: "GBP/MWh · capacity-weighted · offshore awards", src: 'Low Carbon Contracts Company, auction outcomes, allocation rounds 1 to 7; AR5 awarded no offshore capacity', draw: 'cfd'  , desc: 'Strike price and capacity awarded by round in the UK contracts for difference.' },
    { tab: 'system', kind: 'lead', id: 'sys-lead', text: 'Offshore wind generation depends on a small set of physical components: a foundation fixed to the seabed, a tower and rotor assembled above it, and a cable connecting the installation to the onshore grid. Water depth and ground conditions determine which foundation can be used, and that choice constrains the size of the turbine and the vessels required to install it.' },
    { tab: 'system', kind: 'figure', span: 'half', id: 'system-figure', title: 'Offshore wind farm and its connection to shore', unit: 'Cutaway · turbines, offshore substation, export cable, landfall', img: 'assets/img/system_cutaway.webp', alt: 'Cutaway of an offshore wind farm: monopile turbines and a jacket-mounted offshore substation above the sea, array cables on rock berms joining them, and an export cable running along the seabed to a buried landfall at an onshore substation.', src: 'Concept illustration' },
    { tab: 'system', kind: 'figure', span: 'half', id: 'system-floating', title: 'Floating wind farm and its moorings', unit: 'Cutaway · floating turbines, semisubmersible substation, mooring lines, subsea export cable', img: 'assets/img/system_floating.webp', alt: 'Cutaway of a floating offshore wind farm: white turbines on yellow semisubmersible platforms, a larger floating substation, mooring chains to the seabed, and cables with orange buoyancy modules curving along the ocean floor.', src: 'Concept illustration' },
    { tab: 'parked', kind: 'machine', id: 'machine', span: 'full', title: 'Offshore turbine at full scale', unit: '15 MW class \u00b7 236 m rotor \u00b7 geometry in metres', src: 'Dimensions from the Vestas V236-15.0 MW product data. Power, thrust and tip speed are computed inside the model from a maximum power coefficient of 0.44.' },
    { tab: 'system', kind: 'divider', id: 'div-fl', label: 'Foundations and structures', note: 'Depth ranks first among the constraints on a foundation. In shallow water a single steel tube, a monopile, is driven into the ground; at greater depth a four-legged frame, a jacket, spreads the load across four points. Above roughly 60 m of water, floating platforms on chain moorings become the lower-cost option.' },
    { tab: 'system', kind: 'svg', id: 'foundations', span: 'full', h: 'h400', title: "Foundation type and water depth", unit: "GW · operating fleet against pipeline · depth at site", src: 'Global Wind Power Tracker, February 2026; ETOPO1 relief sampled at each project coordinate. Foundation envelopes are typical industry ranges.', build: 'foundations'  },
    { tab: 'system', kind: 'svg', id: 'tower', span: 'half', h: 'h400', title: "Tower, transition piece and monopile", unit: "Principal structural components", src: 'Concept illustration', build: 'tower'  },
    { tab: 'system', kind: 'svg', id: 'monoyard', span: 'half', h: 'h400', title: "Monopile fabrication", unit: "Yard sequence, plate to load-out", src: 'Concept illustration', build: 'monoyard'  },
    { tab: 'system', kind: 'svg', id: 'scour', span: 'half', h: 'h400', title: "Scour protection at a monopile", unit: "Rock placement and survey", src: 'Concept illustration', build: 'scour'  },
    { tab: 'system', kind: 'divider', id: 'div-ro', label: 'Rotor and drivetrain', note: 'Swept area rises with the square of blade length, and models on sale now run 108 m to 127.5 m per blade, a range of 39% in area. Behind the rotor, a gearbox raises the speed for a compact generator, while a direct-drive machine turns a large generator at rotor speed.' },
    { tab: 'system', kind: 'svg', id: 'drive', span: 'full', h: 'h400', title: "Drivetrain architecture of offshore capacity", unit: "GW \u00b7 offshore capacity under construction at end-2025 \u00b7 turbine contracts awarded in 2025", src: 'WFO, Global Offshore Wind Report 2025 (March 2026), build queue and order share tables. Drivetrain as published by each manufacturer.', build: 'drive'  , mtext: "<p><b>Under construction, 33.3 GW</b><br>Direct drive 10.8 GW &middot; Geared 6.0 GW &middot; Other or unstated 16.5 GW</p><p><b>Turbine contracts awarded in 2025, 13.6 GW</b><br>Siemens Gamesa 1.9 GW &middot; Vestas 2.6 GW &middot; Ming Yang 1.3 GW &middot; Others 7.8 GW</p>" },
    { tab: 'system', kind: 'svg', id: 'blade', span: 'full', h: 'h400', title: "Blade length of offshore turbine models", unit: "m · root to tip · models on sale, 2026", src: 'Manufacturer product documentation: Siemens Gamesa B108, Vestas V236-15.0 MW, Ming Yang MySE 18.5-260.', build: 'blade'  },
    { tab: 'system', kind: 'divider', id: 'div-el', label: 'Electrical system', note: 'Within a farm, array cables carry power at 33,000 or 66,000 volts to an offshore platform. Alternating current performs well over short distances; across long ones, a direct-current link with a converter station at each end delivers the same power with lower losses.' },
    { tab: 'system', kind: 'svg', id: 'array', span: 'full', h: 'h400', title: "Array cable network within a wind farm", unit: "Layout, voltage and gathering", src: 'Structural description. Average phase size from Global Wind Power Tracker, February 2026.', build: 'array'  },
    { tab: 'system', kind: 'svg', id: 'cable', span: 'full', h: 'h400', title: "Offshore pipeline by distance to shore", unit: "GW · phases of 100 MW and above", src: 'Global Wind Power Tracker, Global Energy Monitor, February 2026 release, and OpenTopoData coastline distance.', build: 'cable'  },
    { tab: 'system', kind: 'svg', id: 'cablelay', span: 'full', h: 'h400', title: "Cable installation vessel", unit: "Deck equipment and lay sequence", src: 'Concept illustration', build: 'cablelay'  },
    { tab: 'system', kind: 'svg', id: 'landfall', span: 'half', h: 'h400', title: "Cable landfall by directional drilling", unit: "Construction sequence, sea to substation", src: 'Concept illustration', build: 'landfall'  },
    { tab: 'system', kind: 'svg', id: 'floatsub', span: 'half', h: 'h400', title: "Floating offshore substation", unit: "Semi-submersible topside", src: 'Concept illustration', build: 'floatsub'  },
    { tab: 'system', kind: 'divider', id: 'div-op', label: 'Installation and operations', note: 'Installation starts on land, where blades are moulded and finished before shipment. At sea, a jack-up lifts its hull clear on legs, drives the foundation, then lifts tower, generator housing and blades into position. Vessels and helicopters carry the technicians who keep the machine running.' },
    { tab: 'system', kind: 'svg', id: 'bladefactory', span: 'half', h: 'h400', title: "Blade moulding", unit: "Process sequence, layup to demould", src: 'Concept illustration', build: 'bladefactory'  },
    { tab: 'system', kind: 'svg', id: 'repair', span: 'half', h: 'h400', title: "In-service blade repair", unit: "Access method and failure mode", src: 'Concept illustration', build: 'repair'  },
    { tab: 'system', kind: 'svg', id: 'install', span: 'half', h: 'h400', title: "Self-elevating installation vessel", unit: "Principal deck and leg equipment", src: 'Concept illustration', build: 'install'  },
    { tab: 'system', kind: 'svg', id: 'om', span: 'full', h: 'h400', title: "Service vessel type by distance to shore", unit: "GW of pipeline by distance band", src: 'Vessel types described structurally. Distance split from Global Wind Power Tracker, February 2026, and OpenTopoData coastline distance.', build: 'om'  },
    { tab: 'system', kind: 'svg', id: 'heli', span: 'half', h: 'h400', title: "Helicopter transfer to a platform", unit: "Access method and limits", src: 'Concept illustration', build: 'heli'  },
    { tab: 'system', kind: 'svg', id: 'lidar', span: 'half', h: 'h400', title: "Floating LiDAR measurement", unit: "Pre-construction wind resource", src: 'Concept illustration', build: 'lidar'  },
    { tab: 'system', kind: 'divider', id: 'div-co', label: 'Concepts', note: 'Four concepts add a function beyond exporting power: solar panels between turbines, hydrogen from platform electrolysers, computing halls cooled by seawater, and an artificial island under construction off the Belgian coast.' },
    { tab: 'system', kind: 'svg', id: 'hydrogen', span: 'half', h: 'h400', title: 'Offshore hydrogen production', unit: 'Concept, not deployed at scale', src: 'Concept illustration', build: 'hydrogen'  },
    { tab: 'system', kind: 'svg', id: 'datacentre', span: 'half', h: 'h400', title: 'Offshore data centre', unit: 'Concept, not deployed at scale', src: 'Concept illustration', build: 'datacentre'  },
    { tab: 'system', kind: 'svg', id: 'solar', span: 'half', h: 'h400', title: "Co-located floating solar", unit: "Concept, not deployed at scale", src: 'Concept illustration', build: 'solar'  },
    { tab: 'system', kind: 'svg', id: 'island', span: 'half', h: 'h400', title: "Energy island hub", unit: "Concept, not deployed at scale", src: 'Concept illustration', build: 'island'  },

    { tab: 'new', kind: 'divider', id: 'new-loc', label: 'Location and performance', note: 'Depth, distance and capacity factor describe the sites now in development.' },
    { tab: 'new', id: 'depth', span: 'half', h: 'h360', title: "Water depth against project capacity, 2026 pipeline", unit: "m · capacity in MW · 100 MW and above", src: 'ETOPO1 one arc-minute relief, sampled at each project coordinate; Global Wind Power Tracker, February 2026; depths above 200 m not plotted', draw: 'depth'  , desc: 'Project capacity against water depth for phases of 100 MW and above.' },
    { tab: 'new', id: 'dist', span: 'half', h: 'h360', title: "Distance to shore against project capacity, 2026 pipeline", unit: "km · capacity in MW · 100 MW and above", src: 'Natural Earth 1:10m land polygons; Global Wind Power Tracker, February 2026; distances above 200 km not plotted', draw: 'dist'  , desc: 'Project capacity against distance to shore for phases of 100 MW and above.' },
    { tab: 'new', id: 'cf-fleet', span: 'half', h: 'h300', title: "Capacity factor of operating offshore wind, 2010 to 2025", unit: "% · capacity-weighted mean · 5th to 95th percentile band", src: 'IRENA (2026c)', draw: 'cf-fleet' },
        { tab: 'new', id: 'depthbands', span: 'half', h: 'h300', title: "Water depth of fleet against pipeline, 2026", unit: "phases · 100 MW and above · 25 m bands", src: 'ETOPO1 relief sampled at each project coordinate; Global Wind Power Tracker, February 2026; 80 phases reading deeper than 300 m excluded as coordinate or bathymetry errors', draw: 'depthbands'  , desc: 'Phases counted in 25 m water depth bands, fleet against pipeline.' },
    { tab: 'costs', id: 't-market', span: 'two', h: 'hauto', title: "Installed capex by market, 2025, selected regions and markets", unit: "per kW · real, 2025 US dollars · weighted average", src: 'IRENA (2026c)', kind: 'table', table: 'market_2025' },
    /* parked: removed in the DEV-1 review, kept for a decision */
    { tab: 'parked', id: 'sids', span: 'half', h: 'h330', title: "Technical potential of small island states", unit: "GW · countries above 1 GW", src: 'ESMAP (2021)', draw: 'sids'  , desc: 'Small island states holding more than 1 GW of technical potential, all of it within their own waters.' , note: 'Technical potential here is water within 200 km of shore with winds above 7 m/s at 100 m. ESMAP counts fixed foundations below 50 m and floating from 50 to 1,000 m.' },
    { tab: 'parked', id: 'top10', span: 'half', h: 'h330', title: "Installed capacity and share by country, 2025", unit: "GW and % of world total", src: 'IRENA (2026b)', draw: 'top10'  , desc: 'Installed capacity and share of the world total by country.' },
    { tab: 'parked', id: 'cards-tech', span: 'half', h: 'hauto', title: "Designs and components in commercial use", unit: "Commercial deployment status", src: 'IRENA (2026a)', kind: 'cards', cards: 'tech_cards' }
  ];
  /* ---------- derived claim helpers ---------- */
  function topRegion() { const r = [...S.regions].sort((a, b) => b[1] - a[1])[0]; return r[0]; }
  function topRegionShare() { const tot = S.regions.reduce((s, r) => s + (r[1] || 0), 0); return ((topRegionValue() / tot) * 100).toFixed(0); }
  function topRegionValue() { const r = [...S.regions].sort((a, b) => b[1] - a[1])[0]; return r[1]; }
  function topGen() {
    const tot = S.gen_top10.reduce((s, r) => s + (r[1] || 0), 0);
    const top = [...S.gen_top10].sort((a, b) => b[1] - a[1])[0];
    return { name: top[0], share: ((top[1] / tot) * 100).toFixed(0) };
  }
  function sidsTotal() { return S.sids_potential.reduce((s, r) => s + (r[1] || 0) + (r[2] || 0), 0); }
  function peakOf(rows) { let b = { y: null, v: -Infinity }; rows.forEach(r => { if (r[1] > b.v) b = { y: r[0], v: r[1] }; }); return b; }
  function lastOf(rows) { const r = rows[rows.length - 1]; return { y: r[0], v: r[1] }; }
  function patentPeak() {
    let b = { year: null, total: -1 };
    S.patents.forEach(r => { const tot = r.slice(1).reduce((s, v) => s + (typeof v === 'number' ? v : 0), 0); if (tot > b.total) b = { year: r[0], total: tot }; });
    return b;
  }
  function topMarket() {
    const r = [...S.top10].sort((a, b) => b[2] - a[2])[0];
    return { name: r[0], share: r[3] };
  }
  function turbineShare() {
    const r = S.cost_breakdown.find(x => /turbine/i.test(String(x[0]))) || S.cost_breakdown[0];
    return fmt(r[1], 0);
  }
  function cfFirst() { return fmt(S.cf_trend[0][2], 1); }
  function cfLast() { const l = S.cf_trend[S.cf_trend.length - 1]; return fmt(l[2], 0); }
  function omLast() { const l = S.om_trend[S.om_trend.length - 1]; return l[2]; }

  function patentLast() { const r = S.patents[S.patents.length - 1]; return { year: r[0], total: r.slice(1).reduce((a, b) => a + (b || 0), 0) }; }
  function omMin() { const r = [...S.om_country].sort((a, b) => a[1] - b[1])[0]; return { c: r[0], v: r[1] }; }
  function regionFloat(name) {
    const row = (X.potential_region_series || []).find(r => r[0] === name);
    if (!row) return 0;
    return Math.round(100 * (row[2] - row[1]) / row[2]);
  }
  function floatingMajority() {
    return (T.potential_table.rows || []).filter(r => {
      const f = r[2] || 0, fl = r[3] || 0, tot = f + fl;
      return tot > 0 && fl / tot > 0.5;
    }).length;
  }
  function topPotential() {
    const rows = (T.potential_table && T.potential_table.rows) || [];
    let best = { c: '', v: 0 };
    rows.forEach(r => { const v = (r[2] || 0) + (r[3] || 0); if (v > best.v) best = { c: r[0], v }; });
    return best;
  }
  function omMax() { const r = [...S.om_country].sort((a, b) => b[1] - a[1])[0]; return { c: r[0], v: r[1] }; }
  function investNeed() { const l = S.invest_gap[S.invest_gap.length - 1]; return l[1]; }
  function waccRange() {
    const v = S.wacc_offshore.map(r => r[1]).filter(x => typeof x === 'number');
    return { min: Math.min(...v).toFixed(1), max: Math.max(...v).toFixed(1) };
  }

  /* ---------- builders ---------- */
  reg('capacity', () => {
    const t = tokens(); const p = PALETTE();
    return Object.assign(base(t, { left: 4, right: 26, top: 40, bottom: 22 }), {
      legend: { show: false },
      xAxis: catAxis(t, S.capacity.map(r => r[0]), { boundaryGap: false }),
      yAxis: valAxis(t, { name: 'GW', nameTextStyle: { color: t.muted, fontSize: 10, padding: [0, 0, 0, -6] }, nameGap: 14 }),
      series: [{
        type: 'line', name: 'Installed capacity', data: S.capacity.map(r => r[1]),
        lineStyle: { width: 1.8, color: p[0] }, itemStyle: { color: p[0] },
        symbol: 'none', symbolSize: 0, showSymbol: false,
        areaStyle: areaStyle(t),
        emphasis: { focus: 'series' },
        markPoint: {
          symbol: 'circle', symbolSize: 7,
          itemStyle: { color: p[0], borderColor: cssv('--surface'), borderWidth: 2 },
          label: { show: true, position: 'top', color: t.ink, fontSize: 12, fontWeight: 600, formatter: v => fmt(v.value, 1) + ' GW' },
          data: [{ coord: [S.capacity.length - 1, S.capacity[S.capacity.length - 1][1]], value: S.capacity[S.capacity.length - 1][1] }],
        },
      }],
    });
  });

  reg('regions', () => {
    const t = tokens(); const p = PALETTE();
    const rows = S.regions.filter(r => r[1] !== null).sort((a, b) => b[1] - a[1]);
    const tot = rows.reduce((a, r) => a + (r[1] || 0), 0);
    return Object.assign(base(t, { top: 40, bottom: 22, right: 92 }), {
      legend: { show: false },
      tooltip: { trigger: 'item', confine: true, backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.ink, fontSize: 12 }, formatter: x => `${x.name}<br/><b>${fmt(x.value, 1)} GW</b> (${Math.round(100 * x.value / tot)}%)` },
      xAxis: xValAxis(t, { splitLine: { show: false }, axisLabel: { color: t.muted, fontSize: 11, formatter: v => compact(v) } }),
      yAxis: catAxis(t, rows.map(r => r[0]), { inverse: true, axisLabel: { color: t.ink, fontSize: 12, width: 168, overflow: 'break' } }),
      series: [{
        type: 'bar', barWidth: '52%',
        data: rows.map((r, i) => ({ value: r[1], itemStyle: { color: i === 0 ? p[0] : '#c3ccd4' } })),
        label: { show: true, position: 'right', color: t.muted, fontSize: 11.5,
          formatter: x => `${fmt(x.value, 1)} GW · ${Math.round(100 * x.value / tot)}%` },
      }],
    });
  });

  reg('generation', () => {
    const t = tokens(); const p = PALETTE();
    return Object.assign(base(t, { top: 40, bottom: 22 }), {
      legend: { show: false },
      xAxis: catAxis(t, S.generation.map(r => r[0]), { boundaryGap: false }),
      yAxis: valAxis(t, { name: 'TWh', nameTextStyle: { color: t.muted, fontSize: 10 }, nameGap: 14 }),
      series: [{
        type: 'line', data: S.generation.map(r => r[1]), smooth: false,
        lineStyle: { width: 1.8, color: p[0] }, itemStyle: { color: p[0] },
        symbol: 'none', areaStyle: { color: hexa(p[1], 0.12) },
      }],
    });
  });

  reg('gentop', () => {
    const t = tokens(); const p = PALETTE();
    const rows = [...S.gen_top10].sort((a, b) => b[1] - a[1]).slice(0, 8).reverse();
    return Object.assign(base(t, { left: 4, right: 26, top: 34, bottom: 4 }), {
      legend: { show: false },
      grid: { left: 4, right: 34, top: 40, bottom: 22, containLabel: true },
      tooltip: { trigger: 'item', confine: true, backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.ink, fontSize: 12 }, formatter: x => `${x.name}<br/><b>${fmt(x.value, 1)} TWh</b>` },
      xAxis: xValAxis(t, { splitLine: { show: false }, axisLabel: { color: t.muted, fontSize: 10, formatter: v => compact(v) } }),
      yAxis: catAxis(t, rows.map(r => shortName(r[0])), { axisLabel: { color: t.muted, fontSize: 10.5, width: 108, overflow: 'break' } }),
      series: [{ type: 'bar', data: rows.map(r => r[1]), barWidth: '58%', itemStyle: { color: p[0], borderRadius: [0, 2, 2, 0] }, label: { show: true, position: 'right', color: t.muted, fontSize: 10.5, formatter: x => fmt(x.value, 1) } }],
    });
  });

  reg('gap', () => {
    const t = tokens(); const p = PALETTE();
    const rows = S.deploy_gap;
    return Object.assign(base(t, { top: 46, bottom: 22 }), {
      legend: { show: false },
      tooltip: { trigger: 'item', confine: true, backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.ink, fontSize: 12 }, formatter: x => `${rows[x.dataIndex][0]}<br/><b>${x.value} GW</b> a year` },
      xAxis: catAxis(t, rows.map(r => /needed/i.test(r[0]) ? '2026 to 2030\nrequired each year' : '2025\nadded'), { axisLabel: { color: t.muted, fontSize: 10.5, interval: 0, lineHeight: 14, width: 110, overflow: 'break' } }),
      yAxis: valAxis(t, { name: 'GW/yr', nameLocation: 'end', nameRotate: 90, nameGap: 40, nameTextStyle: { color: t.muted, fontSize: 10.5 } }),
      series: [{
        type: 'bar', barWidth: '44%',
        data: rows.map((r, i) => ({ value: r[1], itemStyle: { color: i === 0 ? p[7] : p[0], borderRadius: [4, 4, 0, 0] } })),
        label: { show: true, position: 'top', color: t.ink, fontSize: 12, fontWeight: 600, formatter: x => fmt(x.value, 1) },
      }],
    });
  });

  reg('ambition', () => {
    const t = tokens(); const p = PALETTE();
    const rows = S.ambition.filter(r => typeof r[2] === 'number').slice(0, 2);
    const labels = rows.map(r => `${r[0].replace(/\s*\(.*\)/, '')} ${r[1]}`);
    const target = rows[0] ? rows[0][2] : X.pathway_2030;
    return Object.assign(base(t, { top: 46, bottom: 22 }), {
      legend: { show: false },
      tooltip: { trigger: 'item', confine: true, backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.ink, fontSize: 12 } },
      xAxis: catAxis(t, ['Installed 2025', labels[0] || 'Pathway'], { axisLabel: { color: t.muted, fontSize: 10.5, interval: 0, width: 90, overflow: 'break', lineHeight: 13 } }),
      yAxis: valAxis(t, { name: 'GW', nameTextStyle: { color: t.muted, fontSize: 10 }, nameGap: 14 }),
      series: [
        {
          type: 'bar', barWidth: '46%', stack: 'a',
          data: [
            { value: X.capacity_now, itemStyle: { color: p[0], borderRadius: [4, 4, 0, 0] } },
            { value: X.capacity_now, itemStyle: { color: p[0], borderRadius: [4, 4, 0, 0] } },
          ],
          label: { show: true, position: 'inside', color: '#fff', fontSize: 10.5, formatter: x => fmt(x.value, 1) },
        },
        {
          type: 'bar', barWidth: '46%', stack: 'a',
          data: [
            { value: 0, itemStyle: { color: 'transparent' } },
            { value: Math.max(0, target - X.capacity_now), itemStyle: { color: hexa(p[0], 0.2), borderRadius: [4, 4, 0, 0] } },
          ],
          label: { show: true, position: 'top', color: t.muted, fontSize: 10.5, formatter: x => (x.value ? '+' + fmt(x.value, 0) : '') },
        },
      ],
    });
  });

  /* map: choropleth, four indicators */
  reg('map', () => null);
  let WORLD_READY = false;
  let WORLD_GEO = null;
  let DECK = null;
  const hexRGB = h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
  const MAPS = { map: { metric: 'potential', view: '2d' }, map2: { metric: 'potential', view: '2d', metrics: ['potential', 'floating', 'capacity'] }, map5: { metric: 'share', view: '2d', fixed: true } };
  const NAME_FIX = {
    'Russian Federation': 'Russia', 'United States': 'United States', 'Republic of Korea': 'Korea',
    'Democratic People\'s Republic of Korea': 'Dem. Rep. Korea', 'Viet Nam': 'Vietnam',
    'Islamic Republic of Iran': 'Iran', 'Syrian Arab Republic': 'Syria', 'Türkiye': 'Turkey',
    'Bolivarian Republic of Venezuela': 'Venezuela', 'Cabo Verde': 'Cape Verde',
    'Kingdom of the Netherlands': 'Netherlands', 'Dominican Republic': 'Dominican Rep.',
    'Solomon Islands': 'Solomon Is.', 'Western Sahara': 'W. Sahara',
    'Antigua and Barbuda': 'Antigua and Barb.',
  };
  const MAPVIEW = {
    potential: { label: 'Technical potential (GW)', unit: 'GW', short: 'Technical potential' },
    floating: { label: 'Floating potential (GW)', unit: 'GW', short: 'Floating potential' },
    share: { label: 'Floating share of potential', unit: '%', short: 'Floating share' },
    capacity: { label: 'Installed capacity, 2025 (GW)', unit: 'GW', short: 'Installed capacity' },
  };

  /* what the card is showing, per dropdown choice */
  const MAPVIEW_HEAD = {
    potential: { title: 'Technical potential by country', desc: 'Countries shaded by the technical potential of their waters.' },
    floating: { title: 'Floating technical potential by country', desc: 'Countries shaded by the part of their technical potential that needs floating turbines.' },
    share: { title: 'Floating share of technical potential by country', desc: 'Countries shaded by the share of their technical potential that requires floating turbines, which rises with water depth.' },
    capacity: { title: 'Installed offshore wind capacity by country, 2025', desc: 'Countries shaded by installed offshore wind capacity at the end of 2025.' },
  };

  async function ensureWorld() {
    if (WORLD_READY) return true;
    try {
      const r = await fetch('data/world.json');
      if (!r.ok) return false;
      const geo = await r.json();
      WORLD_GEO = geo;
      echarts.registerMap('osw-world', geo);
      WORLD_READY = true;
      return true;
    } catch (e) { return false; }
  }

  function floatingShare() {
    let f = 0, t = 0;
    (S.potential_table || []).forEach(r => { const fx = r[2] || 0, fl = r[3] || 0; f += fl; t += fx + fl; });
    return t ? (f / t) * 100 : 71;
  }

  function capacityByCountry() {
    const out = {};
    (S.top10 || []).forEach(r => { if (typeof r[2] === 'number') out[r[0]] = r[2]; });
    return out;
  }

  const RAMP = ['#a9cfe6', '#83b3d1', '#4d98c0', '#2277a4', '#0073AB', '#06364c'];
  function binsFor(m) {
    if (m === 'share') return [[0,25,'0 to 25%'],[25,50,'25 to 50%'],[50,75,'50 to 75%'],[75,100,'75 to 100%'],[100,101,'Above 100%']];
    if (m === 'capacity') return [[0,1,'Under 1 GW'],[1,5,'1 to 5 GW'],[5,10,'5 to 10 GW'],[10,20,'10 to 20 GW'],[20,1e9,'Over 20 GW']];
    return [[0,100,'Under 100 GW'],[100,1000,'100 to 1,000 GW'],[1000,5000,'1,000 to 5,000 GW'],[5000,10000,'5,000 to 10,000 GW'],[10000,1e9,'Over 10,000 GW']];
  }
  function binColor(v, m) {
    const b = binsFor(m);
    for (let i = 0; i < b.length; i++) if (v >= b[i][0] && v < b[i][1]) return RAMP[i];
    return RAMP[0];
  }

  function mapGeo(ST) {
    const t = tokens(), m = ST.metric, cap = capacityByCountry();
    const rows = (S.resource_map || []).map(r => {
      const fixed = r[2] || 0, floating = r[3] || 0;
      return { name: NAME_FIX[r[0]] || r[0], raw: r[0], fixed, floating, total: fixed + floating, cap: cap[r[0]] || 0 };
    });
    const pick = r => m === 'capacity' ? r.cap : m === 'floating' ? r.floating : m === 'share' ? (r.total ? (r.floating / r.total) * 100 : 0) : r.total;
    const vals = {};
    rows.forEach(r => { vals[r.name] = pick(r); vals[r.raw] = pick(r); });
    const max = Math.max(1, ...Object.values(vals));
    const gj = { type: 'FeatureCollection', features: (WORLD_GEO.features || []).map(f => {
      const nm = f.properties && f.properties.name;
      const v = vals[nm] || 0;
      return { type: 'Feature', geometry: f.geometry,
        properties: { name: nm, value: v, color: v > 0 ? binColor(v, m) : '#e9e6df', height: v * 60 } };
    }) };
    ST.byName = {}; rows.forEach(r => { ST.byName[r.name] = r; ST.byName[r.raw] = r; });
    return { gj, max, rows };
  }

  const SEA_RAMP = { 0: [201, 210, 207], 1: [183, 196, 193], 2: [163, 179, 176], 3: [142, 160, 157] };
  const SEA_LEGEND = [[0, '0 to 200 m'], [1, '200 to 1,000 m'], [2, '1,000 to 3,000 m'], [3, '3,000 m and deeper']];
  let SEA = null, seaLoad = null;
  function ensureSea() {
    if (SEA) return Promise.resolve(SEA);
    if (!seaLoad) seaLoad = fetch('data/sea.json').then(r => r.json()).then(j => { SEA = j; return j; }).catch(() => null);
    return seaLoad;
  }

  function seaLayer() {
    if (!SEA) return null;
    return new deck.PolygonLayer({
      id: 'sea', data: SEA.features, pickable: false, stroked: false, filled: true,
      getPolygon: f => f.geometry.coordinates,
      getFillColor: f => SEA_RAMP[f.properties.b] || SEA_RAMP[0],
    });
  }

  function deckLayersFor(hostId) {
    const ST = MAPS[hostId], extruded = ST.view !== '2d', t = tokens();
    const ls = [];
    if (hostId === 'map2') { const sl = seaLayer(); if (sl) ls.push(sl); }
    ls.push(new deck.GeoJsonLayer({
      id: 'countries', data: ST.gj,
      filled: true, stroked: true, extruded, wireframe: false,
      getFillColor: f => { const c = hexRGB(f.properties.color); c.push(235); return c; },
      getLineColor: [255, 255, 255, 90], getLineWidth: 0.8, lineWidthUnits: 'pixels',
      getElevation: f => extruded ? (f.properties.height || 0) : 0,
      elevationScale: 1,
      material: { ambient: 0.55, diffuse: 0.65, shininess: 16, specularColor: [40, 60, 70] },
      pickable: true, autoHighlight: true, highlightColor: [0, 115, 171, 150],
      onClick: info => { if (info && info.object) openCountry(info.object.properties.name, hostId); },
      updateTriggers: { getFillColor: [ST.metric], getElevation: [extruded] },
    }));
    return ls;
  }

  function openCountry(name, hostId) {
    const ST = MAPS[hostId] || MAPS.map;
    const r = (ST.byName || {})[name];
    if (!r) return;
    const all = (S.resource_map || []).map(x => {
      const fx = x[2] || 0, fl = x[3] || 0;
      return { raw: x[0], total: fx + fl, floating: fl, fixed: fx, cap: (capacityByCountry()[x[0]] || 0) };
    }).sort((a, b) => b.total - a.total);
    const rank = all.findIndex(x => x.raw === r.raw) + 1;
    const share = r.total ? (r.floating / r.total) * 100 : 0;
    const rowsHtml = [
      ['Installed capacity, 2025', r.cap ? fmt(r.cap, 1) + ' GW' : 'No offshore wind installed'],
      ['Technical potential', fmt(r.total) + ' GW'],
      ['Fixed-bottom potential', fmt(r.fixed) + ' GW'],
      ['Floating potential', fmt(r.floating) + ' GW'],
      ['Floating share', fmt(share, 1) + '%'],
      ['World rank by potential', '#' + rank + ' of ' + all.length],
    ].map(([k, v]) => `<div class="crow"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('');
    const card = document.getElementById(hostId) && document.getElementById(hostId).closest('.card');
    let host = document.getElementById('cmodal');
    if (!host) {
      host = document.createElement('div');
      host.id = 'cmodal';
      host.className = 'cmodal';
      host.innerHTML = '<div class="cmodal-bg" data-close></div><div class="cmodal-card" role="dialog" aria-modal="true">'
        + '<button class="cmodal-x" aria-label="Close" data-close>&times;</button>'
        + '<div class="cmodal-h" id="cmodal-h"></div>'
        + '<div class="cmodal-body" id="cmodal-body"></div></div>';
      (card || document.body).appendChild(host);
      host.addEventListener('click', e => { if (e.target.hasAttribute('data-close')) host.classList.remove('open'); });
    }
    host.querySelector('#cmodal-h').textContent = r.raw;
    host.querySelector('#cmodal-body').innerHTML = rowsHtml;
    host.classList.add('open');
    document.addEventListener('keydown', function esc2(ev) { if (ev.key === 'Escape') { host.classList.remove('open'); document.removeEventListener('keydown', esc2); } });
  }

  window.__openCountry = openCountry;

  function applyMode(hostId) {
    const ST = MAPS[hostId], map = ST.map;
    if (!map) return;
    if (ST.view === '2d') { map.setProjection({ type: 'mercator' }); map.easeTo({ pitch: 0, bearing: 0, duration: 600 }); }
    else if (ST.view === '3d') { map.setProjection({ type: 'mercator' }); map.easeTo({ pitch: 52, bearing: -18, duration: 700 }); }
    else { map.setProjection({ type: 'globe' }); map.easeTo({ pitch: 22, bearing: 0, duration: 700 }); }
    if (ST.overlay) ST.overlay.setProps({ layers: deckLayersFor(hostId) });
  }


  const PIPE_ST = [['operating', 'Operating'], ['construction', 'Under construction'], ['pre-construction', 'Pre-construction'], ['announced', 'Announced']];
  const PIPE_COL = [[18, 24, 28], [0, 96, 143], [63, 143, 188], [150, 178, 199]];
  let PIPE = null, PIPE_MAP = null, PIPE_VIEW = '3d';
  function pipeAgg() {
    const a = PIPE_ST.map(() => ({ n: 0, gw: 0, ctry: {} }));
    for (const p of (PIPE ? PIPE.projects : [])) {
      const b = a[p[5]]; if (!b) continue;
      b.n += 1; b.gw += p[4] / 1000;
      b.ctry[p[1]] = (b.ctry[p[1]] || 0) + p[4];
    }
    return a;
  }
  function pipelineTitle() {
    if (!PIPE) return 'Offshore wind projects by stage';
    const a = pipeAgg();
    const op = a[0].gw;
    const pipe = a[2].gw + a[3].gw;
    if (!op || !pipe) return 'Offshore wind projects by stage';
    return `The project pipeline holds ${fmt(pipe)} GW, ${(pipe / op).toFixed(0)} times the fleet operating today`;
  }

  function turbineSVG(colour, size) {
    const w = size || 13;
    return `<svg width="${w}" height="${w}" viewBox="0 0 64 64" aria-hidden="true" style="display:inline-block;vertical-align:-2px"><g fill="${colour}"><path d="M29.4 30 L34.6 30 L36.4 63 Q32 65 27.6 63 Z"/><rect x="30.2" y="8.5" width="3.6" height="21" rx="1.8"/><rect x="30.2" y="8.5" width="3.6" height="21" rx="1.8" transform="rotate(120 32 30)"/><rect x="30.2" y="8.5" width="3.6" height="21" rx="1.8" transform="rotate(240 32 30)"/><circle cx="32" cy="30" r="5.6"/></g></svg>`;
  }


  function pipeGeo(rows) {
    return { type: 'FeatureCollection', features: rows.map(d => ({
      type: 'Feature', geometry: { type: 'Point', coordinates: [d[3], d[2]] },
      properties: { name: d[0], country: d[1], mw: d[4], st: d[5], yr: d[6], owner: d[7], op: d[8], loc: d[9], i: d[10] },
    })) };
  }
  function pipeRows() {
    const sel = document.getElementById('pipestage');
    const stage = sel ? parseInt(sel.value, 10) : -1;
    return PIPE.projects.filter(d => stage < 0 || d[5] === stage).map((d, i) => d);
  }

  function drawPipeline() {
    const host = document.getElementById('map3');
    if (!host) return;
    if (!host.dataset.built) {
      host.innerHTML = '<div class="mapbar"><select id="pipestage" class="mapsel" aria-label="Stage">'
        + '<option value="-1">All stages</option>'
        + PIPE_ST.map((x, i) => `<option value="${i}">${x[1]}</option>`).join('')
        + '</select><div class="mapviews" role="group" aria-label="View">'
        + ['2d', '3d', 'globe'].map(v => `<button class="mapview${PIPE_VIEW === v ? ' on' : ''}" data-view="${v}">${v === '2d' ? '2D' : v === '3d' ? '3D' : 'Globe'}</button>`).join('')
        + '</div></div>'
        + '<div class="mapcanvas" id="mapcanvas-map3"></div><div class="mapfoot" id="mapfoot3"></div>';
      host.dataset.built = '1';
    }
    const render = () => {
      const a = pipeAgg();
      const tot = a.map((x, i) => `<span class="bin">${turbineSVG('rgb(' + PIPE_COL[i].join(',') + ')')}${PIPE_ST[i][1]} ${fmt(x.n, 0)} projects, ${fmt(x.gw)} GW</span>`).join('')
        + '<span class="bin" style="margin-left:auto;color:var(--muted)">Click a marker for the project</span>';
      document.getElementById('mapfoot3').innerHTML = tot;
      const layerFor = () => {
        const sel = document.getElementById('pipestage');
        const stage = sel ? parseInt(sel.value, 10) : -1;
        const rows = PIPE.projects.filter(d => stage < 0 || d[5] === stage).sort((a, b) => b[5] - a[5]);
        const ATLAS = { turbine: { x: 0, y: 0, width: 256, height: 256, mask: true } };
        const halo = new deck.IconLayer({
          id: 'pipeline-halo', data: rows, iconAtlas: 'assets/turbine.png', iconMapping: ATLAS,
          getIcon: () => 'turbine', sizeUnits: 'pixels', getSize: 26,
          getColor: [255, 255, 255, 240], pickable: false,
        });
        const glyph = new deck.IconLayer({
          id: 'pipeline-turbines', data: rows, iconAtlas: 'assets/turbine.png', iconMapping: ATLAS,
          getIcon: () => 'turbine', sizeUnits: 'pixels', getSize: 21,
          getPosition: d => [d[3], d[2]],
          getColor: d => PIPE_COL[d[5]].concat([255]),
          pickable: true, autoHighlight: true, highlightColor: [21, 21, 21, 70],
          onClick: info => { if (info && info.object) openPipeModal(info.object); },
        });
        return [halo, glyph];
      };
      const scatter = layerFor();
      if (!PIPE_MAP) {
        const map = new maplibregl.Map({
          container: document.getElementById('mapcanvas-map3'),
          style: 'assets/basemap.json',
          center: [4, 26], zoom: 1.7, pitch: PIPE_VIEW === '2d' ? 0 : 48,
          bearing: PIPE_VIEW === '3d' ? -18 : 0,
          attributionControl: false, preserveDrawingBuffer: true,
        });
        PIPE_MAP = map; window.__pipeMap = map;
        map.on('load', () => {
          try { (map.getStyle().layers || []).forEach(l => { if (l.type === 'symbol') map.setLayoutProperty(l.id, 'visibility', 'none'); }); } catch (e) {}
          const addGlobe = () => {
          if (!map.hasImage('turbine')) map.addImage('turbine', window.__TURBINE_IMG, { sdf: true });
          map.addSource('pipesrc', { type: 'geojson', data: pipeGeo(pipeRows()) });
          map.addLayer({
            id: 'pipelayer', type: 'symbol', source: 'pipesrc', layout: {
              'icon-image': 'turbine', 'icon-size': ['interpolate', ['linear'], ['zoom'], 1, 0.28, 3, 0.42, 5, 0.6],
              'icon-allow-overlap': true, 'icon-ignore-placement': true, visibility: 'none',
            },
            paint: {
              'icon-color': ['match', ['get', 'st'], 0, 'rgb(18,24,28)', 1, 'rgb(0,96,143)', 2, 'rgb(63,143,188)', 'rgb(150,178,199)'],
              'icon-halo-color': 'rgba(255,255,255,0.95)', 'icon-halo-width': 1.2, 'icon-halo-blur': 0.2,
            },
          });
          map.on('click', 'pipelayer', e => {
            const p = e.features && e.features[0];
            if (!p) return;
            const q = p.properties;
            openPipeModal([q.name, q.country, p.geometry.coordinates[1], p.geometry.coordinates[0], q.mw, +q.st, q.yr || null, q.owner, q.op, q.loc]);
          });
          map.on('mouseenter', 'pipelayer', () => { map.getCanvas().style.cursor = 'pointer'; });
          map.on('mouseleave', 'pipelayer', () => { map.getCanvas().style.cursor = ''; });
          };
          if (window.__TURBINE_IMG) addGlobe();
          else { const im = new Image(); im.onload = () => { window.__TURBINE_IMG = im; try { addGlobe(); } catch (e) {} }; im.src = 'assets/turbine.png'; }
          const ov = new deck.MapboxOverlay({
            interleaved: false, layers: scatter,
            getTooltip: ({ object }) => object ? {
              html: `<b>${esc(object[0])}</b><br>${fmt(object[4], 0)} MW &middot; ${PIPE_ST[object[5]][1]}`,
              style: { background: '#fff', color: '#151515', font: '11px Instrument Sans, sans-serif', padding: '6px 8px', borderRadius: '6px' },
            } : null,
          });
          map.addControl(ov);
          PIPE_MAP.__ov = ov;
          const setView = v => {
            PIPE_VIEW = v;
            if (map.getLayer('pipelayer')) map.setLayoutProperty('pipelayer', 'visibility', v === 'globe' ? 'visible' : 'none');
            if (PIPE_MAP.__ov) PIPE_MAP.__ov.setProps({ layers: v === 'globe' ? [] : layerFor() });
            if (v === '2d') { map.setProjection({ type: 'mercator' }); map.easeTo({ pitch: 0, bearing: 0, duration: 600 }); }
            else if (v === '3d') { map.setProjection({ type: 'mercator' }); map.easeTo({ pitch: 48, bearing: -18, duration: 700 }); }
            else { map.setProjection({ type: 'globe' }); map.easeTo({ pitch: 22, bearing: 0, duration: 700 }); }
          };
          host.querySelectorAll('.mapview').forEach(b => b.addEventListener('click', () => {
            host.querySelectorAll('.mapview').forEach(x => x.classList.toggle('on', x === b));
            setView(b.dataset.view);
          }));
          const sel = document.getElementById('pipestage');
          if (sel) sel.addEventListener('change', () => {
            if (PIPE_MAP.__ov) PIPE_MAP.__ov.setProps({ layers: PIPE_VIEW === 'globe' ? [] : layerFor() });
            if (map.getSource('pipesrc')) map.getSource('pipesrc').setData(pipeGeo(pipeRows()));
          });
        });
      } else if (PIPE_MAP.__ov) {
        PIPE_MAP.__ov.setProps({ layers: scatter });
      }
    };
    if (PIPE) { render(); return; }
    fetch('data/pipeline.json').then(r => r.json()).then(d => { PIPE = d; render(); }).catch(() => {
      const h = document.getElementById('mapfoot3'); if (h) h.textContent = 'Project data unavailable';
    });
  }


  function openPipeModal(d) {
    const host = document.getElementById('mapcanvas-map3');
    if (!host) return;
    let m = document.getElementById('pipe-modal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'pipe-modal';
      m.className = 'cmodal';
      m.innerHTML = '<div class="cmodal-bg" data-close="1"></div><div class="cmodal-card" role="dialog" aria-modal="true"><div class="cmodal-h"></div><div class="cmodal-s"></div><div class="cmodal-body"></div></div>';
      host.appendChild(m);
      m.addEventListener('click', e => { if (e.target.dataset.close) closePipeModal(); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape') closePipeModal(); });
    }
    const rows = [
      ['Capacity', `${fmt(d[4], 0)} MW`],
      ['Stage', PIPE_ST[d[5]][1]],
      ['Country', d[1]],
      ['Commissioning year', d[6] ? String(d[6]) : 'Not set'],
      ['Owner', d[7] || 'Not recorded'],
      ['Operator', d[8] || 'Not recorded'],
      ['Location', d[9] || 'Not recorded'],
    ];
    m.querySelector('.cmodal-h').textContent = d[0];
    m.querySelector('.cmodal-s').textContent = `${d[1]} · ${PIPE_ST[d[5]][1]}`;
    m.querySelector('.cmodal-body').innerHTML = rows.map(([k, v]) => `<div class="crow"><span>${k}</span><b>${esc(String(v))}</b></div>`).join('');
    m.classList.add('open');
  }
  function closePipeModal() {
    const m = document.getElementById('pipe-modal');
    if (m) m.classList.remove('open');
  }

  function mapHead(hostId) {
    const host = document.getElementById(hostId);
    const card = host && host.closest('.card');
    if (!card) return;
    const m = (MAPS[hostId] || {}).metric;
    const head = MAPVIEW_HEAD[m];
    const view = MAPVIEW[m];
    if (!head || !view) return;
    const h3 = card.querySelector('.hd h3');
    if (h3) h3.textContent = head.title;
    const unit = card.querySelector('.hd .unit');
    if (unit) unit.textContent = view.unit + ' · 2021 dataset';
    const desc = card.querySelector('.cdesc');
    if (desc) desc.textContent = head.desc;
  }

  function drawMap(hostId) {
    hostId = hostId || 'map';
    const host = document.getElementById(hostId);
    if (!host) return;
    if (!MAPS[hostId]) MAPS[hostId] = { metric: 'potential', view: '2d' };
    const ST = MAPS[hostId];
    const t = tokens();
    if (!WORLD_READY) {
      host.innerHTML = '<div class="map-load">Loading map data</div>';
      ensureWorld().then(ok => { if (ok) drawMap(hostId); else host.innerHTML = '<div class="map-load">Map data unavailable</div>'; });
      return;
    }
    const { gj, max } = mapGeo(ST);
    ST.gj = gj; ST.max = max;
    const m = ST.metric;

    if (!ST.map) {
    const legend = binsFor(m).map((b, i) => `<span class="bin"><i style="background:${RAMP[i]}"></i>${esc(b[2])}</span>`).join('')
      + `<span class="bin"><i style="background:#e9e6df"></i>No data</span>`
      + (hostId === 'map2' ? `<span class="bin-sep">Sea depth</span>` + SEA_LEGEND.map(([bb, lab]) => `<span class="bin"><i style="background:rgb(${SEA_RAMP[bb].join(',')})"></i>${lab}</span>`).join('') : '');
      host.innerHTML = `<div class="mapbar">
        ${ST.fixed ? '' : `<select id="mapmetric-${hostId}" class="mapsel" aria-label="Metric">${Object.keys(MAPVIEW).filter(k => !ST.metrics || ST.metrics.includes(k)).map(k => `<option value="${k}"${k === m ? ' selected' : ''}>${MAPVIEW[k].label}</option>`).join('')}</select>`}
        ${hostId === 'map' ? `<div class="mapviews" role="group" aria-label="View">${['2d','3d','globe'].map(v => `<button class="mapview${ST.view === v ? ' on' : ''}" data-view="${v}">${v === '2d' ? '2D' : v === '3d' ? '3D' : 'Globe'}</button>`).join('')}</div>` : ''}
      </div>
      <div id="mapcanvas-${hostId}" class="mapcanvas"></div>
      <div class="mapfoot">${legend}</div>`;
      const map = new maplibregl.Map({
        container: document.getElementById('mapcanvas-' + hostId),
        style: 'https://tiles.openfreemap.org/styles/positron',
        center: [8, 22], zoom: hostId === 'map' ? 1.2 : 1.1, pitch: ST.view === '2d' ? 0 : 52,
        bearing: ST.view === '3d' ? -18 : 0,
        attributionControl: false, preserveDrawingBuffer: true,
      });
      ST.map = map;
      window.__MAPS = window.__MAPS || {}; window.__MAPS[hostId] = map;
      map.on('load', () => {
        try {
          (map.getStyle().layers || []).forEach(l => { if (l.type === 'symbol') map.setLayoutProperty(l.id, 'visibility', 'none'); });
        } catch (e) {}
        if (hostId === 'map2') ensureSea().then(j => { if (j && ST.overlay) ST.overlay.setProps({ layers: deckLayersFor(hostId) }); });
    ST.overlay = new deck.MapboxOverlay({ interleaved: false, layers: deckLayersFor(hostId) });
        map.addControl(ST.overlay);
        applyMode(hostId);
      });
    } else {
      ST.overlay && ST.overlay.setProps({ layers: deckLayersFor(hostId) });
    }
    const sel = document.getElementById('mapmetric-' + hostId);
    if (sel) sel.addEventListener('change', e => { MAPS[hostId].metric = e.target.value; mapHead(hostId); drawMap(hostId); });
    host.querySelectorAll('.mapview').forEach(b => b.addEventListener('click', () => {
      host.querySelectorAll('.mapview').forEach(x => x.classList.toggle('on', x === b));
      MAPS[hostId].view = b.dataset.view;
      applyMode(hostId);
      drawMap(hostId);
    }));
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  /* source lines: resolve a citation against the bibliography so the card
     carries the full report title and a link to its landing page */
  function srcHTML(text) {
    const bib = (window.__DATA__ && window.__DATA__.sources) || [];
    return String(text).split(';').map(part => {
      const p = part.trim();
      if (!p) return '';
      let hit = null;
      for (const b of bib) {
        if (b.citation && (p === b.citation || p.indexOf(b.citation) === 0)) { if (!hit || b.citation.length > hit.citation.length) hit = b; }
      }
      if (!hit) return esc(p);
      const rest = p.slice(hit.citation.length).replace(/^[,\s]+/, '');
      const title = hit.title || '';
      const linked = hit.url ? `<a href="${esc(hit.url)}" target="_blank" rel="noopener">${esc(title)}</a>` : esc(title);
      const lead = rest && !title.toLowerCase().startsWith(rest.toLowerCase().slice(0, 12)) ? esc(rest) + ': ' : '';
      return esc(hit.citation) + ': ' + lead + linked;
    }).filter(Boolean).join('; ');
  }
  function shortName(s) { return String(s).replace('United Kingdom', 'UK').replace('United States', 'US').replace('Republic of Korea', 'Korea').replace('Russian Federation', 'Russia'); }

  reg('potregion', () => {
    const t = tokens(); const p = PALETTE();
    const rows = [...S.potential_region].sort((a, b) => (a[1] + a[2]) - (b[1] + b[2]));
    return Object.assign(base(t, { left: 4, right: 26, top: 40, bottom: 28 }), {
      grid: { left: 4, right: 26, top: 40, bottom: 28, containLabel: true },
      legend: { bottom: 0, left: 0, icon: 'circle', itemWidth: 7, itemHeight: 7, textStyle: { color: t.muted, fontSize: 11 } },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, confine: true, backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.ink, fontSize: 12 }, valueFormatter: v => fmt(v) + ' GW' },
      xAxis: xValAxis(t, { axisLabel: { color: t.muted, fontSize: 10, formatter: v => compact(v) } }),
      yAxis: catAxis(t, rows.map(r => r[0].replace('Europe & Central Asia', 'Europe and Central Asia').replace('Middle East & North Africa', 'Middle East and North Africa').replace('Latin America & Caribbean', 'Latin America and Caribbean')), { axisLabel: { color: t.muted, fontSize: 10.5, width: 130, overflow: 'break' } }),
      series: [
        { name: 'Fixed-bottom', type: 'bar', stack: 'p', data: rows.map(r => r[1]), itemStyle: { color: p[0] }, barWidth: '62%' },
        { name: 'Floating', type: 'bar', stack: 'p', data: rows.map(r => r[2]), itemStyle: { color: p[1], borderRadius: [0, 3, 3, 0] } },
      ],
    });
  });

  reg('sids', () => {
    const t = tokens(); const p = PALETTE();
    const rows = [...S.sids_potential].map(r => ({ n: r[0], f: r[1] || 0, fl: r[2] || 0, tot: (r[1] || 0) + (r[2] || 0) }))
      .filter(r => r.tot >= 1).sort((a, b) => b.tot - a.tot).slice(0, 12).reverse();
    return Object.assign(base(t, { left: 4, right: 26, top: 40, bottom: 28 }), {
      grid: { left: 4, right: 26, top: 40, bottom: 28, containLabel: true },
      legend: { bottom: 0, left: 0, icon: 'circle', itemWidth: 7, itemHeight: 7, textStyle: { color: t.muted, fontSize: 11 } },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, confine: true, backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.ink, fontSize: 12 }, valueFormatter: v => fmt(v) + ' GW' },
      xAxis: xValAxis(t, { axisLabel: { color: t.muted, fontSize: 10, formatter: v => compact(v) } }),
      yAxis: catAxis(t, rows.map(r => r.n), { axisLabel: { color: t.muted, fontSize: 10.5, width: 110, overflow: 'break' } }),
      series: [
        { name: 'Fixed-bottom', type: 'bar', stack: 's', data: rows.map(r => r.f), itemStyle: { color: p[0] }, barWidth: '64%' },
        { name: 'Floating', type: 'bar', stack: 's', data: rows.map(r => r.fl), itemStyle: { color: p[1], borderRadius: [0, 3, 3, 0] } },
      ],
    });
  });

  reg('additions', () => {
    const t = tokens(); const p = PALETTE();
    const peak = peakOf(S.additions);
    return Object.assign(base(t, { top: 46, bottom: 22 }), {
      legend: { show: false },
      tooltip: { trigger: 'axis', confine: true, backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.ink, fontSize: 12 }, valueFormatter: v => fmt(v, 1) + ' GW' },
      xAxis: catAxis(t, S.additions.map(r => r[0])),
      yAxis: valAxis(t, { name: 'GW', nameTextStyle: { color: t.muted, fontSize: 10 }, nameGap: 14 }),
      series: [{
        type: 'bar', barWidth: '56%',
        data: S.additions.map(r => ({ value: r[1], itemStyle: { color: r[0] === peak.y ? p[0] : hexa(p[0], 0.42), borderRadius: [3, 3, 0, 0] } })),
      }],
    });
  });

  reg('turbine', () => {
    const t = tokens(); const p = PALETTE();
    const cats = S.turbine.map(r => r[0]);
    return Object.assign(base(t, { top: 46, bottom: 26 }), {
      legend: { data: ['Average', '5th to 95th percentile'], bottom: 0, left: 0, icon: 'circle', itemWidth: 7, itemHeight: 7, textStyle: { color: t.muted, fontSize: 11 } },
      tooltip: { trigger: 'axis', confine: true, backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.ink, fontSize: 12 } },
      xAxis: catAxis(t, cats, { boundaryGap: false }),
      yAxis: valAxis(t, { name: 'MW', nameTextStyle: { color: t.muted, fontSize: 10 }, nameGap: 14 }),
      series: [
        { name: '5th to 95th percentile', type: 'line', data: S.turbine.map(r => r[2]), stack: 'band', lineStyle: { opacity: 0 }, symbol: 'none', areaStyle: { color: 'transparent' }, silent: true, tooltip: { show: false } },
        { name: '5th to 95th percentile', type: 'line', data: S.turbine.map(r => (r[3] - r[2])), stack: 'band', lineStyle: { opacity: 0 }, symbol: 'none', areaStyle: { color: hexa(p[0], 0.12) }, silent: true, tooltip: { show: false } },
        { name: 'Average', type: 'line', data: S.turbine.map(r => r[1]), lineStyle: { width: 1.8, color: p[0] }, itemStyle: { color: p[0] }, symbol: 'none', symbolSize: 0, z: 5 },
      ],
    });
  });


  reg('cf-fleet', () => {
    const t = tokens(); const p = PALETTE();
    const cats = S.cf_trend.map(r => r[0]);
    return Object.assign(base(t, { top: 46, bottom: 26 }), {
      legend: { data: ['Average', '5th to 95th percentile'], bottom: 0, left: 0, icon: 'circle', itemWidth: 7, itemHeight: 7, textStyle: { color: t.muted, fontSize: 11 } },
      tooltip: { trigger: 'axis', confine: true, backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.ink, fontSize: 12 } },
      xAxis: catAxis(t, cats, { boundaryGap: false }),
      yAxis: valAxis(t, { name: '%', nameTextStyle: { color: t.muted, fontSize: 10 }, nameGap: 14, min: 0 }),
      series: [
        { name: '5th to 95th percentile', type: 'line', data: S.cf_trend.map(r => r[1]), stack: 'band', lineStyle: { opacity: 0 }, symbol: 'none', areaStyle: { color: 'transparent' }, silent: true, tooltip: { show: false } },
        { name: '5th to 95th percentile', type: 'line', data: S.cf_trend.map(r => (r[3] - r[1])), stack: 'band', lineStyle: { opacity: 0 }, symbol: 'none', areaStyle: { color: hexa(p[0], 0.12) }, silent: true, tooltip: { show: false } },
        { name: 'Average', type: 'line', data: S.cf_trend.map(r => r[2]), lineStyle: { width: 1.8, color: p[0] }, itemStyle: { color: p[0] }, symbol: 'none', z: 5 },
      ],
    });
  });

  reg('depthbands', () => {
    const t = tokens(); const p = PALETTE();
    const labels = ['0 to 25', '25 to 50', '50 to 75', '75 to 100', '100 to 150', '150 to 300'];
    const edges = [0, 25, 50, 75, 100, 150, 301];
    const band = v => { for (let i = 0; i < edges.length - 1; i++) if (v >= edges[i] && v < edges[i + 1]) return i; return edges.length - 1; };
    const op = new Array(labels.length).fill(0), pl = new Array(labels.length).fill(0);
    let dropped = 0;
    if (NEWT) NEWT.points.forEach(pt => {
      if (pt.depth == null) return;
      if (pt.depth > 300) { dropped++; return; }   // implausible for any offshore turbine, flagged below
      (pt.st === 0 ? op : pl)[band(pt.depth)]++;
    });
    return Object.assign(base(t, { top: 46, bottom: 26 }), {
      legend: { data: ['Operating', 'Pipeline'], bottom: 0, left: 0, icon: 'circle', itemWidth: 7, itemHeight: 7, textStyle: { color: t.muted, fontSize: 11 } },
      tooltip: { trigger: 'axis', confine: true, backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.ink, fontSize: 12 } },
      xAxis: catAxis(t, labels, { axisLabel: { width: 74, overflow: 'break', lineHeight: 12 } }),
      yAxis: valAxis(t, { name: 'phases', nameTextStyle: { color: t.muted, fontSize: 10 }, nameGap: 14, min: 0 }),
      series: [
        { name: 'Operating', type: 'bar', barWidth: '34%', itemStyle: { color: '#c3ccd4' }, data: op },
        { name: 'Pipeline', type: 'bar', barWidth: '34%', itemStyle: { color: p[0] }, data: pl },
      ],
    });
  });

  reg('size', () => {
    const t = tokens(); const p = PALETTE();
    return Object.assign(base(t, { top: 46, bottom: 22 }), {
      legend: { show: false },
      tooltip: { trigger: 'axis', confine: true, backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.ink, fontSize: 12 }, valueFormatter: v => fmt(v) + ' MW' },
      xAxis: catAxis(t, S.project_size.map(r => r[0]), { boundaryGap: false }),
      yAxis: valAxis(t, { name: 'MW', nameTextStyle: { color: t.muted, fontSize: 10 }, nameGap: 14 }),
      series: [{ type: 'line', data: S.project_size.map(r => r[1]), lineStyle: { width: 1.8, color: p[0] }, itemStyle: { color: p[0] }, symbol: 'none', symbolSize: 0 }],
    });
  });

  reg('patents', () => {
    const t = tokens(); const p = PALETTE();
    const comps = ['Floating foundations', 'Fixed foundations', 'Installation', 'Power transmission', 'Towers', 'Other'];
    const idx = [1, 2, 3, 4, 5, 6];
    return Object.assign(base(t, { top: 36, bottom: 28 }), {
      legend: { bottom: 0, left: 0, icon: 'circle', itemWidth: 7, itemHeight: 7, itemGap: 10, textStyle: { color: t.muted, fontSize: 10.5 }, type: 'scroll' },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, confine: true, backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.ink, fontSize: 12 } },
      xAxis: catAxis(t, S.patents.map(r => r[0]), { axisLabel: { color: t.muted, fontSize: 10, interval: 3 } }),
      yAxis: valAxis(t, {}),
      series: comps.map((c, i) => ({
        name: c, type: 'bar', stack: 'pat', barWidth: '70%',
        data: S.patents.map(r => r[idx[i]] || 0),
        itemStyle: { color: RAMP[i % RAMP.length] },
      })),
    });
  });

  reg('top10', () => {
    const t = tokens(); const p = PALETTE();
    const rows = [...S.top10].sort((a, b) => b[2] - a[2]);
    return Object.assign(base(t, { top: 40, bottom: 22 }), {
      legend: { show: false },
      grid: { left: 4, right: 26, top: 40, bottom: 22, containLabel: true },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, confine: true, backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.ink, fontSize: 12 }, valueFormatter: v => fmt(v, 2) + ' GW' },
      xAxis: xValAxis(t, { axisLabel: { color: t.muted, fontSize: 10, formatter: v => compact(v) } }),
      yAxis: catAxis(t, rows.map(r => shortName(r[0])), { axisLabel: { color: t.muted, fontSize: 10.5, width: 110, overflow: 'break' } }),
      series: [{ type: 'bar', barWidth: '58%', data: rows.map(r => ({ value: r[2], itemStyle: { color: r[3] > 20 ? p[0] : hexa(p[0], 0.4), borderRadius: [0, 3, 3, 0] } })), label: { show: true, position: 'right', fontSize: 10, color: t.muted, formatter: x => x.value + ' GW' } }],
    });
  });

  reg('lcoe', () => {
    const t = tokens(); const p = PALETTE();
    const cats = S.lcoe.map(r => r[0]);
    const seriesDef = [
      { n: 'Global', i: 1, c: p[0], w: 1.8, sym: false },
      { n: 'Asia', i: 2, c: p[1], w: 1.8, sym: false },
      { n: 'Europe', i: 3, c: p[2], w: 1.8, sym: false },
      { n: 'North America', i: 4, c: p[3], w: 1.8, sym: false },
    ].filter(s => S.lcoe.some(r => typeof r[s.i] === 'number'));
    return Object.assign(base(t, { top: 46, bottom: 26 }), {
      legend: { bottom: 0, left: 0, icon: 'circle', itemWidth: 7, itemHeight: 7, itemGap: 14, textStyle: { color: t.muted, fontSize: 11 } },
      tooltip: { trigger: 'axis', confine: true, backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.ink, fontSize: 12 }, valueFormatter: v => v === null ? 'n/a' : Number(v).toFixed(2) + ' USD/kWh' },
      xAxis: catAxis(t, cats, { boundaryGap: false }),
      yAxis: valAxis(t, { name: 'USD/kWh', nameTextStyle: { color: t.muted, fontSize: 10 }, nameGap: 14, axisLabel: { color: t.muted, fontSize: 11, formatter: v => v.toFixed(2) } }),
      series: seriesDef.map(s => ({
        name: s.n, type: 'line', data: S.lcoe.map(r => (typeof r[s.i] === 'number' ? r[s.i] : null)),
        lineStyle: { width: s.w, color: s.c }, itemStyle: { color: s.c },
        symbol: 'none', symbolSize: 0, connectNulls: true,
        areaStyle: s.n === 'Global' ? areaStyle(t, 0.09) : undefined,
      })),
    });
  });

  reg('breakdown', () => {
    const t = tokens(); const p = PALETTE();
    const rows = [...S.cost_breakdown].sort((a, b) => b[1] - a[1]);
    return Object.assign(base(t, { top: 34, bottom: 6 }), {
      legend: { show: false },
      grid: { left: 10, right: 34, top: 34, bottom: 18, containLabel: true },
      tooltip: { trigger: 'item', confine: true, backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.ink, fontSize: 12 }, formatter: x => `${x.name}<br/><b>${x.value}%</b>` },
      xAxis: xValAxis(t, { max: 100, axisLabel: { color: t.muted, fontSize: 10, formatter: v => v + '%' } }),
      yAxis: catAxis(t, rows.map(r => r[0]), { axisLabel: { color: t.muted, fontSize: 10, width: 150, overflow: 'break', lineHeight: 12 } }),
      series: [{ type: 'bar', barWidth: '62%', data: rows.map((r, i) => ({ value: r[1], itemStyle: { color: i === 0 ? p[0] : hexa(p[0], 0.35 + 0.1 * (rows.length - i)), borderRadius: [0, 3, 3, 0] } })), label: { show: true, position: 'right', fontSize: 10.5, color: t.muted, formatter: '{c}%' } }],
    });
  });

  function bandChart(rows, label, unit, color) {
    return () => {
      const t = tokens(); const p = PALETTE();
      return Object.assign(base(t, { top: 46, bottom: 26 }), {
        legend: { data: [label, '5th to 95th percentile'], bottom: 0, left: 0, icon: 'circle', itemWidth: 7, itemHeight: 7, textStyle: { color: t.muted, fontSize: 11 } },
        tooltip: { trigger: 'axis', confine: true, backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.ink, fontSize: 12 }, valueFormatter: v => (v === null ? 'n/a' : fmt(v, 1)) },
        xAxis: catAxis(t, rows.map(r => r[0]), { boundaryGap: false }),
        yAxis: valAxis(t, { name: unit, nameTextStyle: { color: t.muted, fontSize: 10 }, nameGap: 14 }),
        series: [
          { name: '5th to 95th percentile', type: 'line', data: rows.map(r => r[1]), stack: 'b', lineStyle: { opacity: 0 }, symbol: 'none', areaStyle: { color: 'transparent' }, silent: true, tooltip: { show: false } },
          { name: '5th to 95th percentile', type: 'line', data: rows.map(r => r[3] - r[1]), stack: 'b', lineStyle: { opacity: 0 }, symbol: 'none', areaStyle: { color: hexa(color || p[0], 0.12) }, silent: true, tooltip: { show: false } },
          { name: label, type: 'line', data: rows.map(r => r[2]), lineStyle: { width: 1.8, color: color || p[0] }, itemStyle: { color: color || p[0] }, symbol: 'none', symbolSize: 0, z: 4 },
        ],
      });
    };
  }
  reg('tic', bandChart(S.tic_trend, 'Weighted average', 'USD/kW'));
  reg('cf', bandChart(S.cf_trend, 'Weighted average', '%'));
  reg('omtrend', bandChart(S.om_trend, 'Weighted average', 'USD/kW/yr'));

  reg('omcountry', () => {
    const t = tokens(); const p = PALETTE();
    const rows = [...S.om_country].sort((a, b) => b[1] - a[1]).slice(0, 10).reverse();
    return Object.assign(base(t, { top: 34, bottom: 6 }), {
      legend: { show: false },
      grid: { left: 10, right: 34, top: 34, bottom: 18, containLabel: true },
      tooltip: { trigger: 'item', confine: true, backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.ink, fontSize: 12 }, formatter: x => `${x.name}<br/><b>${x.value}</b> USD/kW/yr` },
      xAxis: xValAxis(t, { axisLabel: { color: t.muted, fontSize: 10, formatter: v => compact(v) } }),
      yAxis: catAxis(t, rows.map(r => r[0]), { axisLabel: { color: t.muted, fontSize: 10.5, width: 110, overflow: 'break' } }),
      series: [{ type: 'bar', barWidth: '60%', data: rows.map((r, i) => ({ value: r[1], itemStyle: { color: i === rows.length - 1 ? p[0] : hexa(p[0], 0.45), borderRadius: [0, 3, 3, 0] } })), label: { show: true, position: 'right', fontSize: 10, color: t.muted } }],
    });
  });

  reg('invest', () => {
    const t = tokens(); const p = PALETTE();
    const rows = S.invest_gap;
    return Object.assign(base(t, { top: 40, bottom: 22 }), {
      legend: { show: false },
      tooltip: { trigger: 'item', confine: true, backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.ink, fontSize: 12 }, formatter: x => `${x.name}<br/><b>${x.value} bn USD</b> a year` },
      xAxis: catAxis(t, rows.map(r => String(r[0])), { axisLabel: { color: t.muted, fontSize: 10, interval: 0, width: 70, overflow: 'break', lineHeight: 12 } }),
      yAxis: valAxis(t, { name: 'USD bn', nameTextStyle: { color: t.muted, fontSize: 10 }, nameGap: 14 }),
      series: [{ type: 'bar', barWidth: '50%', data: rows.map((r, i) => ({ value: r[1], itemStyle: { color: i === rows.length - 1 ? p[0] : hexa(p[0], 0.4), borderRadius: [3, 3, 0, 0] } })), label: { show: true, position: 'top', fontSize: 10.5, color: t.muted } }],
    });
  });

  reg('wacc', () => {
    const t = tokens(); const p = PALETTE();
    const rows = [...S.wacc_offshore].sort((a, b) => a[1] - b[1]);
    const min = rows[0][1], max = rows[rows.length - 1][1];
    return Object.assign(base(t, { top: 34, bottom: 6 }), {
      legend: { show: false },
      grid: { left: 10, right: 34, top: 34, bottom: 18, containLabel: true },
      tooltip: { trigger: 'item', confine: true, backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.ink, fontSize: 12 }, formatter: x => `${x.name}<br/><b>${x.value}%</b>` },
      xAxis: xValAxis(t, { axisLabel: { color: t.muted, fontSize: 10, formatter: v => v + '%' } }),
      yAxis: catAxis(t, rows.map(r => r[0]), { axisLabel: { color: t.muted, fontSize: 10, width: 120, overflow: 'break' } }),
      series: [{ type: 'bar', barWidth: '58%', data: rows.map(r => ({ value: r[1], itemStyle: { color: hexa(p[0], 0.25 + 0.65 * ((r[1] - min) / (max - min || 1))), borderRadius: [0, 3, 3, 0] } })), label: { show: true, position: 'right', fontSize: 10, color: t.muted, formatter: '{c}%' } }],
    });
  });

  /* ---------- tables ---------- */
  const tableState = {};
  function renderTable(card, spec) {
    const host = card.querySelector('.tbl-host');
    const src = spec.table === 'market_2025' ? T.market_2025 : T.potential_table;
    const cols = src.columns.map(c => String(c || ''));
    const rows = src.rows.map(r => r.slice());
    const key = spec.id;
    const regionI = cols.findIndex(c => /region/i.test(c));
    const st = tableState[key] = tableState[key] || { sort: null, dir: -1, q: '', region: 'All', limit: 400 };

    const regions = regionI >= 0
      ? ['All', ...Array.from(new Set(rows.map(r => String(r[regionI]))).values())].filter(Boolean)
      : ['All'];

    host.innerHTML = `
      ${rows.length > 25 ? `<div class="toolrow">
        <input class="search" type="search" placeholder="Search country or market" aria-label="Search table">
        ${regionI >= 0 ? `<div class="chips"><span class="lbl">Region</span>${regions.map(r => `<button class="chip" data-r="${esc(r)}" aria-pressed="${r === 'All'}">${esc(shortRegion(r))}</button>`).join('')}</div>` : ''}
      </div>` : ''}
      <div class="tbl-wrap"><table><thead><tr></tr></thead><tbody></tbody></table></div>
      <div class="tblcount"></div>`;

    const tbody = host.querySelector('tbody');
    const thead = host.querySelector('thead tr');
    const count = host.querySelector('.tblcount');
    const search = host.querySelector('.search');

    thead.innerHTML = cols.map((c, i) => `<th data-i="${i}" class="${i === 0 ? '' : 'n'}">${esc(c)}</th>`).join('');

    function paint() {
      let view = rows.slice();
      if (st.q) {
        const q = st.q.toLowerCase();
        view = view.filter(r => cols.some((c, i) => String(r[i] ?? '').toLowerCase().includes(q)));
      }
      if (regionI >= 0 && st.region !== 'All') view = view.filter(r => String(r[regionI]) === st.region);
      if (st.sort !== null) {
        const i = st.sort, d = st.dir;
        view.sort((a, b) => {
          const av = a[i], bv = b[i];
          if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * d;
          return String(av ?? '').localeCompare(String(bv ?? '')) * d;
        });
      }
      tbody.innerHTML = view.slice(0, st.limit).map(r => `<tr>${cols.map((c, i) => {
        const v = r[i];
        const numeric = typeof v === 'number';
        const isYear = /^year$/i.test(c.trim());
        let txt = '';
        if (v !== null && v !== undefined && v !== '') {
          if (isYear) txt = String(v);
          else if (numeric) txt = Number.isInteger(v) ? fmt(v) : fmt(v, Math.abs(v) < 20 ? 3 : 1);
          else txt = String(v);
        }
        return `<td class="${i === 0 ? 'name' : (numeric ? 'n' : '')}">${esc(txt)}</td>`;
      }).join('')}</tr>`).join('');
      count.textContent = `${fmt(view.length)} ${view.length === 1 ? 'row' : 'rows'}${view.length > st.limit ? `, first ${st.limit} shown` : ''}`;
    }
    paint();

    thead.querySelectorAll('th').forEach(th => th.addEventListener('click', () => {
      const i = +th.dataset.i;
      if (st.sort === i) st.dir *= -1; else { st.sort = i; st.dir = -1; }
      thead.querySelectorAll('th').forEach(x => x.removeAttribute('aria-sort'));
      th.setAttribute('aria-sort', st.dir === 1 ? 'ascending' : 'descending');
      paint();
    }));
    if (search) {
      let deb;
      search.addEventListener('input', () => {
        clearTimeout(deb);
        deb = setTimeout(() => { st.q = search.value.trim(); paint(); }, 120);
      });
    }
    host.querySelectorAll('.chip').forEach(b => b.addEventListener('click', () => {
      st.region = b.dataset.r;
      host.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      paint();
    }));
  }
  function shortRegion(r) {
    return String(r).replace('Europe & Central Asia', 'Europe, Central Asia')
      .replace('Middle East & North Africa', 'Middle East, North Africa')
      .replace('Latin America & Caribbean', 'Latin America')
      .replace('Sub-Saharan Africa', 'Sub-Saharan Africa');
  }

  function renderSummary(host) {
    const rows = [
      ['Installed capacity', fmt(X.capacity_now, 1) + ' GW', X.capacity_year],
      ['Capacity added in the year', '+' + fmt(X.capacity_added, 1) + ' GW', X.capacity_year],
      ['Generation', fmt(X.generation_now, 1) + ' TWh', X.generation_year],
      ['Average LCOE', X.lcoe_now.toFixed(3) + ' USD/kWh', X.year_last],
      ['Total installed cost', fmt(X.tic_now) + ' USD/kW', X.year_last],
      ['Technical potential', fmt(Math.round(X.potential_total)) + ' GW', '2021'],
      ['2030 pathway', fmt(X.pathway_2030) + ' GW', 2030],
    ];
    host.innerHTML = `<div class="tbl-wrap"><table><thead><tr><th>Measure</th><th class="n">Value</th><th class="n">Year</th></tr></thead>
      <tbody>${rows.map(r => `<tr><td class="name">${esc(r[0])}</td><td class="n">${esc(r[1])}</td><td class="n">${esc(String(r[2]))}</td></tr>`).join('')}</tbody></table></div>`;
  }

  /* ---------- cards ---------- */
  function renderCards(host, name) {
    const t = T[name];
    if (!t) return;
    const cols = t.columns;
    const nameI = cols.findIndex(c => /name/i.test(c));
    const descI = cols.findIndex(c => /desc/i.test(c));
    const trlI = cols.findIndex(c => /trl|status/i.test(c));
    host.innerHTML = `<div class="cards2">${t.rows.filter(r => r[nameI]).slice(0, 8).map(r => `
      <div class="mini">
        <h4>${esc(r[nameI])}</h4>
        <p>${esc(r[descI] || '')}</p>
        ${r[trlI] ? `<span class="tag">${esc(r[trlI])}</span>` : ''}
      </div>`).join('')}</div>`;
  }

  /* ---------- outlook ---------- */
  reg('outlook-additions', () => {
    const t = tokens(); const p = PALETTE();
    const rows = (S.additions || []).filter(r => typeof r[1] === 'number');
    const need = X.needed_per_year;
    return Object.assign(base(t, { top: 46, bottom: 22 }), {
      legend: { show: false },
      tooltip: { trigger: 'item', confine: true, backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.ink, fontSize: 12 }, formatter: x => `${rows[x.dataIndex][0]}<br/><b>${fmt(x.value, 1)} GW</b> added` },
      xAxis: catAxis(t, rows.map(r => String(r[0])), { axisLabel: { color: t.muted, fontSize: 10.5, interval: 0 } }),
      yAxis: valAxis(t, { min: 0, max: Math.ceil(need * 1.12), name: 'GW a year', nameLocation: 'end', nameRotate: 90, nameGap: 40, nameTextStyle: { color: t.muted, fontSize: 10.5 } }),
      series: [{
        type: 'bar', barWidth: '54%',
        data: rows.map(r => r[1]),
        itemStyle: { color: p[0], borderRadius: [4, 4, 0, 0] },
        label: { show: true, position: 'top', color: t.muted, fontSize: 10.5, formatter: x => fmt(x.value, 1) },
        markLine: {
          symbol: 'none', silent: true,
          data: [{ yAxis: need }],
          lineStyle: { color: p[1], width: 1.8, type: 'dashed' },
          label: { position: 'insideEndTop', color: t.ink, fontSize: 10.5, fontWeight: 600, formatter: '81 GW a year' },
        },
      }],
    });
  });

  reg('outlook-invest', () => {
    const t = tokens(); const p = PALETTE();
    const rows = (S.additions || []).filter(r => typeof r[1] === 'number');
    const tic = X.tic_now, need = X.needed_per_year;
    let run = 0;
    const cum = rows.map(r => { run += (need - r[1]) * tic / 1000; return [String(r[0]), Math.round(run)]; });
    return Object.assign(base(t, { top: 46, bottom: 22, right: 96 }), {
      legend: { show: false },
      tooltip: { trigger: 'axis', confine: true, backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.ink, fontSize: 12 }, valueFormatter: v => 'USD ' + fmt(v, 0) + ' bn' },
      xAxis: catAxis(t, cum.map(r => r[0]), { axisLabel: { color: t.muted, fontSize: 10.5, interval: 0 } }),
      yAxis: valAxis(t, { name: 'USD bn', nameLocation: 'end', nameRotate: 90, nameGap: 46, nameTextStyle: { color: t.muted, fontSize: 10.5 } }),
      series: [{
        type: 'line', data: cum.map(r => r[1]), symbol: 'none', connectNulls: false,
        lineStyle: { width: 1.8, color: p[0] }, itemStyle: { color: p[0] },
        areaStyle: { color: hexa(p[0], 0.08) },
        endLabel: { show: true, color: t.ink, fontSize: 11.5, fontWeight: 600, formatter: x => 'USD ' + fmt(x.value, 0) + ' bn' },
      }],
    });
  });

  reg('outlook-path', () => {
    const t = tokens(); const p = PALETTE();
    const add = X.added_2025;
    const yrs = [2025, 2026, 2027, 2028, 2029, 2030];
    const rate = yrs.map(y => +(X.capacity_now + add * (y - 2025)).toFixed(1));
    const path = yrs.map(y => +(X.capacity_now + (X.pathway_2030 - X.capacity_now) * (y - 2025) / 5).toFixed(1));
    return Object.assign(base(t, { top: 46, bottom: 22 }), {
      grid: { left: 8, right: 110, top: 46, bottom: 22, containLabel: true },
      tooltip: { trigger: 'axis', confine: true, backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.ink, fontSize: 12 }, valueFormatter: v => fmt(v, 1) + ' GW' },
      legend: { show: false },
      xAxis: catAxis(t, yrs.map(String), { axisLabel: { color: t.muted, fontSize: 10.5, interval: 0 } }),
      yAxis: valAxis(t, { name: 'GW', nameLocation: 'end', nameRotate: 90, nameGap: 40, nameTextStyle: { color: t.muted, fontSize: 10.5 } }),
      series: [
        { name: 'Pathway to 494 GW', type: 'line', data: path, symbol: 'none', lineStyle: { width: 1.8, color: p[0], type: 'dashed' }, itemStyle: { color: p[0] },
          endLabel: { show: true, color: t.ink, fontSize: 11.5, fontWeight: 600, formatter: x => fmt(x.value, 0) + ' GW pathway' } },
        { name: 'At 8.4 GW a year', type: 'line', data: rate, symbol: 'none', lineStyle: { width: 1.8, color: p[1] }, itemStyle: { color: p[1] },
          endLabel: { show: true, color: t.ink, fontSize: 11.5, fontWeight: 600, formatter: x => fmt(x.value, 0) + ' GW at 8.4 a year' } },
      ],
    });
  });

  /* ---------- KPI strip ---------- */
  function kpiStrip() {
    const items = [
      { label: 'Installed capacity', v: X.capacity_now, unit: 'GW', to: 'overview', icon: 'i-bolt', dec: 1 },
      { label: 'Technical potential', v: Math.round(X.potential_total), unit: 'GW', to: 'resource', icon: 'i-globe' },
      { label: 'Average turbine', v: X.turbine_now, unit: 'MW', to: 'technology', icon: 'i-fan', dec: 1 },
      { label: 'Global average LCOE', v: X.lcoe_now, unit: 'USD/kWh', to: 'costs', icon: 'i-coin', dec: 3 },
      { label: 'Build rate needed', v: X.needed_per_year, unit: 'GW a year', to: 'technology', icon: 'i-up' },
    ];
    const host = document.getElementById('kpis');
    host.innerHTML = items.map(it => `
      <button class="kpi" data-go="${it.to}" type="button">
        <div class="kt"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><use href="#${it.icon}"/></svg><span>${esc(it.label)}</span></div>
        <div class="kv">${fmt(it.v, it.dec || 0)}<span class="u">${esc(it.unit)}</span></div>
      </button>`).join('');
    host.querySelectorAll('.kpi').forEach(b => b.addEventListener('click', () => show(b.dataset.go)));
  }

  /* ---------- tabs ---------- */
  const TAB_ICON = {
    sim: '<path d="M4 21v-7"/><path d="M4 10V3"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M20 21v-5"/><path d="M20 12V3"/><path d="M1 14h6"/><path d="M9 8h6"/><path d="M17 16h6"/>',
    overview: '<path d="M5 21v-6"/><path d="M12 21V3"/><path d="M19 21V9"/>',
    resource: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    technology: '<path d="M12.8 19.6A2 2 0 1 0 14 16H2"/><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"/><path d="M9.8 4.4A2 2 0 1 1 11 8H2"/>',
    costs: '<circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 18V6"/>',
    system: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    new: '<path d="M12 3v3"/><path d="M12 18v3"/><path d="M4.5 7.5l2 2"/><path d="M17.5 14.5l2 2"/><circle cx="12" cy="12" r="3.5"/>',
    data: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
  };
  const TABS = [
    { id: 'overview', label: 'Overview' },
    { id: 'resource', label: 'Resource' },
    { id: 'technology', label: 'Technology' },
    { id: 'system', label: 'System' },
    { id: 'costs', label: 'Economics' },
    { id: 'new', label: 'New' },
    { id: 'outlook', label: 'Outlook' },
    { id: 'sim', label: 'Simulator' },
    { id: 'data', label: 'Data' },
    { id: 'parked', label: 'Temp' },
  ];
  let current = 'overview';
  if (typeof ensureWorld === 'function') ensureWorld(); // preload the world map

  function buildTabs() {
    const host = document.getElementById('tabs');
    host.innerHTML = TABS.map(t => `<button class="tab" role="tab" id="tab-${t.id}" aria-controls="v-${t.id}" aria-selected="${t.id === current}" data-screen="${t.id}">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TAB_ICON[t.id] || ''}</svg>${t.label}</button>`).join('');
    host.querySelectorAll('.tab').forEach(b => {
      b.addEventListener('click', () => show(b.dataset.screen));
      b.addEventListener('keydown', ev => {
        const i = TABS.findIndex(x => x.id === b.dataset.screen);
        let j = null;
        if (ev.key === 'ArrowRight') j = (i + 1) % TABS.length;
        if (ev.key === 'ArrowLeft') j = (i - 1 + TABS.length) % TABS.length;
        if (ev.key === 'Home') j = 0;
        if (ev.key === 'End') j = TABS.length - 1;
        if (j !== null) { ev.preventDefault(); show(TABS[j].id); document.getElementById('tab-' + TABS[j].id).focus(); }
      });
    });
  }

  const BANDS = {
    overview: () => `The fleet is ${fmt(X.capacity_now)} GW against ${fmt(X.potential_total)} GW of technical potential`,
    resource: () => `Floating platforms hold ${Math.round(100 * X.potential_floating / X.potential_total)}% of the ${fmt(X.potential_total)} GW potential`,
    technology: () => `Turbines grew ${X.turbine_growth} times since 2015, while patent filings peaked in 2021`,
    costs: () => `Cost fell ${Math.abs(X.lcoe_change).toFixed(0)}% since 2010, and the build rate must rise ${X.build_ratio} times`,
    new: () => `978 GW of pipeline, and 211 GW of it needs a floating foundation`,
    data: () => `${X.potential_countries} countries and areas, ${D.sources.length} sources, and every figure traceable`,
  };

  function buildViews() {
    const host = document.getElementById('views');
    host.className = '';
    host.innerHTML = '';
    TABS.forEach(t => {
      const sec = document.createElement('section');
      sec.className = 'view' + (t.id === current ? ' on' : '');
      sec.id = 'v-' + t.id;
      sec.setAttribute('role', 'tabpanel');
      sec.setAttribute('aria-labelledby', 'tab-' + t.id);
      if (t.id === 'data') { sec.innerHTML = notesHTML(); host.appendChild(sec); return; }
      if (t.id === 'sim') { sec.innerHTML = simHTML(); host.appendChild(sec); return; }
      const grid = document.createElement('div');
      grid.className = 'grid';
      PANELS.filter(p => p.tab === t.id).forEach(p => grid.appendChild(makeCard(p)));
      sec.appendChild(grid);
      host.appendChild(sec);
    });
  }

  function makeCard(p) {
    if (p.kind === 'lead') {
      const l = document.createElement('div');
      l.className = 'lead';
      l.id = 'card-' + p.id;
      l.innerHTML = `<p>${esc(p.text)}</p>`;
      return l;
    }
    if (p.kind === 'figure') {
      const el = document.createElement('article');
      el.className = 'card ' + (p.span === 'half' ? 'half' : 'full') + ' fig';
      el.id = 'card-' + p.id;
      el.innerHTML = `<div class="hd"><h3>${esc(p.title)}</h3><p class="unit">${esc(p.unit)}</p></div>
        <figure><img src="${p.img}" alt="${esc(p.alt || '')}" loading="lazy" decoding="async"></figure>
        ${p.desc ? `<p class="cdesc">${esc(p.desc)}</p>` : ''}
        ${p.src ? `<p class="src"><b>Source:</b> ${srcHTML(p.src)}</p>` : ''}
        ${p.note ? `<p class="cnote">${esc(p.note)}</p>` : ''}`;
      return el;
    }
    if (p.kind === 'machine') {
      const el = document.createElement('article');
      el.className = 'card full mach';
      el.id = 'card-' + p.id;
      el.innerHTML = `<div class="hd"><h3>${esc(p.title)}</h3><p class="unit">${esc(p.unit)}</p></div>
        <div class="mach-stage" id="mach-stage">
          <img src="assets/machine/offshore-turbine-hero.png" alt="Offshore wind turbine in cutaway, rotor and nacelle visible" loading="lazy">
          <button class="mach-run" type="button">Open the model</button>
        </div>
        <dl class="mach-stats">
          <div><dt>Rated power</dt><dd>15.0 <i>MW</i><span>at 12 m/s</span></div>
          <div><dt>Rotor diameter</dt><dd>236 <i>m</i><span>three blades</span></div>
          <div><dt>Tip speed</dt><dd>77 <i>m/s</i><span>at rated output</span></div>
        </dl>
        ${p.src ? `<p class="src"><b>Source:</b> ${srcHTML(p.src)}</p>` : ''}`;
      el.querySelector('.mach-run').addEventListener('click', () => {
        window.open('assets/machine/offshore-turbine.html?v=15', '_blank', 'noopener');
      });
      return el;
    }
    if (p.kind === 'divider') {
      const d = document.createElement('div');
      d.className = 'divider';
      d.id = 'card-' + p.id;
      d.innerHTML = `<span>${esc(p.label)}</span>` + (p.note ? `<em class="dnote">${esc(p.note)}</em>` : '');
      return d;
    }
    const el = document.createElement('article');
    el.className = 'card ' + p.span + ' ' + (p.h || 'h300');
    el.id = 'card-' + p.id;
    const title = typeof p.title === 'function' ? p.title() : p.title;
    const unit = typeof p.unit === 'function' ? p.unit() : p.unit;
    el.innerHTML = `<div class="hd"><h3>${esc(title)}</h3><p class="unit">${esc(unit)}</p></div>
      <div class="${p.kind === 'table' || p.kind === 'cards' ? 'tbl-host' : 'plot'}" id="${p.id}"></div>
      ${p.kind === 'svg' ? `<button class="zoom" data-zoom="${p.id}" aria-label="Enlarge drawing">Enlarge</button>` : ''}      ${p.mtext ? `<div class="mmob">${p.mtext}</div>` : ''}

      ${p.desc ? `<p class="cdesc">${esc(p.desc)}</p>` : ''}
      ${p.src ? `<p class="src"><b>Source:</b> ${srcHTML(p.src)}</p>` : ''}
      ${p.note ? `<p class="cnote">${esc(p.note)}</p>` : ''}`;
    return el;
  }

  function mountTab(tab) {
    if (tab === 'data') return;
    if (tab === 'sim') { const sec = document.getElementById('v-sim'); if (sec) initSim(sec); return; }
    if ((tab === 'new' || tab === 'technology' || tab === 'system') && !NEWT) {
      fetch('data/newtab.json').then(r => r.json()).then(d => { NEWT = d; mountTab(tab); }).catch(() => {});
      return;
    }
    PANELS.filter(p => p.tab === tab).forEach(p => {
      const el = document.getElementById(p.id);
      if (!el) return;
      window.__axisUnit = p.unit || '';
      if (p.kind === 'summary') {
        if (!el.dataset.done) { renderSummary(el); el.dataset.done = '1'; }
      } else if (p.kind === 'table') {
        const card = document.getElementById('card-' + p.id);
        if (card && !card.dataset.done) { renderTable(card, p); card.dataset.done = '1'; }
      } else if (p.kind === 'svg') {
        if (!el.dataset.done) { el.innerHTML = svgBuild[p.build](); el.dataset.done = '1'; el.setAttribute('data-theme-drawn','1'); }
      } else if (p.kind === 'cards') {
        if (!el.dataset.done) { renderCards(el, p.cards); el.dataset.done = '1'; }
      } else if (p.id === 'map' || p.id === 'map2' || p.id === 'map5') {
        drawMap(p.id);
      } else if (p.id === 'map3') {
        drawPipeline();
      } else if (buildById[p.id]) {
        mount(p.id, buildById[p.id]);
        requestAnimationFrame(() => { const c = charts.get(p.id); if (c) c.resize(); });
      }
    });
  }

  function show(tab) {
    if (!TABS.some(t => t.id === tab)) return;
    const ov = document.getElementById('v-overview'), kp = document.getElementById('kpis');
    if (ov && kp && kp.parentElement !== ov) ov.insertBefore(kp, ov.firstChild);
    current = tab;
    document.querySelectorAll('.tab').forEach(b => b.setAttribute('aria-selected', String(b.dataset.screen === tab)));
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + tab));
    mountTab(tab);
    setTimeout(markSwipable, 700);
    setTimeout(markSwipable, 1800);
    if (history.replaceState) history.replaceState(null, '', '#' + tab);
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }

  /* ---------- notes ---------- */
  function notesHTML() {
    const seen = new Set();
    const srcList = D.sources.filter(s => {
      const k = (s.title || '') + '|' + (s.citation || '');
      if (seen.has(k)) return false;
      seen.add(k); return true;
    }).map(s => `<div class="srcline"><span class="st">${esc(s.title || '')}</span><span class="sc">${esc(s.citation || '')}</span></div>`).join('');
    return `<div class="notes">
      
      <div class="block">
        <h3>Definitions</h3>
        <ul>
          <li><b>LCOE</b>: levelised cost of electricity, the constant price per kWh that recovers all costs over the life of the plant at a given cost of capital.</li>
          <li><b>Total installed cost</b>: capital cost per kW of capacity, excluding transmission assets that sit outside the project boundary.</li>
          <li><b>Capacity factor</b>: electricity generated over a year divided by the output the plant would produce running at full capacity for the same period.</li>
          <li><b>Technical potential</b>: fixed-bottom resource in water up to 50 m and floating resource in water from 50 m to 1,000 m.</li>
        </ul>
      </div>
      <div class="block">
        <h3>Sources</h3>
        <p>All figures are drawn from IRENA and ESMAP publications. The data workbook behind this page is available from the download button.</p>
        <div class="srclist">${srcList}</div>
      </div>
      <div class="block">
        <h3>Data points</h3>
        <div class="kv-row"><span>Countries and areas in the potential dataset</span><span>${fmt(X.potential_countries)}</span></div>
        <div class="kv-row"><span>Sum of country potential</span><span>${fmt(Math.round(X.potential_total))} GW</span></div>
        <div class="kv-row"><span>Sum of regional potential, fixed plus floating</span><span>${fmt(X.potential_fixed + X.potential_floating)} GW</span></div>
        <div class="kv-row"><span>Installed capacity, ${X.capacity_year}</span><span>${fmt(X.capacity_now, 1)} GW</span></div>
        <div class="kv-row"><span>Last data point in the cost series</span><span>${arr(S.lcoe[S.lcoe.length - 1], 0)}</span></div>
        <p style="margin-top:10px">Country totals and regional totals differ by a rounding margin of about ${fmt(Math.abs(Math.round(X.potential_total) - (X.potential_fixed + X.potential_floating)))} GW because each is summed from a different sheet of the source workbook.</p>
      </div>
    </div>`;
  }

  /* ---------- download ---------- */
  function initDownload() {
    const btn = $('#dl');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const payload = JSON.stringify(window.__DATA__, null, 2);
      const blob = new Blob([payload], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'offshore-wind-data.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
  }

  /* ---------- boot ---------- */
  const ICONS = {
    'i-pulse': '<path d="M3 12h4l2.5-6 4 12L16 12h5"/>',
    'i-globe': '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 2.5 15.4 0 18M12 3c-2.5 2.6-2.5 15.4 0 18"/>',
    'i-fan': '<path d="M12 12 7 7m5 5 5-5m-5 5-5 5m5-5 5 5"/><circle cx="12" cy="12" r="2"/>',
    'i-coin': '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v10M9.5 9.5h3.2a1.8 1.8 0 0 1 0 3.6H9.8a1.8 1.8 0 0 0 0 3.6h3.7"/>',
    'i-up': '<path d="M4 17l6-6 4 4 6-7"/><path d="M15 8h5v5"/>',
    'i-doc': '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
    'i-bolt': '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  };

  function injectIcons() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
    svg.style.position = 'absolute';
    svg.innerHTML = Object.entries(ICONS).map(([id, d]) => `<symbol id="${id}" viewBox="0 0 24 24">${d}</symbol>`).join('');
    document.body.appendChild(svg);
  }


  /* ---------- new tab ---------- */
  let NEWT = null;
  const NPAL = ['#0073AB', '#00A3CA', '#86BC25', '#F4B700', '#EE8700', '#B03218'];

  function newReady() {
    const host = document.getElementById('new-unavailable');
    if (!host) return;
  }

  reg('price-lcoe', () => {
    const t = tokens(), o = base(t, { top: 52 });
    if (!NEWT) return o;
    const years = NEWT.lcoe.map(r => r.y).filter(y => y >= 2015);
    const prices = Object.entries(NEWT.prices).slice(0, 4);
    const series = prices.map(([name, rows], i) => ({
      name, type: 'line', smooth: 0.25, symbol: 'none',
      lineStyle: { width: 1.8, color: NPAL[i] },
      itemStyle: { color: NPAL[i] },
      data: years.map(y => { const f = rows.find(r => r.y === y); return f ? f.v : null; }),
    }));
    series.push({
      name: 'Offshore LCOE', type: 'line', smooth: 0.25, symbol: 'none',
      lineStyle: { width: 1.8, color: t.ink, type: 'solid' },
      itemStyle: { color: t.ink },
      data: years.map(y => { const f = NEWT.lcoe.find(r => r.y === y); return f ? f.v : null; }),
    });
    return Object.assign(o, {
      xAxis: Object.assign(axisCommon(t), { type: 'category', data: years, boundaryGap: false }),
      yAxis: valAxis(t, { name: 'USD/MWh', splitLine: { show: true, lineStyle: { color: t.line, opacity: 0.5 } } }),
      series,
      legend: Object.assign(o.legend, { top: 8, bottom: 'auto' }),
    });
  });

  reg('cfd', () => {
    const t = tokens(), o = base(t, { top: 52 });
    if (!NEWT) return o;
    const rows = NEWT.cfd_uk;
    const cats = rows.map(r => r.round);
    return Object.assign(o, {
      xAxis: Object.assign(axisCommon(t), { type: 'category', data: cats }),
      yAxis: [
        valAxis(t, { name: 'GBP/MWh', splitLine: { show: true, lineStyle: { color: t.line, opacity: 0.5 } } }),
        valAxis(t, { name: 'GW', position: 'right', splitLine: { show: false } }),
      ],
      series: [
        { name: 'Capacity awarded', type: 'bar', yAxisIndex: 1, barWidth: '46%',
          itemStyle: { color: '#c3ccd4', borderRadius: [2, 2, 0, 0] },
          data: rows.map(r => r.gw) },
        { name: 'Strike price', type: 'line', yAxisIndex: 0, symbol: 'circle', symbolSize: 6,
          lineStyle: { width: 1.8, color: t.ink }, itemStyle: { color: t.ink },
          connectNulls: false, data: rows.map(r => r.price) },
      ],
      legend: Object.assign(o.legend, { top: 8, bottom: 'auto' }),
    });
  });

  function scatterNew(id, key, unit, cap) {
    const t = tokens(), o = base(t, { top: 52 });
    if (!NEWT) return o;
    const ST = ['Operating', 'Under construction', 'Pre-construction', 'Announced'];
    // four separable hues, literal, so a dense cloud can be told apart; the map keeps its own ramp
    const STC = ['#12181c', '#0073ab', '#86bc25', '#f3913a'];
    const series = ST.map((label, i) => ({
      name: label, type: 'scatter', symbolSize: 5,
      itemStyle: { color: STC[i], opacity: 0.8 },
      data: NEWT.points.filter(p => p.st === i && p[key] != null && p[key] <= cap).map(p => [p.mw, p[key]]),
    })).filter(s2 => s2.data.length);
    return Object.assign(o, {
      xAxis: Object.assign(axisCommon(t), { type: 'value', min: 0 }),
      yAxis: valAxis(t, { name: unit, min: 0, splitLine: { show: true, lineStyle: { color: t.line, opacity: 0.5 } } }),
      series,
      legend: Object.assign(o.legend, { top: 8, bottom: 'auto' }),
      tooltip: Object.assign(o.tooltip, { trigger: 'item', formatter: p2 => `${p2.seriesName}<br/>${p2.value[0]} MW · ${p2.value[1]} ${unit}` }),
    });
  }
  reg('depth', () => scatterNew('depth', 'depth', 'm', 200));
  reg('dist', () => scatterNew('dist', 'km', 'km', 200));


  /* ---------- foundation infographic ---------- */
  const svgBuild = {};

  svgBuild.foundations = () => {
    // chart-system tokens for the three foundation classes
    const C = { mono: '#0073a7', jacket: '#0b7c7f', float: '#f3913a' };
    const cls = d => d <= 40 ? 'mono' : (d <= 60 ? 'jacket' : 'float');
    const agg = { op: { mono: 0, jacket: 0, float: 0 }, pipe: { mono: 0, jacket: 0, float: 0 } };
    if (NEWT) NEWT.points.forEach(pt => {
      if (pt.depth == null || pt.depth > 300) return;
      agg[pt.st === 0 ? 'op' : 'pipe'][cls(pt.depth)] += pt.mw;
    });
    const tot = k => agg[k].mono + agg[k].jacket + agg[k].float;
    const gw = v => (v / 1000) >= 100 ? (v / 1000).toFixed(0) : (v / 1000).toFixed(1);
    const nPipe = NEWT ? NEWT.points.filter(pt => pt.st !== 0 && pt.depth != null && pt.depth <= 300).length : 0;

    const W = 1180;
    const machine = (x, w, file, label, sub, stat) => `
      <image x="${x - w / 2}" y="44" width="${w}" height="200" href="assets/img/${file}.webp" preserveAspectRatio="xMidYMax meet"/>
      <line x1="${x - w / 2}" y1="256" x2="${x + w / 2}" y2="256" stroke="${tokens().ink}" stroke-opacity="0.28"/>
      <text x="${x}" y="276" text-anchor="middle" font-size="13.5" font-weight="600" fill="${tokens().ink}">${label}</text>
      <text x="${x}" y="293" text-anchor="middle" font-size="11.5" fill="#5b666d">${sub}</text>
      <text x="${x}" y="309" text-anchor="middle" font-size="11.5" fill="#5b666d">${stat}</text>`;

    // stacked bars: absolute GW, zero baseline, no percentages
    const BH = 30, X0 = 690, BW = 430;
    const bar = (y, k) => {
      const total = tot(k);
      let x = X0;
      const out = [`<text x="${X0}" y="${y - 10}" font-size="11" font-weight="600" fill="${tokens().ink}">${{ op: 'Operating fleet', pipe: 'Pipeline' }[k]} · ${gw(total)} GW</text>`];
      ['mono', 'jacket', 'float'].forEach(c => {
        const w = BW * agg[k][c] / total;
        if (w < 0.6) return;
        out.push(`<rect x="${x}" y="${y}" width="${w}" height="${BH}" fill="${C[c]}"/>`);
        if (w >= 58) out.push(`<text x="${x + w / 2}" y="${y + 20}" text-anchor="middle" font-size="12" font-weight="600" fill="${c === 'float' ? '#0f172a' : '#ffffff'}">${gw(agg[k][c])} GW</text>`);
        x += w;
      });
      return out.join('');
    };

    return `<svg viewBox="0 0 ${W} 340" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-labelledby="found-title found-desc" font-family="Inter, system-ui, sans-serif">
      <title id="found-title">Turbine and foundation types, 2026</title>
      <desc id="found-desc">A monopile and a floating turbine drawn side by side, with the water depth each foundation works in, and the operating fleet and pipeline split by foundation class in gigawatts.</desc>
      <image x="6" y="26" width="600" height="252" href="assets/img/foundations6.webp" preserveAspectRatio="xMidYMid meet"/>
      <text x="56" y="300" text-anchor="middle" font-size="11" fill="#5b666d">Monopile</text><text x="156" y="300" text-anchor="middle" font-size="11" fill="#5b666d">Jacket</text><text x="256" y="300" text-anchor="middle" font-size="11" fill="#5b666d">Semi-sub</text><text x="356" y="300" text-anchor="middle" font-size="11" fill="#5b666d">Spar</text><text x="456" y="300" text-anchor="middle" font-size="11" fill="#5b666d">Tension leg</text><text x="556" y="300" text-anchor="middle" font-size="11" fill="#5b666d">Barge</text>
      <g transform="translate(0,0)">
        ${bar(74, 'op')}
        ${bar(164, 'pipe')}
      </g>
      <g font-size="10.5" fill="#5b666d">
        <rect x="${X0}" y="228" width="10" height="10" fill="${C.mono}"/><text x="${X0 + 15}" y="237">Monopile</text>
        <rect x="${X0 + 84}" y="228" width="10" height="10" fill="${C.jacket}"/><text x="${X0 + 99}" y="237">Jacket</text>
        <rect x="${X0 + 158}" y="228" width="10" height="10" fill="${C.float}"/><text x="${X0 + 173}" y="237">Floating</text>
      </g>
      <text x="${X0}" y="272" font-size="11" fill="#5b666d">Pipeline reads 978 GW across ${nPipe} phases with a depth reading;</text>
      <text x="${X0}" y="289" font-size="11" fill="#5b666d">211 GW of it needs a floating foundation.</text>
    </svg>`;
  };

  svgBuild.drive = () => {
    const W = 1180;
    const DD = '#0073a7', GEAR = '#f3913a', MID = '#0b7c7f', OTHER = '#c9d2da';
    const queue = [
      { label: 'Siemens Gamesa', note: 'direct drive', gw: 10.8, c: DD },
      { label: 'Vestas', note: 'geared', gw: 6.0, c: GEAR },
      { label: 'Other suppliers', note: 'mixed and unstated', gw: 16.5, c: OTHER }
    ];
    const orders = [
      { label: 'Siemens Gamesa', gw: 1.9, c: DD },
      { label: 'Vestas', gw: 2.6, c: GEAR },
      { label: 'Ming Yang', gw: 1.3, c: MID },
      { label: 'Others', gw: 7.8, c: OTHER }
    ];
    const TOP = 33.3;
    const X0 = 640, BW = 470, BH = 44;
    const bar = (y, rows, title, scale) => {
      const total = rows.reduce((a, r) => a + r.gw, 0);
      let x = X0;
      const out = [`<text x="${X0}" y="${y - 12}" font-size="11.5" font-weight="600" fill="${tokens().ink}">${title} · ${total.toFixed(1)} GW</text>`];
      rows.forEach(r => {
        const w = BW * r.gw / scale;
        out.push(`<rect x="${x}" y="${y}" width="${w}" height="${BH}" fill="${r.c}"/>`);
        if (w >= 18) out.push(`<text x="${x + w / 2}" y="${y + 27}" text-anchor="middle" font-size="${w >= 44 ? 12.5 : 9.5}" font-weight="600" fill="${(r.c === OTHER || r.c === GEAR) ? '#0f172a' : '#ffffff'}">${r.gw.toFixed(1)}</text>`);
        x += w;
      });
      let lx = X0;
      rows.forEach(r => {
        out.push(`<rect x="${lx}" y="${y + BH + 12}" width="9" height="9" fill="${r.c}"/><text x="${lx + 13}" y="${y + BH + 20}" font-size="10.5" fill="#5b666d">${r.label}</text>`);
        lx += 13 + r.label.length * 5.6 + 14;
      });
      return out.join('');
    };
    const machine = (cx, w, file, label, sub) => `
      <image x="${cx - w / 2}" y="6" width="${w * 1.3}" height="252" href="assets/img/${file}.webp" preserveAspectRatio="xMidYMax meet"/>
      <text x="${cx}" y="286" text-anchor="middle" font-size="13.5" font-weight="600" fill="${tokens().ink}">${label}</text>
      <text x="${cx}" y="304" text-anchor="middle" font-size="11" fill="#5b666d">${sub}</text>`;

    return `<svg viewBox="0 0 ${W} 340" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-labelledby="drive-title drive-desc" font-family="Inter, system-ui, sans-serif">
      <title id="drive-title">Direct drive or gearbox, what the build queue says</title>
      <desc id="drive-desc">A direct drive nacelle and a geared nacelle shown open, beside the offshore build queue split by supplier and drivetrain, and the turbine contracts awarded in 2025.</desc>
      ${machine(150, 260, 'dd_cut', 'Direct drive', 'no gearbox, generator at rotor speed')}
      ${machine(410, 260, 'gb_cut', 'Geared', 'gearbox, faster and smaller generator')}
      ${bar(62, queue, 'Under construction', 33.3)}
      ${bar(178, orders, 'Awarded in 2025', 13.6)}

    </svg>`;
  };

  svgBuild.blade = () => {
    const W = 1180, BLUE = '#0073a7', GEAR = '#f3913a', MID = '#0b7c7f';
    const rows = [
      { m: 'SG 14-222 DD', v: 108.0, c: BLUE },
      { m: 'V236-15.0 MW', v: 115.5, c: GEAR },
      { m: 'MySE 18.5-260', v: 127.5, c: MID }
    ];
    const X0 = 350, MAXW = 330, SC = MAXW / 127.5, VX = X0 + MAXW + 22;
    const bars = rows.map((r, i) => {
      const y = 92 + i * 74, w = r.v * SC;
      return `<text x="${X0}" y="${y - 9}" font-size="12" font-weight="600" fill="${tokens().ink}">${r.m}</text>
        <rect x="${X0}" y="${y}" width="${w}" height="20" fill="${r.c}"/>
        <text x="${VX}" y="${y + 15}" font-size="12.5" font-weight="600" fill="${tokens().ink}" font-variant-numeric="tabular-nums">${r.v.toFixed(1)} m</text>`;
    }).join('');
    return `<svg viewBox="0 0 ${W} 340" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-labelledby="bl-t bl-d" font-family="Inter, system-ui, sans-serif">
      <title id="bl-t">The blade sets the limit</title>
      <desc id="bl-d">A three bladed rotor, blade lengths of three offshore turbine models, and a blade on a road trailer.</desc>
      <image x="6" y="24" width="300" height="290" href="assets/img/blade_rotor.webp" preserveAspectRatio="xMidYMid meet"/>
      ${bars}
      <image x="900" y="52" width="266" height="220" href="assets/img/blade_truck.webp" preserveAspectRatio="xMidYMid meet"/>
      <text x="1033" y="300" text-anchor="middle" font-size="11" fill="#5b666d">A 108 m blade on the road</text>
      <line x1="900" y1="30" x2="900" y2="320" stroke="${tokens().ink}" stroke-opacity="0.12"/>
    </svg>`;
  };

  svgBuild.cable = () => {
    const W = 1180, BLUE = '#0073a7', ORANGE = '#f3913a';
    const bands = [
      { m: 'under 25 km', v: 633.0, dc: false },
      { m: '25 to 50 km', v: 316.6, dc: false },
      { m: '50 to 100 km', v: 182.6, dc: null },
      { m: '100 km and beyond', v: 34.7, dc: true }
    ];
    const X0 = 210, MAXW = 700, SC = MAXW / 640;
    const rows = bands.map((b, i) => {
      const y = 236 + i * 44, w = Math.max(b.v * SC, 2);
      const fill = b.dc === null ? BLUE : (b.dc ? ORANGE : BLUE);
      const op = b.dc === null ? 0.45 : 1;
      return `<text x="${X0 - 14}" y="${y + 14}" text-anchor="end" font-size="12" fill="#5b666d">${b.m}</text>
        <rect x="${X0}" y="${y}" width="${w}" height="18" fill="${fill}" fill-opacity="${op}"/>
        <text x="1140" y="${y + 14}" text-anchor="end" font-size="12.5" font-weight="600" fill="${tokens().ink}" font-variant-numeric="tabular-nums">${b.v.toFixed(0)} GW</text>`;
    }).join('');
    return `<svg viewBox="0 0 ${W} 420" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-labelledby="cb-t cb-d" font-family="Inter, system-ui, sans-serif">
      <title id="cb-t">Where the cable changes technology</title>
      <desc id="cb-d">An AC substation and a DC converter platform, above the offshore pipeline split by distance to shore.</desc>
      <image x="24" y="6" width="300" height="150" href="assets/img/cable_ac.webp" preserveAspectRatio="xMidYMid meet"/>
      <text x="174" y="176" text-anchor="middle" font-size="12" font-weight="600" fill="${BLUE}">AC platform</text>
      <text x="174" y="193" text-anchor="middle" font-size="11" fill="#5b666d">one transformer deck</text>
      <image x="360" y="6" width="330" height="150" href="assets/img/cable_dc.webp" preserveAspectRatio="xMidYMid meet"/>
      <text x="525" y="176" text-anchor="middle" font-size="12" font-weight="600" fill="${ORANGE}">DC converter</text>
      <text x="525" y="193" text-anchor="middle" font-size="11" fill="#5b666d">valve halls, conversion both ends</text>
      <text x="740" y="100" font-size="12" fill="#5b666d">Alternating current serves the</text>
      <text x="740" y="118" font-size="12" fill="#5b666d">short bands; beyond about 80 km</text>
      <text x="740" y="136" font-size="12" fill="#5b666d">conversion to DC pays for itself.</text>
      ${rows}
      <rect x="${X0}" y="404" width="9" height="9" fill="${BLUE}"/><text x="${X0 + 14}" y="412" font-size="10.5" fill="#5b666d">Alternating current</text>
      <rect x="${X0 + 160}" y="404" width="9" height="9" fill="${ORANGE}"/><text x="${X0 + 174}" y="412" font-size="10.5" fill="#5b666d">Direct current</text>
    </svg>`;
  };

  // shared right-hand callout column for the structural technology cards
  const callouts = (rows, x, y0, step, w) => rows.map((r, i) => {
    const y = y0 + i * step;
    return `<circle cx="${x + 4}" cy="${y - 4}" r="3" fill="#f3913a"/>
      <text x="${x + 16}" y="${y}" font-size="12.5" font-weight="600" fill="${tokens().ink}">${r[0]}</text>
      <text x="${x + 16}" y="${y + 17}" font-size="11.5" fill="#5b666d">${r[1]}</text>`;
  }).join('');

  svgBuild.tower = () => {
    const W = 560;
    return `<svg viewBox="0 0 ${W} 340" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-labelledby="tw-t tw-d" font-family="Inter, system-ui, sans-serif">
      <title id="tw-t">The tower is a stack of bolted cans</title>
      <desc id="tw-d">Tower sections on a barge and an assembled turbine, with the four load path components named.</desc>
      <image x="6" y="26" width="250" height="230" href="assets/img/towerbarge.webp" preserveAspectRatio="xMidYMid meet"/>
      <image x="236" y="46" width="130" height="216" href="assets/img/towerint.webp" preserveAspectRatio="xMidYMid meet"/>
      ${callouts([
        ['Tower cans', 'rolled steel sections'],
        ['Transition piece', 'transition piece and landing'],
        ['Connection', 'grouted or bolted to the pile'],
        ['Hub height', 'hub height sets clearance']
      ], 372, 66, 62)}
    </svg>`;
  };

  svgBuild.install = () => {
    const W = 560;
    return `<svg viewBox="0 0 ${W} 340" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-labelledby="in-t in-d" font-family="Inter, system-ui, sans-serif">
      <title id="in-t">Nothing gets installed without a jack-up</title>
      <desc id="in-d">A self-elevating installation vessel standing on four legs with a monopile under the crane.</desc>
      <image x="4" y="30" width="300" height="250" href="assets/img/wtiv.webp" preserveAspectRatio="xMidYMid meet"/>
      ${callouts([
        ['Legs on the seabed', 'the hull is lifted clear of the sea surface'],
        ['Heavy-lift crane', 'upends and lowers the pile'],
        ['Deck space', 'components arrive by feeder barge'],
        ['Weather window', 'weather sets the installation schedule']
      ], 330, 76, 62)}
    </svg>`;
  };

  svgBuild.moorings = () => {
    const W = 1180;
    return `<svg viewBox="0 0 ${W} 340" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-labelledby="mo-t mo-d" font-family="Inter, system-ui, sans-serif">
      <title id="mo-t">Floating asks three things of the seabed</title>
      <desc id="mo-d">A floating platform held by three mooring lines to anchors, with the dynamic cable detail beside it.</desc>
      <image x="10" y="24" width="330" height="270" href="assets/img/floating.webp" preserveAspectRatio="xMidYMid meet"/>
      <image x="352" y="40" width="230" height="230" href="assets/img/dyncable.webp" preserveAspectRatio="xMidYMid meet"/>
      ${callouts([
        ['Mooring lines', 'catenary chain or taut synthetic rope'],
        ['Anchors', 'suction bucket or drag-embedded anchor'],
        ['Dynamic cable', 'lazy-wave catenary, flexing over the asset life'],
        ['The stake', '211 GW of floating pipeline depends on all three']
      ], 610, 70, 62, 520)}
    </svg>`;
  };

  svgBuild.om = () => {
    const W = 1180, BLUE = '#0073a7', ORANGE = '#f3913a';
    return `<svg viewBox="0 0 ${W} 340" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-labelledby="om-t om-d" font-family="Inter, system-ui, sans-serif">
      <title id="om-t">Distance from shore picks the boat</title>
      <desc id="om-d">A service operation vessel and a crew transfer vessel, with the share of the pipeline beyond fifty kilometres.</desc>
      <image x="8" y="26" width="300" height="230" href="assets/img/sov.webp" preserveAspectRatio="xMidYMid meet"/>
      <text x="158" y="272" text-anchor="middle" font-size="12" font-weight="600" fill="${tokens().ink}">Service operation vessel</text>
      <text x="158" y="288" text-anchor="middle" font-size="11" fill="#5b666d">lives on the field for weeks, gangway to the tower</text>
      <image x="330" y="40" width="210" height="210" href="assets/img/ctv.webp" preserveAspectRatio="xMidYMid meet"/>
      <text x="435" y="272" text-anchor="middle" font-size="12" font-weight="600" fill="${tokens().ink}">Crew transfer vessel</text>
      <text x="435" y="288" text-anchor="middle" font-size="11" fill="#5b666d">day return from port, fender against the boat landing</text>
      <line x1="580" y1="40" x2="580" y2="300" stroke="${tokens().ink}" stroke-opacity="0.12"/>
      <text x="612" y="66" font-size="11" font-weight="600" fill="#5b666d" letter-spacing="0.04em">PIPELINE BY DISTANCE TO SHORE</text>
      <rect x="612" y="86" width="386" height="26" fill="${BLUE}"/>
      <text x="622" y="104" font-size="12" font-weight="600" fill="#ffffff">633 GW under 25 km</text>
      <rect x="612" y="124" width="193" height="26" fill="${BLUE}" fill-opacity="0.72"/>
      <text x="622" y="142" font-size="12" font-weight="600" fill="#ffffff">317 GW</text>
      <text x="818" y="142" font-size="11.5" fill="#5b666d">25 to 50 km</text>
      <rect x="612" y="162" width="111" height="26" fill="${ORANGE}" fill-opacity="0.55"/>
      <text x="736" y="180" font-size="11.5" fill="#5b666d">50 to 100 km, 183 GW</text>
      <rect x="612" y="200" width="21" height="26" fill="${ORANGE}"/>
      <text x="644" y="218" font-size="11.5" fill="#5b666d">beyond 100 km, 35 GW</text>
      <text x="612" y="258" font-size="12.5" fill="${tokens().ink}">218 GW of the pipeline sits more than 50 km out,</text>
      <text x="612" y="277" font-size="12.5" fill="${tokens().ink}">where a day return stops working.</text>
    </svg>`;
  };

  svgBuild.array = () => {
    const W = 1180;
    return `<svg viewBox="0 0 ${W} 340" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-labelledby="ar-t ar-d" font-family="Inter, system-ui, sans-serif">
      <title id="ar-t">Inside the farm, a grid of its own</title>
      <desc id="ar-d">Turbines daisy chained by array cables into an offshore substation, which sends one export cable to shore.</desc>
      <image x="4" y="8" width="600" height="320" href="assets/img/array.webp" preserveAspectRatio="xMidYMid meet"/>
      ${callouts([
        ['Strings', 'turbines connected in series, one cable per row'],
        ['Voltage', '33 or 66 kV within the farm'],
        ['Substation', 'collects the strings onto a single busbar'],
        ['Then one cable', 'a single export circuit carries the total']
      ], 500, 72, 64)}
      <text x="500" y="300" font-size="11.5" fill="#5b666d">The average announced phase is 1.1 GW; most of the copper sits in the array network.</text>
    </svg>`;
  };

  const techHalf = (id, title, desc, img, rows, imgW) => `<svg viewBox="0 0 560 340" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-labelledby="${id}-t ${id}-d" font-family="Inter, system-ui, sans-serif">
      <title id="${id}-t">${title}</title>
      <desc id="${id}-d">${desc}</desc>
      <image x="4" y="34" width="${imgW || 250}" height="236" href="assets/img/${img}.webp" preserveAspectRatio="xMidYMid meet"/>
      ${callouts(rows, 276, 78, 66)}
    </svg>`;

  svgBuild.monoyard = () => techHalf('my', 'Monopiles start as rolled plate', 'Steel cans on rollers under a gantry crane.',
    'monoyard', [['Plate to can', 'plate is rolled, welded and coated'], ['Weight', 'yard siting follows water depth and quay capacity'], ['Load-out', 'load-out direct from quay to barge']], 258);

  svgBuild.bladefactory = () => techHalf('bf', 'A blade spends a week in the mould', 'A blade in its half mould under a spreader bar.',
    'bladefactory', [['Layup', 'glass and carbon fibre laid in a heated mould'], ['Root ring', 'bolted interface to the hub'], ['One piece', 'or segmented for transport']], 258);

  svgBuild.scour = () => techHalf('sc', 'The seabed erodes, so it is armoured', 'Rock armour around a pile, with a survey vessel above.',
    'scour', [['Scour', 'currents remove sediment around the pile'], ['Rock armour', 'placed after pile installation'], ['Survey', 'sonar surveys the mound over the asset life']], 258);

  svgBuild.landfall = () => techHalf('lf', 'The beach is drilled, not dug', 'A drilling rig above the entry pit, cable emerging inland.',
    'landfall', [['Directional drill', 'a duct beneath beach and dune'], ['No open trench', 'the shoreline remains intact'], ['Joint bay', 'transition from submarine to land cable']], 258);

  svgBuild.repair = () => techHalf('rp', 'Repair happens at height', 'A technician working on a blade tip from a platform.',
    'repair', [['Rope access', 'no crane and no return to port'], ['Leading edge', 'leading-edge erosion is the usual trigger'], ['Weather', 'work is limited by weather windows']], 258);

  svgBuild.cablelay = () => {
    const W = 1180;
    return `<svg viewBox="0 0 ${W} 340" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-labelledby="cl-t cl-d" font-family="Inter, system-ui, sans-serif">
      <title id="cl-t">A second ship lays the cable</title>
      <desc id="cl-d">A cable ship with a carousel, a tensioner and a stern A frame paying cable into the sea.</desc>
      <image x="4" y="8" width="640" height="320" href="assets/img/cablelay.webp" preserveAspectRatio="xMidYMid meet"/>
      ${callouts([
        ['Carousel', 'the full cable length is stored on one drum'],
        ['Tensioner', 'controls tension during deployment'],
        ['A-frame', 'guides the cable over the stern'],
        ['Burial', 'a plough or jet trencher follows the lay']
      ], 672, 72, 62)}
      <text x="672" y="300" font-size="11.5" fill="#5b666d">Steel installation and cable installation are separate operations with separate vessels.</text>
    </svg>`;
  };

  const concept = (id, title, desc, img, rows) => `<svg viewBox="0 0 600 340" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-labelledby="${id}-t ${id}-d" font-family="Inter, system-ui, sans-serif">
      <title id="${id}-t">${title}</title>
      <desc id="${id}-d">${desc}</desc>
      <image x="4" y="8" width="330" height="310" href="assets/img/${img}.webp" preserveAspectRatio="xMidYMid meet"/>
      ${callouts(rows, 352, 84, 70)}
    </svg>`;

  svgBuild.solar = () => concept('so', 'Solar between the turbines', 'Floating panels moored between two turbine foundations.',
    'solar', [['Shares the cable', 'and the consent'], ['Low capacity', 'per hectare of sea area'], ['Pilot stage', 'no commercial deployment yet']]);

  svgBuild.island = () => concept('is', 'A hub built on sand', 'An artificial island gathering cables from many farms.',
    'island', [['One landing point', 'for a whole sea basin'], ['Cost', 'the binding constraint'], ['Maintenance base', 'operations base is integral']]);

  svgBuild.heli = () => concept('he', 'When the boat cannot get alongside', 'A helicopter winching a technician onto a platform deck.',
    'heli', [['Winching', 'no landing required'], ['Sea state', 'used when vessels cannot hold station'], ['Certification', 'limits are set by personnel certification']]);

  svgBuild.lidar = () => concept('li', 'The wind gets measured first', 'A floating buoy with a mast and solar panels, moored over the site.',
    'lidar', [['Wind profile', 'measured through the rotor plane'], ['No met mast', 'lower cost and relocatable'], ['Two years', 'two years of data precede the decision']]);

  svgBuild.floatsub = () => concept('fs', 'Floating farms need a floating substation', 'A semi-submersible platform carrying transformers and switchgear.',
    'floatsub', [['Transformer at sea', 'same function on a floating hull'], ['Dynamic cable', 'both import and export cables flex'], ['Only for floating', 'fixed-bottom: jacket-mounted']]);

  svgBuild.hydrogen = () => concept('hy', 'Offshore hydrogen production', 'A platform carrying electrolyser modules and an export pipeline.',
    'h2plat', [['Electrolyser stacks', 'split water using power from the farm'], ['Export', 'pipeline, or ammonia by ship'], ['Water', 'a supply line or desalination on board']]);

  svgBuild.datacentre = () => concept('dc', 'Offshore data centre', 'A platform carrying sealed server halls and seawater cooling.',
    'dcplat', [['Server halls', 'sealed modules, no windows'], ['Cooling', 'seawater heat exchangers'], ['Power', 'lands without the onshore grid']]);

  function markSwipable() {
    document.querySelectorAll('#v-new .card .plot, #v-system .card .plot').forEach(p => {
      const on = p.scrollWidth > p.clientWidth + 2;
      p.classList.toggle('sw', on);
      const card = p.closest('.card');
      if (!card) return;
      const hd = card.querySelector('.hd');
      const hint = card.querySelector('.swhint');
      if (on && hd && !hint) {
        const s = document.createElement('span');
        s.className = 'swhint';
        s.textContent = 'Swipe \u2192';
        hd.appendChild(s);
      } else if (!on && hint) {
        hint.remove();
      }
    });
  }
  window.addEventListener('resize', () => setTimeout(markSwipable, 200));

  function boot() {
    injectIcons();
    kpiStrip();

  /* --- slow water-field ground: drifting caustic contours ------------------ */
  (function seaGround() {
    const cv = document.getElementById('sea');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    let w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), raf = 0, t0 = performance.now();
    function size() {
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function frame(now) {
      const t = (now - t0) / 1000;
      ctx.clearRect(0, 0, w, h);
      const lines = 34, step = h / (lines - 1);
      for (let i = 0; i < lines; i++) {
        const y = i * step;
        const amp = 16 + 26 * Math.sin(i * 0.7 + t * 0.12);
        const a = 0.16 + 0.09 * Math.sin(i * 0.45 + t * 0.09);
        ctx.beginPath();
        for (let x = 0; x <= w; x += 12) {
          const yy = y
            + Math.sin(x * 0.0032 + t * 0.22 + i * 0.5) * amp
            + Math.sin(x * 0.0071 - t * 0.15 + i * 0.9) * (amp * 0.35);
          x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
        }
        ctx.strokeStyle = `rgba(96,116,118,${a})`;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
      raf = requestAnimationFrame(frame);
    }
    size();
    window.addEventListener('resize', size);
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) raf = requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
      else if (!raf) raf = requestAnimationFrame(frame);
    });
  })();

    buildTabs();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => {
      document.querySelectorAll('canvas').forEach(el => {
        const inst = (window.echarts && echarts.getInstanceByDom) ? echarts.getInstanceByDom(el.parentElement || el) : null;
        if (inst) inst.resize();
      });
      try { show(current); } catch (e) {}
    });
    buildViews();
    initDownload();
    const themeBtn = $('#theme');
    if (themeBtn) themeBtn.addEventListener('click', () => applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'));
    const hash = (location.hash || '').replace('#', '');
    if (TABS.some(t => t.id === hash)) current = hash;
    show(current);
    // second mount pass: fonts and layout settle late
    setTimeout(() => mountTab(current), 400);
    setTimeout(() => { mountTab(current); charts.forEach(c => c.resize()); markSwipable(); }, 1200);
    markSwipable();
    const foot = $('#footsrc');
    if (foot) foot.textContent = `Data to ${X.year_last} · ${fmt(X.potential_countries)} countries and areas in the potential dataset`;
  }

  /* ---------- simulator ---------- */
  const SIM_MARKETS = [
    { k: 'uk', n: 'UK', tariff: 271, shape: 2.33, scale: 11.239, capex: 7600000, opex: 210000 },
    { k: 'fra', n: 'France (Atlantic)', tariff: 240, shape: 1.88, scale: 9.62, capex: 4200000, opex: 82000 },
    { k: 'frm', n: 'France (Mediterranean)', tariff: 240, shape: 1.67, scale: 10.37, capex: 4200000, opex: 82000 },
    { k: 'esp', n: 'Spain', tariff: 220, shape: 2.00, scale: 9.50, capex: 4000000, opex: 128000 },
    { k: 'prt', n: 'Portugal', tariff: 198, shape: 1.80, scale: 9.00, capex: 4000000, opex: 138000 },
    { k: 'nld', n: 'Netherlands', tariff: 220, shape: 2.18, scale: 10.00 },
    { k: 'ita', n: 'Italy', tariff: 200, shape: 1.8714, scale: 8.749, capex: 5000000, opex: 141000 },
    { k: 'grc', n: 'Greece', tariff: 195, shape: 1.60, scale: 8.20 },
    { k: 'dnk', n: 'Denmark', tariff: 190, shape: 2.17, scale: 11.44, capex: 5500000, opex: 200000 },
    { k: 'nor', n: 'Norway', tariff: 190, shape: 1.92, scale: 10.74, capex: 5030000, opex: 138000 },
  ];
  const SIM = { mark: null, charts: {}, busy: false, marketLcoe: {} };

  function simField(id, label, unit, val, fixed) {
    return `<div class="sim-f"><label for="sim-${id}">${label}` +
      (fixed ? `<button type="button" class="sim-fix" data-fix="${id}" aria-pressed="false"><i></i>Fixed</button>` : '') +
      `</label><div class="sim-box"><input id="sim-${id}" type="text" inputmode="decimal" value="${val}"><span>${unit}</span></div></div>`;
  }

  function simHTML() {
    const chips = SIM_MARKETS.map(m => `<button type="button" class="sim-chip${m.k === 'uk' ? ' on' : ''}" data-mkt="${m.k}">${m.n}</button>`).join('');
    return `<div class="sim-wrap">
    <div class="sim-head">
      <h1>Levelised Cost Simulation</h1>
    </div>
    <div class="sim-layout">
      <aside class="sim-rail">
        <div class="sim-sec">Market</div>
        <div class="sim-markets">${chips}</div>
        <div class="sim-grp"><div class="sim-sec">Project</div>
          ${simField('size', 'Capacity', 'MW', '1,000')}
          ${simField('life', 'Project life', 'years', '20')}
        </div>
        <div class="sim-grp"><div class="sim-sec">Finance</div>
          ${simField('equity', 'Equity share', '%', '30.0', 1)}
          ${simField('infl', 'Inflation', '%', '4.33', 1)}
          ${simField('rate', 'Debt interest', '%', '8.10', 1)}
          ${simField('tax', 'Corporate tax', '%', '24.0')}
          ${simField('fit', 'Feed-in tariff', '$/MWh', '271')}
        </div>
        <div class="sim-grp"><div class="sim-sec">Cost</div>
          ${simField('capex', 'CAPEX', '$/MW', '7,600,000')}
          ${simField('opex', 'OPEX', '$/MW·yr', '210,000', 1)}
        </div>
        <div class="sim-grp"><div class="sim-sec">Resource</div>
          ${simField('cf', 'Capacity factor', '%', '45.0')}
          ${simField('k', 'Weibull shape', 'k', '2.33')}
          ${simField('c', 'Weibull scale', 'm/s', '11.24')}
        </div>
        <button class="sim-run" id="sim-run">Run simulation</button>
        <div class="sim-last"><span>Last simulation</span><b id="sim-stamp">Not yet run</b></div>
      </aside>
      <main class="sim-main">
        <section class="sim-hero">
          <div class="sim-k">Median levelised cost of electricity, 1,000 simulations</div>
          <div class="sim-big"><b id="sim-lcoe">—</b><u>/MWh</u></div>
          <div class="sim-range"><div class="sim-track"><i id="sim-span"></i><b id="sim-mark"></b></div>
            <div class="sim-ends"><span id="sim-lo">5th</span><span id="sim-hi">95th</span></div></div>
          <div class="sim-tiles">
            <div class="sim-tile"><div class="sim-k">Simplified levelised cost</div><b id="sim-slcoe">—</b><small id="sim-slcoe-r">&nbsp;</small></div>
            <div class="sim-tile"><div class="sim-k">WACC</div><b id="sim-wacc">—</b><small id="sim-wacc-r">&nbsp;</small></div>
            <div class="sim-tile"><div class="sim-k">Return on equity</div><b id="sim-roe">—</b><small id="sim-roe-r">&nbsp;</small></div>
          </div>
        </section>
        <section class="sim-card">
          <h3>Distribution of levelised electricity price, 1,000 simulations</h3>
          <p class="sim-unit">USD/MWh · under the assumptions entered in the panel</p>
          <div id="sim-hist" class="sim-plot"></div>
        </section>
        <section class="sim-card">
          <h3>Weighted average financing rate over the project life</h3>
          <p class="sim-unit">Real, % · median path and 5th to 95th percentile band</p>
          <div id="sim-fan" class="sim-plot"></div>
        </section>
        <section class="sim-card">
          <h3>Median levelised electricity price by market preset</h3>
          <p class="sim-unit">USD/MWh · 150 simulations per market</p>
          <div id="sim-mkt" class="sim-plot"></div>
        </section>
        <p class="sim-foot">Built on the MARINEWIND LCOE tool, University of York, Department of Economics and Related Studies.</p>
      </main>
    </div></div>`;
  }

  function simNum(id) {
    const el = document.getElementById('sim-' + id);
    if (!el) return NaN;
    return parseFloat(String(el.value).replace(/[^0-9.\-]/g, ''));
  }
  function simFixed(id) {
    const b = document.querySelector('.sim-fix[data-fix="' + id + '"]');
    return b ? b.getAttribute('aria-pressed') !== 'false' : false;
  }
  function simParams() {
    const life = simNum('life');
    if (!(life >= 1 && life <= 50)) return { err: 'Project life must be between 1 and 50 years.' };
    const tax = simNum('tax');
    if (!(tax >= 0 && tax < 50)) return { err: 'Corporate tax must be below 50 per cent.' };
    const eq = simNum('equity');
    if (!(eq > 0 && eq < 100)) return { err: 'Equity share must be between 0 and 100 per cent.' };
    return {
      Sizefarm: simNum('size'), lifetime: life, shareEquity: eq, inflationRate: simNum('infl'),
      interestDebt: simNum('rate'), corporateTax: tax, elecPrice: simNum('fit'),
      capex: simNum('capex'), opex: simNum('opex'), simplifiedCF: simNum('cf'),
      shapeK: simNum('k'), scaleC: simNum('c'),
      fixshareEquity: simFixed('equity'), fixinflationRate: simFixed('infl'),
      fixinterestDebt: simFixed('rate'), fixopex: simFixed('opex'), iters: 1000,
    };
  }

  function simMoney(v) { return '$' + v.toFixed(1); }

  function simPaint(r) {
    const L = r.lcoe;
    $('#sim-lcoe').textContent = simMoney(L.p50);
    $('#sim-lo').textContent = simMoney(L.p5) + ' · 5th';
    $('#sim-hi').textContent = '95th · ' + simMoney(L.p95);
    const span = Math.max(0.001, L.p95 - L.p5);
    $('#sim-span').style.left = '0%';
    $('#sim-span').style.right = '0%';
    $('#sim-mark').style.left = Math.min(100, Math.max(0, (L.p50 - L.p5) / span * 100)) + '%';
    $('#sim-slcoe').textContent = simMoney(r.slcoe.p50);
    $('#sim-slcoe-r').textContent = '5th to 95th: ' + simMoney(r.slcoe.p5) + ' to ' + simMoney(r.slcoe.p95);
    $('#sim-wacc').textContent = r.wacc.p50.toFixed(1) + '%';
    $('#sim-wacc-r').textContent = '5th to 95th: ' + r.wacc.p5.toFixed(1) + ' to ' + r.wacc.p95.toFixed(1);
    $('#sim-roe').textContent = r.roe.p50.toFixed(1) + '%';
    $('#sim-roe-r').textContent = '5th to 95th: ' + r.roe.p5.toFixed(1) + ' to ' + r.roe.p95.toFixed(1);
    $('#sim-stamp').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    simHist(r.values);
    simFan(r.years);
  }

  function simUnit(c, id, text) {
    const g = c.getModel() && c.getModel().getComponent('grid');
    const r = g && g.coordinateSystem && g.coordinateSystem.getRect();
    if (!r) return;
    c.setOption({ graphic: [{ id: id, type: 'text', left: Math.round(r.x), top: Math.max(2, Math.round(r.y) - 16),
      silent: true, style: { text: text, fill: '#5b666d', fontSize: 10.5, fontWeight: 600 } }] }, { silent: true, lazyUpdate: false });
  }

  function simBase() {
    return {
      animationDuration: 420, textStyle: { fontFamily: 'Figtree, "Helvetica Neue", Arial, sans-serif' },
      grid: { left: 4, right: 26, top: 34, bottom: 22, containLabel: true },
      tooltip: { confine: true, backgroundColor: '#fff', borderColor: '#e3e3dd', textStyle: { color: '#0f172a', fontSize: 12 } },
    };
  }

  function simHist(values) {
    const el = document.getElementById('sim-hist');
    if (!el) return;
    let c = SIM.charts.hist;
    if (!c) { c = echarts.init(el, null, { renderer: 'canvas' }); SIM.charts.hist = c; }
    const lo = Math.min.apply(null, values), hi = Math.max.apply(null, values);
    const n = 34, w = (hi - lo) / n, bins = new Array(n).fill(0);
    values.forEach(v => { bins[Math.min(n - 1, Math.floor((v - lo) / w))] += 1; });
    const med = values.slice().sort((a, b) => a - b)[Math.floor(values.length / 2)];
    const data = bins.map((v, i) => ({ value: v, itemStyle: { color: Math.abs(lo + (i + 0.5) * w - med) < w ? '#0073a7' : '#c3ccd4' } }));
    c.setOption(Object.assign(simBase(), {
      xAxis: { type: 'category', data: bins.map((v, i) => Math.round(lo + i * w)), axisLine: { lineStyle: { color: '#e3e3dd' } }, axisTick: { show: false }, axisLabel: { color: '#5b666d', fontSize: 11, interval: 5 } },
      yAxis: { type: 'value', splitLine: { lineStyle: { color: '#f0f1ef' } }, axisLabel: { color: '#5b666d', fontSize: 11 } },
      series: [{ type: 'bar', data: data, barCategoryGap: '12%', markLine: {
        symbol: 'none', silent: true, label: { formatter: 'median ' + med.toFixed(1), color: '#0f172a', fontSize: 11, position: 'insideEndTop' },
        lineStyle: { color: '#0f172a', width: 1.5 }, data: [{ xAxis: Math.round(med - lo) }] } }],
      tooltip: { trigger: 'axis', formatter: p => Math.round(p[0].axisValue) + ' USD/MWh: ' + p[0].value + ' simulations' },
    }), true);
    simUnit(c, 'simu', 'simulations');
    setTimeout(() => { c.resize(); simUnit(c, 'simu', 'simulations'); }, 60);
  }

  function simFan(years) {
    const el = document.getElementById('sim-fan');
    if (!el) return;
    let c = SIM.charts.fan;
    if (!c) { c = echarts.init(el, null, { renderer: 'canvas' }); SIM.charts.fan = c; }
    const x = years.map(y => y.year);
    c.setOption(Object.assign(simBase(), {
      legend: { bottom: 0, left: 0, icon: 'roundRect', itemWidth: 10, itemHeight: 10, textStyle: { color: '#5b666d', fontSize: 11 } },
      grid: { left: 4, right: 30, top: 34, bottom: 52, containLabel: true },
      xAxis: { type: 'category', data: x, boundaryGap: false, axisLine: { lineStyle: { color: '#e3e3dd' } }, axisTick: { show: false }, axisLabel: { color: '#5b666d', fontSize: 11, interval: Math.max(0, Math.round(x.length / 5) - 1) } },
      yAxis: { type: 'value', splitLine: { lineStyle: { color: '#f0f1ef' } }, axisLabel: { color: '#5b666d', fontSize: 11, formatter: v => v.toFixed(0) } },
      series: [
        { name: '5th to 95th percentile', type: 'line', data: years.map(y => y.p5), symbol: 'none', lineStyle: { width: 0 }, stack: 'band', silent: true, tooltip: { show: false } },
        { name: '5th to 95th percentile', type: 'line', data: years.map(y => y.p95 - y.p5), symbol: 'none', lineStyle: { width: 0 }, stack: 'band', areaStyle: { color: 'rgba(0,115,167,.16)' }, silent: true },
        { name: 'Median', type: 'line', data: years.map(y => y.p50), symbol: 'none', lineStyle: { width: 1.8, color: '#0073a7' }, itemStyle: { color: '#0073a7' } },
      ],
      tooltip: { trigger: 'axis', formatter: p => 'Year ' + p[0].axisValue + ': median ' + p[2].value.toFixed(1) + '%' },
    }), true);
    simUnit(c, 'simf', '%');
    setTimeout(() => { c.resize(); simUnit(c, 'simf', '%'); }, 60);
  }

  function simMarkets() {
    const el = document.getElementById('sim-mkt');
    if (!el) return;
    let c = SIM.charts.mkt;
    if (!c) { c = echarts.init(el, null, { renderer: 'canvas' }); SIM.charts.mkt = c; }
    const rows = Object.keys(SIM.marketLcoe).map(k => ({ k: k, v: SIM.marketLcoe[k] })).sort((a, b) => b.v - a.v);
    if (!rows.length) return;
    const name = k => (SIM_MARKETS.find(m => m.k === k) || {}).n || k;
    c.setOption(Object.assign(simBase(), {
      grid: { left: 4, right: 62, top: 34, bottom: 18, containLabel: true },
      xAxis: { type: 'value', splitLine: { show: false }, axisLabel: { show: false }, axisLine: { show: false } },
      yAxis: { type: 'category', inverse: true, data: rows.map(r => name(r.k)), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: '#334155', fontSize: 11.5 } },
      series: [{ type: 'bar', barWidth: 16, data: rows.map(r => ({ value: +r.v.toFixed(1), itemStyle: { color: r.k === SIM.mark ? '#0073a7' : '#c3ccd4' } })),
        label: { show: true, position: 'right', color: '#5b666d', fontSize: 11, formatter: p => p.value.toFixed(1) } }],
      tooltip: { trigger: 'item', formatter: p => p.name + ': ' + p.value + ' USD/MWh' },
    }), true);
    simUnit(c, 'simm', 'USD/MWh');
    setTimeout(() => { c.resize(); simUnit(c, 'simm', 'USD/MWh'); }, 60);
  }

  function simQueue() {
    clearTimeout(SIM.timer);
    SIM.timer = setTimeout(simRun, 240);
  }

  function simRun() {
    if (SIM.busy) { simQueue(); return; }
    const p = simParams();
    if (p.err) { $('#sim-stamp').textContent = p.err; return; }
    SIM.busy = true;
    const btn = $('#sim-run');
    btn.textContent = 'Running simulation…';
    setTimeout(() => {
      try {
        const r = Sim.simulate(p);
        simPaint(r);
        if (!Object.keys(SIM.marketLcoe).length) {
          const base = Object.assign({}, p);
          SIM_MARKETS.filter(m => m.capex && m.opex).forEach(m => {
            const q = Object.assign({}, base, { capex: m.capex, opex: m.opex, elecPrice: m.tariff, shapeK: m.shape, scaleC: m.scale, iters: 150 });
            SIM.marketLcoe[m.k] = Sim.simulate(q).lcoe.p50;
          });
          simMarkets();
        }
        btn.textContent = 'Run simulation';
      } catch (e) {
        $('#sim-stamp').textContent = 'Simulation failed: ' + e.message;
        btn.textContent = 'Run simulation';
      }
      SIM.busy = false;
    }, 40);
  }

  function initSim(sec) {
    if (sec.dataset.wired) return;
    sec.dataset.wired = '1';
    sec.querySelectorAll('.sim-chip').forEach(ch => ch.addEventListener('click', () => {
      sec.querySelectorAll('.sim-chip').forEach(x => x.classList.remove('on'));
      ch.classList.add('on');
      SIM.mark = ch.dataset.mkt;
      const m = SIM_MARKETS.find(x => x.k === SIM.mark);
      if (!m) return;
      const set = (id, v) => { const el = document.getElementById('sim-' + id); if (el && v !== undefined) el.value = v; };
      set('fit', m.tariff); set('k', m.shape); set('c', m.scale);
      if (m.capex) set('capex', m.capex.toLocaleString('en-US'));
      if (m.opex) set('opex', m.opex.toLocaleString('en-US'));
      if (SIM.charts.mkt) simMarkets();
      simQueue();
    }));
    sec.querySelectorAll('.sim-fix').forEach(b => b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') !== 'false';
      b.setAttribute('aria-pressed', String(!on));
      b.classList.toggle('on', !on);
      simQueue();
    }));
    $('#sim-run').addEventListener('click', simRun);
    SIM.mark = 'uk';
    simRun();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
