/* MARINEWIND LCOE model, ported from simulation_core.html (University of York, DERS).
   Formulas kept identical so a run here matches a run there. */
(function (root) {
  'use strict';

  const turbine = { P_rated: 15e6, rotorD: 242, u_ci: 3, u_co: 25, rho: 1.025 };
  turbine.area = Math.PI * Math.pow(turbine.rotorD / 2, 2);

  function randomNormal(mu, s) {
    let u = 0, v = 0;
    while (!u) u = Math.random();
    while (!v) v = Math.random();
    return mu + s * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  function sampleTruncatedNormal(m, s, lo, hi) {
    let x; do { x = randomNormal(m, s); } while (x < lo || x > hi); return x;
  }
  function randomGamma(k, theta) {
    theta = theta === undefined ? 1 : theta;
    if (k < 1) { const u = Math.random(); return randomGamma(k + 1, theta) * Math.pow(u, 1 / k); }
    const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
    for (;;) {
      const x = randomNormal(0, 1), v = Math.pow(1 + c * x, 3);
      if (v <= 0) continue;
      const u = Math.random();
      if (u < 1 - 0.0331 * Math.pow(x, 4)) return d * v * theta;
      if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v * theta;
    }
  }
  function randomBeta(a, b) { const x = randomGamma(a), y = randomGamma(b); return x / (x + y); }

  function Cp_iea15(v) {
    if (v <= 6.73296539761899) return -2.45723820112587 + 1.44790482934208 * v - 0.245546982838946 * v * v + 1.39924404818319e-2 * Math.pow(v, 3);
    if (v <= 10.8677069406794) return 0.443327015762698 - 2.25644037547055e-3 * v;
    return 2.51184078431896 - 0.330525781454012 * v + 1.50806425472667e-2 * v * v - 2.33322210976901e-4 * Math.pow(v, 3);
  }
  function genEfficiency(year, eta0, deg) {
    eta0 = eta0 === undefined ? 0.958 : eta0; deg = deg === undefined ? 0.0064 : deg;
    return Math.max(0, eta0 - deg * (year - 1));
  }
  function weibullPDF(u, k, c) { return u < 0 ? 0 : (k / c) * Math.pow(u / c, k - 1) * Math.exp(-Math.pow(u / c, k)); }
  function powerCurve(v, year) {
    const t = turbine;
    if (v < t.u_ci || v >= t.u_co) return 0;
    const cp = Math.max(0, Math.min(Cp_iea15(v), 0.593));
    const pAer = 0.5 * t.rho * t.area * cp * Math.pow(v, 3);
    return Math.min(pAer * genEfficiency(year), t.P_rated);
  }
  function computeCF(k, c, year) {
    let integral = 0;
    for (let v = 0; v <= 29.9; v += 0.1) integral += powerCurve(v, year) * weibullPDF(v, k, c);
    return (integral * 0.1) / turbine.P_rated;
  }
  function annualFarmEnergy(farmCapacityMW, k, c, year) {
    const cf = computeCF(k, c, year);
    const nTurb = farmCapacityMW / (turbine.P_rated / 1e6);
    return nTurb * turbine.P_rated / 1e6 * cf * 8760 * 0.9;
  }
  function pct(sorted, q) {
    if (!sorted.length) return 0;
    const i = Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))));
    return sorted[i];
  }
  function stats(arr) {
    const s = arr.slice().sort((a, b) => a - b);
    const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
    return { mean: mean, p5: pct(s, 0.05), p50: pct(s, 0.5), p95: pct(s, 0.95), min: s[0], max: s[s.length - 1] };
  }

  function simulate(p) {
    const iters = Math.max(50, Math.min(2000, p.iters || 1000));
    const Sizefarm = Number(p.Sizefarm) || 1000;
    const lifetime = Math.max(1, Math.min(50, Number(p.lifetime) || 20));
    const fixedInfl = (Number(p.inflationRate) || 4.33) / 100;
    const fixedInt = (Number(p.interestDebt) || 8.10) / 100;
    const fixedEq = (Number(p.shareEquity) || 30) / 100;
    const fixedTax = (Number(p.corporateTax) || 24) / 100;
    const fixedCapex = Number(p.capex) || 2761200;
    const fixedOpex = Number(p.opex) || 141000;
    const fixedFeed = Number(p.elecPrice) || 185;
    const fixedSimplifiedCF = (Number(p.simplifiedCF) || 30) / 100;
    const shapeMean = Number(p.shapeK) || 1.8714;
    const scaleMean = Number(p.scaleC) || 8.7498;
    const shapeStd = 0.0759, scaleStd = 0.3418;

    const lcoes = [], nrels = [], waccs = [], roes = [];
    const yearWacc = [];
    for (let y = 0; y < lifetime; y++) yearWacc.push([]);

    for (let path = 0; path < iters; path++) {
      let bInfl = fixedInfl, bInt = fixedInt, bEq = fixedEq, bOpx = fixedOpex;
      let pvCost = 0, pvEnergy = 0, bCF = fixedSimplifiedCF, bwacc = 0;
      const totalCAPEX = fixedCapex * Sizefarm;

      for (let year = 1; year <= lifetime; year++) {
        let simInfl, simInt, simEqF, simOpxR, k, c, simCF, roe, wacc, netMWh, opex;
        do {
          simInfl = p.fixinflationRate ? fixedInfl : sampleTruncatedNormal(bInfl, 0.05 * bInfl, -0.2, 0.07);
          simInt = p.fixinterestDebt ? fixedInt : sampleTruncatedNormal(bInt, 0.05 * bInt, 0.04, 0.2);
          const rawEqF = p.fixshareEquity ? fixedEq : randomBeta(Math.max(1, bEq * 50), Math.max(1, (1 - bEq) * 50));
          simEqF = Math.min(0.99, Math.max(0.01, rawEqF));
          simOpxR = p.fixopex ? fixedOpex : sampleTruncatedNormal(bOpx, 29900, 114000, 174000);
          k = Math.max(shapeMean - 2 * shapeStd, Math.min(randomNormal(shapeMean, shapeStd), shapeMean + 2 * shapeStd));
          c = Math.max(scaleMean - 2 * scaleStd, Math.min(randomNormal(scaleMean, scaleStd), scaleMean + 2 * scaleStd));
          simCF = computeCF(k, c, year);
          netMWh = annualFarmEnergy(Sizefarm, k, c, year);
          const revenue = fixedFeed * (1 / Math.pow(1.01, year)) * netMWh;
          opex = simOpxR * Sizefarm;
          const debtCost = (1 - simEqF) * totalCAPEX * simInt;
          roe = ((revenue - (opex + debtCost)) / (totalCAPEX * simEqF)) * (1 - fixedTax);
          const DF = 1 - simEqF;
          const r = ((1 + simInt) / (1 + simInfl)) - 1;
          wacc = (((DF * ((1 + r) * (1 + simInfl) - 1) * (1 - fixedTax)) + ((1 - DF) * ((1 + roe) * (1 + simInfl) - 1))) / (1 + simInfl));
        } while (roe < -0.15 || roe > 0.5);

        const df = 1 / Math.pow(1 + wacc, year);
        pvCost += totalCAPEX / lifetime + opex * df;
        pvEnergy += Sizefarm * simCF * 8760 * df;
        yearWacc[year - 1].push(wacc * 100);
        waccs.push(wacc * 100);
        roes.push(roe * 100);
        bInfl = simInfl; bInt = simInt; bEq = simEqF; bOpx = simOpxR; bCF = simCF; bwacc = wacc;
      }

      lcoes.push(pvCost / pvEnergy);
      const CF = (bCF + fixedSimplifiedCF) / 2;
      const CRF = bwacc * Math.pow(1 + bwacc, lifetime) / (Math.pow(1 + bwacc, lifetime) - 1);
      const PFF = (1 - fixedTax * 0.025) / (1 - fixedTax);
      const FCR = CRF * PFF;
      nrels.push((fixedCapex * FCR + fixedOpex * FCR) / (CF * 8760));
    }

    return {
      iters: iters,
      lcoe: stats(lcoes),
      slcoe: stats(nrels),
      wacc: stats(waccs),
      roe: stats(roes),
      years: yearWacc.map((arr, i) => {
        const s = stats(arr);
        return { year: i + 1, p5: s.p5, p50: s.p50, p95: s.p95 };
      }),
      values: lcoes,
    };
  }

  root.Sim = { simulate: simulate, computeCF: computeCF, stats: stats };
})(typeof window !== 'undefined' ? window : globalThis);
