/* Long read figures. Data: window.__DATA__, drawn in the EPW chart language. */
(() => {
  'use strict';
  const D = window.__DATA__, S = D.series;
  const nf = new Intl.NumberFormat('en-GB');
  const fmt = (v, d = 0) => (v === null || v === undefined || Number.isNaN(v)) ? 'n/a'
    : (d === 0 ? nf.format(Math.round(v)) : nf.format(Number(v.toFixed(d))));
  const compact = v => Math.abs(v) >= 1000 ? nf.format(Math.round(v)) : fmt(v, Math.abs(v) < 10 ? 1 : 0);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const C = {
    ink: '#0f172a', ink2: '#334155', muted: '#5a6b7b', line: '#e2e8f0',
    blue: '#0073ab', teal: '#00a3ca', accent: '#f3913a', grid: '#e8eef5', surface: '#fff',
  };
  const FONT = 'Figtree, "Helvetica Neue", Arial, sans-serif';

  function base(grid = {}) {
    return {
      animationDuration: 520,
      textStyle: { fontFamily: FONT, color: C.ink2, fontSize: 12 },
      grid: Object.assign({ left: 4, right: 16, top: 26, bottom: 6, containLabel: true }, grid),
      tooltip: {
        trigger: 'axis', confine: true, backgroundColor: C.surface, borderColor: C.line, borderWidth: 1,
        textStyle: { color: C.ink2, fontSize: 12, fontFamily: FONT },
        padding: [8, 10], extraCssText: 'box-shadow:0 12px 30px -18px rgba(15,23,42,.45);border-radius:9px;',
        axisPointer: { type: 'line', lineStyle: { color: C.line } },
      },
    };
  }
  const cat = (data, extra = {}) => Object.assign({
    type: 'category', data,
    axisLine: { show: false }, axisTick: { show: false },
    axisLabel: { color: C.muted, fontSize: 11, fontFamily: FONT, hideOverlap: true, showMinLabel: true, showMaxLabel: true },
    splitLine: { show: false },
  }, extra);
  const val = (extra = {}) => Object.assign({
    type: 'value', axisLine: { show: false }, axisTick: { show: false },
    axisLabel: { color: C.muted, fontSize: 11, fontFamily: FONT, formatter: v => compact(v) },
    splitLine: { show: true, lineStyle: { color: C.grid } },
  }, extra);
  const legend = (extra = {}) => Object.assign({
    bottom: 0, left: 0, icon: 'roundRect', itemWidth: 10, itemHeight: 10, itemGap: 14,
    textStyle: { color: C.muted, fontSize: 11, fontFamily: FONT }, type: 'scroll',
  }, extra);

  const charts = [];
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const c = e.target.__chart, fn = e.target.__fn;
      if (!c || !fn || e.target.__played) return;
      e.target.__played = true;
      const opt = fn();
      opt.animation = true;
      opt.animationDuration = 700;
      opt.animationEasing = 'cubicOut';
      c.setOption(opt, true);
    });
  }, { threshold: 0.25 }) : null;

  function mount(id, fn) {
    const el = document.getElementById(id);
    if (!el) return null;
    const c = echarts.init(el, null, { renderer: 'canvas' });
    const quiet = fn();
    quiet.animation = false;
    c.setOption(quiet);
    charts.push(c);
    el.__chart = c; el.__fn = fn;
    if (io) io.observe(el);
    return c;
  }

  const fig1 = () => {
    const o = base({ bottom: 6 });
    o.tooltip.valueFormatter = v => v + ' GW';
    o.xAxis = cat(S.capacity.map(r => r[0]), { boundaryGap: false });
    o.yAxis = val({ name: 'GW', nameLocation: 'middle', nameRotate: 90, nameGap: 44, nameTextStyle: { color: C.muted, fontSize: 10.5 } });
    o.series = [{
      type: 'line', data: S.capacity.map(r => r[1]), smooth: 0.18,
      lineStyle: { width: 2.6, color: C.blue }, itemStyle: { color: C.blue },
      symbol: 'circle', symbolSize: 6, areaStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: 'rgba(0,115,171,.22)' }, { offset: 1, color: 'rgba(0,115,171,.01)' }]),
      },
      markPoint: {
        symbol: 'circle', symbolSize: 8,
        itemStyle: { color: C.blue, borderColor: '#fff', borderWidth: 2 },
        label: { show: true, position: 'top', color: C.ink, fontSize: 12.5, fontWeight: 700, formatter: v => fmt(v.value, 1) + ' GW' },
        data: [{ coord: [S.capacity.length - 1, S.capacity[S.capacity.length - 1][1]], value: S.capacity[S.capacity.length - 1][1] }],
      },
    }];
    return o;
  };

  const fig2 = () => {
    const o = base({ bottom: 6, right: 10 });
    o.tooltip.trigger = 'item';
    o.tooltip.formatter = p => `${p.name.replace('\n', ' ')}<br/><b>${p.value} GW</b> a year`;
    const narrow = window.innerWidth < 620;
    o.xAxis = cat(narrow ? ['2025', '2026 to 2030,\neach year'] : ['2025 added', '2026 to 2030,\nrequired each year'], {
      axisLabel: { color: C.muted, fontSize: narrow ? 11 : 12, interval: 0, fontFamily: FONT, lineHeight: 15 },
    });
    o.yAxis = val({ name: 'GW a year', nameLocation: 'middle', nameRotate: 90, nameGap: 44, nameTextStyle: { color: C.muted, fontSize: 10.5 } });
    o.series = [{
      type: 'bar', barWidth: '40%',
      data: [
        { value: S.deploy_gap[0][1], itemStyle: { color: 'rgba(0,115,171,.32)', borderRadius: [5, 5, 0, 0] } },
        { value: S.deploy_gap[1][1], itemStyle: { color: C.blue, borderRadius: [5, 5, 0, 0] } },
      ],
      label: { show: true, position: 'top', color: C.ink, fontSize: 16, fontWeight: 700, formatter: p => fmt(p.value, 1) },
    }];
    return o;
  };

  const fig4 = () => {
    const o = base({ bottom: 6 });
    o.tooltip.trigger = 'item';
    o.tooltip.formatter = p => `${p.name}<br/><b>${(p.value * 100).toFixed(1)} c/kWh</b>`;
    const rows = S.lcoe.map(r => [String(r[0]), r[1]]);
    o.xAxis = cat(rows.map(r => r[0]), { axisLabel: { color: C.muted, fontSize: 12, interval: 0, fontFamily: FONT } });
    o.yAxis = val({
      name: 'USD/kWh', nameTextStyle: { color: C.muted, fontSize: 10 }, nameGap: 16,
      axisLabel: { color: C.muted, fontSize: 11, fontFamily: FONT, formatter: v => (v * 100).toFixed(0) + 'c' },
    });
    o.series = [{
      type: 'bar', barWidth: '34%',
      data: rows.map((r, i) => ({
        value: r[1],
        itemStyle: { color: i === rows.length - 1 ? C.blue : 'rgba(0,115,171,.30)', borderRadius: [5, 5, 0, 0] },
      })),
      label: { show: true, position: 'top', color: C.ink, fontSize: 15, fontWeight: 700, formatter: p => (p.value * 100).toFixed(1) },
      markLine: {
        silent: true, symbol: 'none',
        lineStyle: { color: C.accent, type: 'dashed', width: 1.4 },
        label: { formatter: '62.5% lower', color: C.accent, fontSize: 11.5, fontWeight: 700, position: 'middle' },
        data: [{ yAxis: rows[rows.length - 1][1] }],
      },
    }];
    return o;
  };

  const fig5 = () => {
    const o = base();
    o.grid = { left: 4, right: window.innerWidth < 620 ? 40 : 42, top: 14, bottom: 6, containLabel: true };
    o.tooltip.trigger = 'item';
    o.tooltip.formatter = p => `${p.name}<br/><b>${p.value}%</b> real after-tax`;
    const rows = S.wacc_offshore.filter(r => typeof r[1] === 'number').sort((a, b) => a[1] - b[1]);
    const min = rows[0][1], max = rows[rows.length - 1][1];
    o.xAxis = val({ axisLabel: { color: C.muted, fontSize: 10.5, formatter: v => v + '%' } });
    o.yAxis = cat(rows.map(r => r[0]), { axisLabel: { color: C.muted, fontSize: window.innerWidth < 620 ? 9.5 : 10.5, width: window.innerWidth < 620 ? 96 : 128, overflow: 'truncate' } });
    o.series = [{
      type: 'bar', barWidth: '62%',
      data: rows.map(r => ({
        value: r[1],
        itemStyle: {
          color: r[1] === max ? C.accent : r[1] === min ? C.blue : 'rgba(0,115,171,.28)',
          borderRadius: [0, 4, 4, 0],
        },
      })),
      label: { show: true, position: 'right', color: C.ink2, fontSize: 10.5, formatter: '{c}%' },
    }];
    return o;
  };

  const fig6 = () => {
    const o = base({ left: 4, right: 46, top: 12 });
    o.tooltip.trigger = 'item';
    o.tooltip.formatter = p => `${p.name}<br/><b>${p.value}x</b> the 2025 level`;
    const rows = [['Solar PV', 1.3], ['Onshore wind', 2.7], ['Offshore wind', 11]];
    o.xAxis = val({ axisLabel: { color: C.muted, fontSize: 11, formatter: v => v + 'x' } });
    o.yAxis = cat(rows.map(r => r[0]), { axisLabel: { color: C.ink2, fontSize: 12.5, fontWeight: 600 } });
    o.series = [{
      type: 'bar', barWidth: '54%',
      data: rows.map(r => ({
        value: r[1],
        itemStyle: { color: r[0] === 'Offshore wind' ? C.blue : 'rgba(0,115,171,.26)', borderRadius: [0, 5, 5, 0] },
      })),
      label: { show: true, position: 'right', color: C.ink, fontSize: 14, fontWeight: 700, formatter: p => p.value + 'x' },
    }];
    return o;
  };

  const band = (rows, unit, avgName) => {
    const o = base({ bottom: 30 });
    o.legend = legend({ data: [avgName, '5th to 95th percentile'] });
    o.tooltip.valueFormatter = v => (v === null ? 'n/a' : fmt(v, 1));
    o.xAxis = cat(rows.map(r => r[0]), { boundaryGap: false });
    o.yAxis = val({ name: unit, nameTextStyle: { color: C.muted, fontSize: 10 }, nameGap: 16 });
    o.series = [
      { name: '5th to 95th percentile', type: 'line', data: rows.map(r => r[1]), stack: 'b', lineStyle: { opacity: 0 }, symbol: 'none', areaStyle: { color: 'transparent' }, silent: true, tooltip: { show: false } },
      { name: '5th to 95th percentile', type: 'line', data: rows.map(r => r[3] - r[1]), stack: 'b', lineStyle: { opacity: 0 }, symbol: 'none', areaStyle: { color: 'rgba(0,115,171,.13)' }, silent: true, tooltip: { show: false } },
      { name: avgName, type: 'line', data: rows.map(r => r[2]), lineStyle: { width: 2.6, color: C.blue }, itemStyle: { color: C.blue }, symbol: 'circle', symbolSize: 4, z: 4 },
    ];
    return o;
  };

  /* map */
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
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  async function fig3() {
    const host = document.getElementById('fig3');
    if (!host) return;
    await loadLand();
    const rows = S.resource_map.filter(r => typeof r[4] === 'number' && typeof r[5] === 'number');
    const W = 1000, H = 430, PAD = 10;
    const x = lon => PAD + ((lon + 180) / 360) * (W - PAD * 2);
    const y = lat => PAD + ((84 - clamp(lat, -58, 84)) / (84 + 58)) * (H - PAD * 2);
    const max = Math.max(...rows.map(r => (r[2] || 0) + (r[3] || 0)));
    const rOf = v => 2.5 + Math.sqrt(v / max) * 24;
    const parts = [`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Technical potential by country and area, top 50">`];
    if (LAND) parts.push(`<path d="${LAND}" fill="#dbe6ef" stroke="#c4d5e3" stroke-width=".5" fill-rule="evenodd"/>`);
    rows.sort((a, b) => ((a[2] || 0) + (a[3] || 0)) - ((b[2] || 0) + (b[3] || 0)));
    rows.forEach(r => {
      const [name, , fixed, floating, lat, lon] = r;
      const tot = (fixed || 0) + (floating || 0);
      const rad = rOf(tot);
      const share = tot ? (floating || 0) / tot : 0;
      const col = share > 0.6 ? C.teal : C.blue;
      parts.push(`<g class="bub" data-name="${esc(name)}" data-tot="${tot}" data-fixed="${fixed || 0}" data-float="${floating || 0}">
        <circle cx="${x(lon).toFixed(1)}" cy="${y(lat).toFixed(1)}" r="${rad.toFixed(1)}" fill="${col}" fill-opacity="${(0.32 + 0.44 * (tot / max)).toFixed(2)}" stroke="#fff" stroke-width="1"/>
      </g>`);
    });
    const placed = [];
    rows.slice(-10).reverse().forEach(r => {
      const [name, , fixed, floating, lat, lon] = r;
      const tot = (fixed || 0) + (floating || 0);
      const px = x(lon), py = y(lat) - rOf(tot) - 6;
      const nm = String(name).replace('Russian Federation', 'Russia').replace('United States', 'US');
      const w = nm.length * 6.2;
      if (placed.some(q => Math.abs(q.x - px) < (q.w + w) / 2 + 8 && Math.abs(q.y - py) < 14)) return;
      placed.push({ x: px, y: py, w });
      parts.push(`<text x="${px.toFixed(1)}" y="${py.toFixed(1)}" text-anchor="middle" font-family="${FONT}" font-size="10.5" font-weight="700" fill="${C.ink}" opacity=".85" pointer-events="none">${esc(nm)}</text>`);
    });
    const kx = 38, ky = H - 74;
    [[500, '500 GW'], [5000, '5,000 GW'], [40000, '40,000 GW']].forEach((k, i) => {
      const cx = kx + 12 + i * 86;
      parts.push(`<circle cx="${cx}" cy="${ky}" r="${rOf(k[0]).toFixed(1)}" fill="${C.blue}" fill-opacity=".45" stroke="${C.blue}" stroke-width=".8"/>`);
      parts.push(`<text x="${cx}" y="${ky + 40}" text-anchor="middle" font-family="${FONT}" font-size="9" fill="${C.muted}">${k[1]}</text>`);
    });
    parts.push(`<text x="${kx}" y="${ky - 34}" font-family="${FONT}" font-size="9" letter-spacing="1.2" fill="${C.muted}">TECHNICAL POTENTIAL</text>`);
    parts.push('</svg>');
    host.innerHTML = parts.join('') + '<div class="tip" id="maptip"></div>';
    const tip = document.getElementById('maptip');
    host.querySelectorAll('g.bub').forEach(g => {
      g.addEventListener('mousemove', ev => {
        const b = host.getBoundingClientRect();
        tip.style.left = (ev.clientX - b.left) + 'px';
        tip.style.top = (ev.clientY - b.top) + 'px';
        tip.style.opacity = '1';
        tip.innerHTML = `<b>${esc(g.dataset.name)}</b><span>${fmt(+g.dataset.tot)} GW total</span><span>${fmt(+g.dataset.fixed)} fixed, ${fmt(+g.dataset.float)} floating</span>`;
      });
      g.addEventListener('mouseleave', () => { tip.style.opacity = '0'; });
    });
  }

  function boot() {
    mount('fig1', fig1);
    mount('fig2', fig2);
    mount('fig4', fig4);
    mount('fig5', fig5);
    mount('fig6', fig6);
    mount('fig7', () => band(S.cf_trend, '%', 'Weighted average'));
    mount('fig8', () => band(S.turbine, 'MW', 'Average'));
    fig3();
    let rt;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => charts.forEach(c => c.resize()), 150); });
    setTimeout(() => charts.forEach(c => c.resize()), 350);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
