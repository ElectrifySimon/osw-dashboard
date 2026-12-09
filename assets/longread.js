/* Long read charts. Data layer: window.__DATA__. */
(() => {
  'use strict';
  const D = window.__DATA__, S = D.series, X = D.derived;
  const $ = s => document.querySelector(s);
  const cssv = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const nf = new Intl.NumberFormat('en-GB');
  const fmt = (v, d = 0) => (v === null || v === undefined || Number.isNaN(v)) ? 'n/a'
    : (d === 0 ? nf.format(Math.round(v)) : nf.format(Number(v.toFixed(d))));
  const compact = v => Math.abs(v) >= 10000 ? nf.format(Math.round(v)) : (Math.abs(v) >= 1000 ? nf.format(Math.round(v)) : fmt(v, Math.abs(v) < 10 ? 1 : 0));
  const hexa = (hex, a) => {
    const h = hex.replace('#', '');
    const s = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
    const n = parseInt(s, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };

  const THEME_KEY = 'osw-theme';
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    localStorage.setItem(THEME_KEY, t);
    $('#themeLabel').textContent = t === 'dark' ? 'Light' : 'Dark';
    window.dispatchEvent(new Event('osw-theme'));
  }
  applyTheme(localStorage.getItem(THEME_KEY) || 'light');

  const t = () => ({
    ink: cssv('--ink'), muted: cssv('--muted'), line: cssv('--line'),
    accent: cssv('--accent'), surface: cssv('--surface'),
  });

  function base(T, grid = {}) {
    return {
      animationDuration: 500,
      textStyle: { fontFamily: 'Inter', color: T.ink, fontSize: 12 },
      grid: Object.assign({ left: 4, right: 16, top: 26, bottom: 6, containLabel: true }, grid),
      tooltip: {
        trigger: 'axis', confine: true,
        backgroundColor: T.surface, borderColor: T.line, borderWidth: 1,
        textStyle: { color: T.ink, fontSize: 12, fontFamily: 'Inter' },
        padding: [8, 10], extraCssText: 'box-shadow:0 8px 24px -12px rgba(0,0,0,.3);border-radius:8px;',
        axisPointer: { type: 'line', lineStyle: { color: T.line } },
      },
    };
  }
  const catAxis = (T, data, extra = {}) => Object.assign({
    type: 'category', data,
    axisLine: { show: false }, axisTick: { show: false },
    axisLabel: { color: T.muted, fontSize: 11, fontFamily: 'Inter', hideOverlap: true },
    splitLine: { show: false },
  }, extra);
  const valAxis = (T, extra = {}) => Object.assign({
    type: 'value',
    axisLine: { show: false }, axisTick: { show: false },
    axisLabel: { color: T.muted, fontSize: 11, fontFamily: 'Inter', formatter: v => compact(v) },
    splitLine: { show: true, lineStyle: { color: T.line } },
  }, extra);

  const charts = new Map();
  function mount(id, fn) {
    const el = document.getElementById(id);
    if (!el) return;
    const c = echarts.init(el, null, { renderer: 'canvas' });
    c.setOption(fn());
    charts.set(id, { c, fn });
  }
  function resizeAll() { charts.forEach(v => v.c.resize()); }
  function repaint() {
    charts.forEach(v => v.c.setOption(v.fn(), true));
    const m = document.getElementById('c-map');
    if (m && m.querySelector('svg')) drawMap();
  }
  window.addEventListener('osw-theme', repaint);
  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resizeAll, 150); });

  /* ---- capacity ---- */
  const capacity = () => {
    const T = t();
    return Object.assign(base(T, { bottom: 4 }), {
      tooltip: Object.assign(base(T).tooltip, { valueFormatter: v => v + ' GW' }),
      xAxis: catAxis(T, S.capacity.map(r => r[0]), { boundaryGap: false }),
      yAxis: valAxis(T, { name: 'GW', nameTextStyle: { color: T.muted, fontSize: 10 }, nameGap: 16 }),
      series: [{
        type: 'line', data: S.capacity.map(r => r[1]),
        lineStyle: { width: 2.4, color: T.accent }, itemStyle: { color: T.accent },
        symbol: 'circle', symbolSize: 5,
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: hexa(T.accent, 0.18) }, { offset: 1, color: hexa(T.accent, 0.01) }]),
        },
        markPoint: {
          symbol: 'circle', symbolSize: 7,
          itemStyle: { color: T.accent, borderColor: T.surface, borderWidth: 2 },
          label: { show: true, position: 'top', color: T.ink, fontSize: 12.5, fontWeight: 600, formatter: v => fmt(v.value, 1) + ' GW' },
          data: [{ coord: [S.capacity.length - 1, S.capacity[S.capacity.length - 1][1]], value: S.capacity[S.capacity.length - 1][1] }],
        },
      }],
    });
  };

  /* ---- build gap ---- */
  const gap = () => {
    const T = t();
    const rows = S.deploy_gap;
    return Object.assign(base(T, { bottom: 4 }), {
      tooltip: Object.assign(base(T).tooltip, { trigger: 'item', formatter: p => `${p.name}<br/><b>${p.value} GW</b> a year` }),
      xAxis: catAxis(T, ['2025 added', '2026 to 2030 required each year'], {
        axisLabel: { color: T.muted, fontSize: 11.5, interval: 0 },
      }),
      yAxis: valAxis(T, { name: 'GW a year', nameTextStyle: { color: T.muted, fontSize: 10 }, nameGap: 16 }),
      series: [{
        type: 'bar', barWidth: '38%',
        data: rows.map((r, i) => ({ value: r[1], itemStyle: { color: i === 0 ? hexa(T.accent, 0.35) : T.accent, borderRadius: [4, 4, 0, 0] } })),
        label: { show: true, position: 'top', color: T.ink, fontSize: 15, fontWeight: 600, formatter: p => fmt(p.value, 1) },
      }],
    });
  };

  /* ---- cost ---- */
  const lcoe = () => {
    const T = t();
    const cats = S.lcoe.map(r => r[0]);
    const defs = [['Global', 1, T.accent, 2.6], ['Asia', 2, '#00A3CA', 1.5], ['Europe', 3, '#86BC25', 1.5], ['North America', 4, '#F4B700', 1.5]];
    return Object.assign(base(T, { bottom: 30 }), {
      legend: { bottom: 0, left: 0, icon: 'circle', itemWidth: 7, itemHeight: 7, itemGap: 12, textStyle: { color: T.muted, fontSize: 11 } },
      tooltip: Object.assign(base(T).tooltip, { valueFormatter: v => v === null ? 'n/a' : (v * 100).toFixed(1) + ' c/kWh' }),
      xAxis: catAxis(T, cats, { boundaryGap: false }),
      yAxis: valAxis(T, { name: 'USD/kWh', nameTextStyle: { color: T.muted, fontSize: 10 }, nameGap: 16, axisLabel: { color: T.muted, fontSize: 11, formatter: v => (v * 100).toFixed(0) + 'c' } }),
      series: defs.filter(d => S.lcoe.some(r => typeof r[d[1]] === 'number')).map(d => ({
        name: d[0], type: 'line',
        data: S.lcoe.map(r => typeof r[d[1]] === 'number' ? r[d[1]] : null),
        lineStyle: { width: d[3], color: d[2] }, itemStyle: { color: d[2] },
        symbol: d[0] === 'Global' ? 'circle' : 'none', symbolSize: 4, connectNulls: true,
      })),
    });
  };

  /* ---- wacc ---- */
  const wacc = () => {
    const T = t();
    const rows = [...S.wacc_offshore].filter(r => typeof r[1] === 'number').sort((a, b) => a[1] - b[1]);
    const min = rows[0][1], max = rows[rows.length - 1][1];
    return Object.assign(base(T, { left: 4, right: 34, bottom: 4 }), {
      grid: { left: 4, right: 36, top: 16, bottom: 6, containLabel: true },
      tooltip: Object.assign(base(T).tooltip, { trigger: 'item', formatter: p => `${p.name}<br/><b>${p.value}%</b>` }),
      xAxis: valAxis(T, { axisLabel: { color: T.muted, fontSize: 10.5, formatter: v => v + '%' } }),
      yAxis: catAxis(T, rows.map(r => r[0]), { axisLabel: { color: T.muted, fontSize: 10, width: 108, overflow: 'truncate' } }),
      series: [{
        type: 'bar', barWidth: '60%',
        data: rows.map(r => ({ value: r[1], itemStyle: { color: hexa(T.accent, 0.22 + 0.68 * ((r[1] - min) / (max - min || 1))), borderRadius: [0, 3, 3, 0] } })),
        label: { show: true, position: 'right', color: T.muted, fontSize: 10, formatter: '{c}%' },
      }],
    });
  };

  /* ---- capacity factor band ---- */
  const cf = () => {
    const T = t();
    const rows = S.cf_trend;
    return Object.assign(base(T, { bottom: 28 }), {
      legend: { bottom: 0, left: 0, icon: 'circle', itemWidth: 7, itemHeight: 7, itemGap: 12, textStyle: { color: T.muted, fontSize: 11 } },
      tooltip: Object.assign(base(T).tooltip, { valueFormatter: v => (v === null ? 'n/a' : fmt(v, 1) + '%') }),
      xAxis: catAxis(T, rows.map(r => r[0]), { boundaryGap: false }),
      yAxis: valAxis(T, { name: '%', nameTextStyle: { color: T.muted, fontSize: 10 }, nameGap: 16 }),
      series: [
        { name: '5th to 95th percentile', type: 'line', data: rows.map(r => r[1]), stack: 'b', lineStyle: { opacity: 0 }, symbol: 'none', areaStyle: { color: 'transparent' }, silent: true, tooltip: { show: false } },
        { name: '5th to 95th percentile', type: 'line', data: rows.map(r => r[3] - r[1]), stack: 'b', lineStyle: { opacity: 0 }, symbol: 'none', areaStyle: { color: hexa(T.accent, 0.13) }, silent: true, tooltip: { show: false } },
        { name: 'Weighted average', type: 'line', data: rows.map(r => r[2]), lineStyle: { width: 2.4, color: T.accent }, itemStyle: { color: T.accent }, symbol: 'circle', symbolSize: 4, z: 4 },
      ],
    });
  };

  /* ---- turbine ---- */
  const turbine = () => {
    const T = t();
    const rows = S.turbine;
    return Object.assign(base(T, { bottom: 28 }), {
      legend: { bottom: 0, left: 0, icon: 'circle', itemWidth: 7, itemHeight: 7, itemGap: 12, textStyle: { color: T.muted, fontSize: 11 } },
      tooltip: Object.assign(base(T).tooltip, { valueFormatter: v => (v === null ? 'n/a' : fmt(v, 1) + ' MW') }),
      xAxis: catAxis(T, rows.map(r => r[0]), { boundaryGap: false }),
      yAxis: valAxis(T, { name: 'MW', nameTextStyle: { color: T.muted, fontSize: 10 }, nameGap: 16 }),
      series: [
        { name: '5th to 95th percentile', type: 'line', data: rows.map(r => r[2]), stack: 'b', lineStyle: { opacity: 0 }, symbol: 'none', areaStyle: { color: 'transparent' }, silent: true, tooltip: { show: false } },
        { name: '5th to 95th percentile', type: 'line', data: rows.map(r => r[3] - r[2]), stack: 'b', lineStyle: { opacity: 0 }, symbol: 'none', areaStyle: { color: hexa(T.accent, 0.13) }, silent: true, tooltip: { show: false } },
        { name: 'Average', type: 'line', data: rows.map(r => r[1]), lineStyle: { width: 2.4, color: T.accent }, itemStyle: { color: T.accent }, symbol: 'circle', symbolSize: 4, z: 4 },
      ],
    });
  };

  /* ---- map ---- */
  function mix(c1, c2, t) {
    const p = h => { const x = h.replace('#', ''); const n = parseInt(x, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    const a = p(c1), b = p(c2);
    return `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;
  }

  let LAND = null;
  async function loadLand() {
    if (LAND !== null) return LAND;
    try {
      const r = await fetch('data/land.svg');
      const txt = await r.text();
      LAND = (txt.match(/ d="([^"]+)"/) || [])[1] || '';
    } catch (e) { LAND = ''; }
    return LAND;
  }

  async function drawMap() {
    const host = document.getElementById('c-map');
    if (!host) return;
    const T = t();
    await loadLand();
    const rows = S.resource_map.filter(r => typeof r[4] === 'number' && typeof r[5] === 'number');
    const W = 1000, H = 430, PAD = 10;
    const x = lon => PAD + ((lon + 180) / 360) * (W - PAD * 2);
    const y = lat => PAD + ((84 - clamp(lat, -58, 84)) / (84 + 58)) * (H - PAD * 2);
    const max = Math.max(...rows.map(r => (r[2] || 0) + (r[3] || 0)));
    const rOf = v => 2.5 + Math.sqrt(v / max) * 24;
    const FIX = T.accent, FLT = '#00A3CA';

    const parts = [`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Technical potential by country and area, top 50">`];
    if (LAND) parts.push(`<path d="${LAND}" fill="${hexa(T.ink, 0.075)}" stroke="none" fill-rule="evenodd"/>`);

    rows.sort((a, b) => ((a[2] || 0) + (a[3] || 0)) - ((b[2] || 0) + (b[3] || 0)));
    rows.forEach(r => {
      const [name, , fixed, floating, lat, lon] = r;
      const tot = (fixed || 0) + (floating || 0);
      const rad = rOf(tot);
      const share = tot ? (floating || 0) / tot : 0;
      const col = FIX;
      parts.push(`<g class="bub" data-name="${esc(name)}" data-tot="${tot}" data-fixed="${fixed || 0}" data-float="${floating || 0}">
        <circle cx="${x(lon).toFixed(1)}" cy="${y(lat).toFixed(1)}" r="${rad.toFixed(1)}" fill="${col}" fill-opacity="${0.3 + 0.45 * (tot / max)}" stroke="${col}" stroke-width="${rad > 7 ? 1.1 : 0.5}" stroke-opacity=".55"/>
      </g>`);
    });

    // label the largest, skipping any that would land on an earlier label
    const placed = [];
    rows.slice(-10).reverse().forEach(r => {
      const [name, , fixed, floating, lat, lon] = r;
      const tot = (fixed || 0) + (floating || 0);
      const px = x(lon), py = y(lat) - rOf(tot) - 6;
      const nm = String(name).replace('Russian Federation', 'Russia').replace('United States', 'US');
      const w = nm.length * 6.2;
      if (placed.some(q => Math.abs(q.x - px) < (q.w + w) / 2 + 8 && Math.abs(q.y - py) < 14)) return;
      placed.push({ x: px, y: py, w });
      parts.push(`<text x="${px.toFixed(1)}" y="${py.toFixed(1)}" text-anchor="middle" font-family="Inter" font-size="10.5" font-weight="600" fill="${T.ink}" opacity=".88" pointer-events="none">${esc(nm)}</text>`);
    });

    // size key, bottom left
    const kx = 38, ky = H - 74;
    [[500, '500 GW'], [5000, '5,000 GW'], [40000, '40,000 GW']].forEach((k, i) => {
      const cx = kx + 12 + i * 82;
      parts.push(`<circle cx="${cx}" cy="${ky}" r="${rOf(k[0]).toFixed(1)}" fill="${T.accent}" fill-opacity=".45" stroke="${T.accent}" stroke-width=".8"/>`);
      parts.push(`<text x="${cx}" y="${ky + 38}" text-anchor="middle" font-family="Inter" font-size="9" fill="${T.muted}">${k[1]}</text>`);
    });
    parts.push(`<text x="${kx}" y="${ky - 32}" font-family="Inter" font-size="9" letter-spacing="1.2" fill="${T.muted}">GW POTENTIAL</text>`);
    parts.push('</svg>');

    const legend = `<div class="mapkey">
      <span class="dotnote">Bubble area and shade: total technical potential in GW</span>
    </div>`;
    host.innerHTML = parts.join('') + legend + '<div class="tip" id="maptip"></div>';
    const tip = document.getElementById('maptip');
    host.querySelectorAll('g.bub').forEach(g => {
      g.addEventListener('mousemove', ev => {
        const b = host.getBoundingClientRect();
        tip.style.left = (ev.clientX - b.left) + 'px';
        tip.style.top = (ev.clientY - b.top) + 'px';
        tip.style.opacity = '1';
        tip.innerHTML = `<b>${esc(g.dataset.name)}</b><span>${fmt(+g.dataset.tot)} GW total</span><span>${fmt(+g.dataset.fixed)} fixed · ${fmt(+g.dataset.float)} floating</span>`;
      });
      g.addEventListener('mouseleave', () => { tip.style.opacity = '0'; });
    });
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  /* ---- progress + read time ---- */
  function progress() {
    const bar = document.getElementById('progress');
    const top = document.querySelector('.topbar');
    const onScroll = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = (h > 0 ? (window.scrollY / h) * 100 : 0) + '%';
      top.classList.toggle('stuck', window.scrollY > 12);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }
  function readtime() {
    const words = document.querySelector('main').innerText.trim().split(/\s+/).length;
    document.getElementById('readtime').textContent = Math.max(1, Math.round(words / 220)) + ' min read';
  }

  function boot() {
    mount('c-capacity', capacity);
    mount('c-gap', gap);
    mount('c-lcoe', lcoe);
    mount('c-wacc', wacc);
    mount('c-cf', cf);
    mount('c-turbine', turbine);
    drawMap();
    progress();
    readtime();
    document.getElementById('theme').addEventListener('click', () => {
      applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });
    setTimeout(resizeAll, 300);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
