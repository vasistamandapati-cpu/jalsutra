/**
 * JalSutra — UI Controller, Interactive SVG Charts, Weather Integration & Exports
 */
(function () {
  'use strict';

  const REF = window.AGRI_REF_DATA;
  const ENGINE = window.AGRI_ENGINE;
  const STORAGE_KEY = 'jalsutra_planner_state_v1';

  const todayIso = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  function getDefaultState() {
    return {
      cropId: 'tomato',
      farmSize: 2.0,
      areaUnit: 'ha',
      methodId: 'drip',
      soilId: 'sandy_loam',
      organicMatterId: 'medium',
      soilDepthMode: 'standard',
      initialDepletionPct: 25,
      stageInputMode: 'stage',
      stageId: 'mid',
      das: 71,
      climateZoneId: 'moderate_subhumid',
      etoMmDay: 4.5,
      horizonDays: 14,
      startDate: todayIso(),
      rainMode: 'sample',
      rainScenarioId: 'scattered_showers',
      totalRainMm: 25,
      customDailyRain: [...REF.SAMPLE_RAINFALL_SCENARIOS.scattered_showers.dailyMm],
      weatherRegionId: 'pune',
      weatherLat: 18.52,
      weatherLon: 73.86,
      weatherDailyRain: null,
      conventionalIntervalDays: REF.CROPS.tomato.defaultConventionalIntervalDays,
      conventionalDepthMm: REF.CROPS.tomato.defaultConventionalDepthMm,
      pumpFlowLpm: 300,
      pumpPowerKw: 3.7,
      energyCostPerKwh: 6.5,
      currency: '₹'
    };
  }

  let state = loadSavedState();
  let lastPlan = null;

  function loadSavedState() {
    const def = getDefaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw);
      return Object.assign(def, parsed);
    } catch (_) {
      return def;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Ignore storage quota errors in restricted environments
    }
  }

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function populateSelect(el, items, getVal, getLabel) {
    el.innerHTML = '';
    items.forEach((item) => {
      const opt = document.createElement('option');
      opt.value = getVal(item);
      opt.textContent = getLabel(item);
      el.appendChild(opt);
    });
  }

  function initStaticOptions() {
    populateSelect($('#cropId'), Object.values(REF.CROPS), (c) => c.id, (c) => `${c.name} (${c.category})`);
    populateSelect($('#areaUnit'), Object.values(REF.AREA_UNITS), (u) => u.id, (u) => u.label);
    populateSelect($('#methodId'), Object.values(REF.IRRIGATION_METHODS), (m) => m.id, (m) => `${m.name} (${Math.round(m.efficiency * 100)}%)`);
    populateSelect($('#soilId'), Object.values(REF.SOILS), (s) => s.id, (s) => `${s.name} (~${s.awcMmPerM} mm/m)`);
    populateSelect($('#organicMatterId'), Object.values(REF.ORGANIC_MATTER_LEVELS), (o) => o.id, (o) => o.label);
    populateSelect($('#stageId'), REF.GROWTH_STAGES, (g) => g.id, (g) => g.name);
    populateSelect($('#climateZoneId'), Object.values(REF.CLIMATE_ZONES), (z) => z.id, (z) => `${z.name} (~${z.etoMmDay} mm/d)`);
    populateSelect($('#rainScenarioId'), Object.values(REF.SAMPLE_RAINFALL_SCENARIOS), (r) => r.id, (r) => r.name);
    populateSelect($('#weatherRegionId'), REF.WEATHER_REGION_PRESETS, (w) => w.id, (w) => w.name);

    renderReferenceTables();
  }

  function syncFormFromState() {
    $('#cropId').value = state.cropId;
    $('#farmSize').value = state.farmSize;
    $('#areaUnit').value = state.areaUnit;
    $('#methodId').value = state.methodId;
    $('#soilId').value = state.soilId;
    $('#organicMatterId').value = state.organicMatterId;
    $('#soilDepthMode').value = state.soilDepthMode;
    $('#initialDepletionPct').value = state.initialDepletionPct;
    $('#initDepletionLabel').textContent = `${state.initialDepletionPct}%`;

    $$('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.stageMode === state.stageInputMode);
    });
    $('#stageSelectWrap').classList.toggle('hidden', state.stageInputMode !== 'stage');
    $('#dasInputWrap').classList.toggle('hidden', state.stageInputMode !== 'das');

    $('#stageId').value = state.stageId;
    $('#das').value = state.das;
    $('#climateZoneId').value = state.climateZoneId;
    $('#etoMmDay').value = state.etoMmDay;
    $('#etoLabel').textContent = Number(state.etoMmDay).toFixed(1);
    $('#horizonDays').value = String(state.horizonDays);
    $('#startDate').value = state.startDate;

    $('#rainMode').value = state.rainMode;
    $('#rainScenarioId').value = state.rainScenarioId;
    $('#totalRainMm').value = state.totalRainMm;
    $('#weatherRegionId').value = state.weatherRegionId;
    $('#weatherLat').value = state.weatherLat;
    $('#weatherLon').value = state.weatherLon;

    $('#convIntervalDays').value = state.conventionalIntervalDays;
    $('#convIntervalLabel').textContent = state.conventionalIntervalDays;
    $('#convDepthMm').value = state.conventionalDepthMm;
    $('#convDepthLabel').textContent = state.conventionalDepthMm;

    $('#pumpFlowLpm').value = state.pumpFlowLpm;
    $('#pumpPowerKw').value = state.pumpPowerKw;
    $('#energyCostPerKwh').value = state.energyCostPerKwh;
    $('#currency').value = state.currency;

    updateRainSubPanels();
  }

  function updateRainSubPanels() {
    $('#rainSampleWrap').classList.toggle('hidden', state.rainMode !== 'sample');
    $('#rainTotalWrap').classList.toggle('hidden', state.rainMode !== 'total');
    $('#rainDailyWrap').classList.toggle('hidden', state.rainMode !== 'daily');
    $('#rainWeatherWrap').classList.toggle('hidden', state.rainMode !== 'weather');

    const scenario = REF.SAMPLE_RAINFALL_SCENARIOS[state.rainScenarioId];
    if (scenario) {
      $('#rainScenarioDesc').textContent = scenario.description;
    }
    if (state.rainMode === 'daily') {
      renderDailyRainInputs();
    }
  }

  function renderDailyRainInputs() {
    const container = $('#dailyRainInputs');
    container.innerHTML = '';
    const n = Number(state.horizonDays) || 14;
    for (let i = 0; i < n; i++) {
      const cell = document.createElement('label');
      cell.className = 'daily-rain-cell';
      const lbl = document.createElement('span');
      lbl.textContent = `D${i + 1}`;
      const inp = document.createElement('input');
      inp.type = 'number';
      inp.min = '0';
      inp.max = '300';
      inp.step = '1';
      inp.value = state.customDailyRain[i] != null ? state.customDailyRain[i] : 0;
      inp.addEventListener('input', () => {
        state.customDailyRain[i] = Math.max(0, Number(inp.value) || 0);
        recomputeAndRender();
      });
      cell.appendChild(lbl);
      cell.appendChild(inp);
      container.appendChild(cell);
    }
  }

  function getEffectiveDailyRainArray() {
    const n = Number(state.horizonDays) || 14;
    if (state.rainMode === 'sample') {
      const scenario = REF.SAMPLE_RAINFALL_SCENARIOS[state.rainScenarioId] || REF.SAMPLE_RAINFALL_SCENARIOS.dry_spell;
      return scenario.dailyMm.slice(0, n);
    }
    if (state.rainMode === 'total') {
      return ENGINE.distributeTotalRainfall(Number(state.totalRainMm) || 0, n);
    }
    if (state.rainMode === 'daily') {
      const arr = [];
      for (let i = 0; i < n; i++) {
        arr.push(Math.max(0, Number(state.customDailyRain[i]) || 0));
      }
      return arr;
    }
    if (state.rainMode === 'weather') {
      if (Array.isArray(state.weatherDailyRain) && state.weatherDailyRain.length > 0) {
        const arr = [];
        for (let i = 0; i < n; i++) {
          arr.push(Math.max(0, Number(state.weatherDailyRain[i]) || 0));
        }
        return arr;
      }
      // Fallback until fetched
      return REF.SAMPLE_RAINFALL_SCENARIOS[state.rainScenarioId].dailyMm.slice(0, n);
    }
    return new Array(n).fill(0);
  }

  function recomputeAndRender() {
    saveState();

    const plan = ENGINE.runIrrigationPlan({
      cropId: state.cropId,
      farmSize: state.farmSize,
      areaUnit: state.areaUnit,
      methodId: state.methodId,
      soilId: state.soilId,
      organicMatterId: state.organicMatterId,
      soilDepthMode: state.soilDepthMode,
      initialDepletionPct: state.initialDepletionPct,
      stageInputMode: state.stageInputMode,
      stageId: state.stageId,
      das: state.das,
      etoMmDay: state.etoMmDay,
      horizonDays: state.horizonDays,
      startDate: state.startDate,
      dailyRainMm: getEffectiveDailyRainArray(),
      conventionalIntervalDays: state.conventionalIntervalDays,
      conventionalDepthMm: state.conventionalDepthMm,
      pumpFlowLpm: state.pumpFlowLpm,
      pumpPowerKw: state.pumpPowerKw,
      energyCostPerKwh: state.energyCostPerKwh,
      currency: state.currency
    });

    lastPlan = plan;
    renderPlannerTab(plan);
    renderComparisonTab(plan);
    renderConservationTab(plan);
  }

  function renderPlannerTab(plan) {
    const s = plan.summary;
    const m = plan.meta;
    const sav = plan.comparison.savings;

    $('#kpiPlannedGross').textContent = `${s.totalGrossIrrigationMm} mm`;
    $('#kpiPlannedVolume').textContent = `${s.plannedGrossCubicM.toLocaleString()} m³ (${s.plannedGrossLiters.toLocaleString()} L)`;

    $('#kpiEventsCount').textContent = `${s.plannedEventsCount} event${s.plannedEventsCount === 1 ? '' : 's'}`;
    if (plan.irrigationEvents.length > 0) {
      const next = plan.irrigationEvents[0];
      $('#kpiNextEvent').textContent = `Next: Day ${next.dayNumber} (${next.date}) • ${next.grossIrrigationMm} mm`;
    } else {
      $('#kpiNextEvent').textContent = 'No irrigation needed in this window';
    }

    $('#kpiEffRain').textContent = `${s.totalEffectiveRainRetainedMm} mm`;
    $('#kpiRainShare').textContent = s.totalGrossRainMm > 0
      ? `${s.rainUtilizationPct}% of ${s.totalGrossRainMm} mm rain stored`
      : 'Dry window (0 mm rain)';

    const savedPrefix = sav.waterSavedPct >= 0 ? '' : '+';
    $('#kpiSavedPct').textContent = sav.waterSavedPct >= 0
      ? `${sav.waterSavedPct}% saved`
      : `${Math.abs(sav.waterSavedPct)}% higher`;
    $('#kpiSavedVol').textContent = sav.waterSavedCubicM >= 0
      ? `${sav.waterSavedCubicM.toLocaleString()} m³ & ${m.currency}${sav.costSaved.toLocaleString()} saved`
      : `${savedPrefix}${Math.abs(sav.waterSavedCubicM).toLocaleString()} m³ vs. conventional`;

    // Context strip
    $('#contextStrip').innerHTML = `
      <div class="context-item"><strong>Area:</strong> ${m.farmSize} ${m.areaUnit.label} (${m.areaHa} ha)</div>
      <div class="context-item"><strong>Start Stage:</strong> ${m.startStageLabel} (DAS ${m.startDas}, K<sub>c</sub> ${m.startKc})</div>
      <div class="context-item"><strong>Soil Storage:</strong> AWC ${m.awcMmPerM} mm/m • TAW ${m.initialTawMm} mm • RAW ${m.initialRawMm} mm</div>
      <div class="context-item"><strong>Total Crop ET<sub>c</sub>:</strong> ${s.totalEtcMm} mm • <strong>Pump Hours:</strong> ${s.plannedPumpHours} hrs</div>
    `;

    renderTimelineChart(plan);
    renderScheduleTable(plan);
  }

  function renderTimelineChart(plan) {
    const wrap = $('#timelineChartWrap');
    const days = plan.dailySchedule;
    const width = 880;
    const height = 270;
    const pad = { top: 24, right: 48, bottom: 42, left: 48 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const maxRainIrr = Math.max(
      40,
      ...days.map((d) => Math.max(d.rainMm, d.grossIrrigationMm))
    );
    const stepX = plotW / days.length;
    const barW = Math.max(5, Math.min(18, stepX * 0.34));

    const yPct = (pct) => pad.top + plotH - (Math.min(115, Math.max(0, pct)) / 115) * plotH;
    const yMm = (mm) => pad.top + plotH - (mm / maxRainIrr) * plotH;

    let gridLines = '';
    [0, 25, 50, 75, 100].forEach((pct) => {
      const y = yPct(pct).toFixed(1);
      const isThresh = pct === 100;
      gridLines += `<line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" stroke="${isThresh ? '#ef4444' : '#e2e8f0'}" stroke-dasharray="${isThresh ? '5,4' : '2,3'}" stroke-width="${isThresh ? 1.5 : 1}"/>`;
      gridLines += `<text x="${pad.left - 8}" y="${Number(y) + 4}" text-anchor="end" font-size="10" fill="${isThresh ? '#dc2626' : '#64748b'}">${pct}%</text>`;
    });

    let bars = '';
    let linePts = [];
    let labels = '';

    days.forEach((d, idx) => {
      const cx = pad.left + idx * stepX + stepX / 2;
      // Rain bar
      if (d.rainMm > 0) {
        const y = yMm(d.rainMm);
        const h = pad.top + plotH - y;
        bars += `<rect x="${(cx - barW - 1).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="#0ea5e9" opacity="0.85"><title>Day ${d.dayNumber} (${d.date}): Rain ${d.rainMm} mm</title></rect>`;
      }
      // Irrigation bar
      if (d.grossIrrigationMm > 0) {
        const y = yMm(d.grossIrrigationMm);
        const h = pad.top + plotH - y;
        bars += `<rect x="${(cx + 1).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="#16a34a" opacity="0.9"><title>Day ${d.dayNumber} (${d.date}): Irrigate ${d.grossIrrigationMm} mm gross</title></rect>`;
      }

      const py = yPct(d.depletionAfterPctRaw);
      linePts.push(`${cx.toFixed(1)},${py.toFixed(1)}`);

      if (days.length <= 16 || idx % 2 === 0 || idx === days.length - 1) {
        labels += `<text x="${cx.toFixed(1)}" y="${height - 16}" text-anchor="middle" font-size="10" fill="#475569">D${d.dayNumber}</text>`;
      }
    });

    const rightLabels = [0, Math.round(maxRainIrr / 2), Math.round(maxRainIrr)].map((val) => {
      const y = yMm(val).toFixed(1);
      return `<text x="${width - pad.right + 8}" y="${Number(y) + 4}" font-size="10" fill="#0284c7">${val}mm</text>`;
    }).join('');

    wrap.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Soil depletion and irrigation timeline chart">
        ${gridLines}
        <text x="${pad.left + 6}" y="${yPct(100) - 5}" font-size="10" font-weight="600" fill="#dc2626">RAW Trigger (100%)</text>
        ${bars}
        <polyline fill="none" stroke="#dc2626" stroke-width="2.2" points="${linePts.join(' ')}" />
        ${linePts.map((pt, idx) => {
          const [x, y] = pt.split(',');
          const d = days[idx];
          return `<circle cx="${x}" cy="${y}" r="3.2" fill="#ffffff" stroke="#dc2626" stroke-width="1.8"><title>Day ${d.dayNumber}: ${d.depletionAfterPctRaw}% RAW depleted (${d.action})</title></circle>`;
        }).join('')}
        ${labels}
        ${rightLabels}
        <text x="${pad.left}" y="14" font-size="10" fill="#64748b">Depletion (% of RAW)</text>
        <text x="${width - pad.right}" y="14" text-anchor="end" font-size="10" fill="#0284c7">Rain / Irrigation (mm)</text>
      </svg>
    `;
  }

  function renderScheduleTable(plan) {
    const tbody = $('#scheduleTable tbody');
    tbody.innerHTML = '';

    plan.dailySchedule.forEach((d) => {
      const tr = document.createElement('tr');
      if (d.actionType === 'irrigate') tr.className = 'row-irrigate';

      const pillClass = d.actionType === 'irrigate'
        ? 'pill-irrigate'
        : d.actionType === 'skip_rain'
          ? 'pill-skip'
          : 'pill-hold';

      tr.innerHTML = `
        <td><strong>Day ${d.dayNumber}</strong></td>
        <td>${d.date}</td>
        <td>${d.stageLabel} <span class="helper-text">(${d.kc})</span></td>
        <td>${d.etcMm}</td>
        <td>${d.rainMm > 0 ? `${d.rainMm} / <strong>${d.rainRetainedMm}</strong>` : '0 / 0'}</td>
        <td>${d.netIrrigationMm > 0 ? `${d.netIrrigationMm} / <strong>${d.grossIrrigationMm}</strong>` : '—'}</td>
        <td>${d.grossCubicM > 0 ? `${d.grossCubicM} m³ (${d.grossLiters.toLocaleString()} L)` : '—'}</td>
        <td>${d.pumpHours > 0 ? `${d.pumpHours} h` : '—'}</td>
        <td><span class="pill ${pillClass}">${d.action}</span></td>
      `;
      tbody.appendChild(tr);
    });
  }

  function renderComparisonTab(plan) {
    const conv = plan.comparison.conventional;
    const sav = plan.comparison.savings;
    const drip = plan.comparison.dripBenchmark;
    const s = plan.summary;

    $('#comparisonHeadlineCards').innerHTML = `
      <div class="mini-kpi">
        <span>Conventional Fixed (${conv.eventsCount} events)</span>
        <strong>${conv.grossMm} mm (${conv.grossCubicM} m³)</strong>
      </div>
      <div class="mini-kpi">
        <span>Rule-Based Planned (${s.plannedEventsCount} events)</span>
        <strong>${s.totalGrossIrrigationMm} mm (${s.plannedGrossCubicM} m³)</strong>
      </div>
      <div class="mini-kpi">
        <span>Drip Benchmark (90% eff.)</span>
        <strong>${drip.grossMm} mm (${drip.grossCubicM} m³)</strong>
      </div>
    `;

    renderCumulativeChart(plan);

    // Method comparison table
    const mBody = $('#methodCompareTable tbody');
    mBody.innerHTML = '';
    plan.comparison.methodComparison.forEach((row) => {
      const tr = document.createElement('tr');
      if (row.isSelected) tr.className = 'row-selected';
      tr.innerHTML = `
        <td>${row.methodName}${row.isSelected ? ' (Selected)' : ''}</td>
        <td>${row.efficiencyPct}%</td>
        <td>${row.grossMm} mm</td>
        <td>${row.grossCubicM.toLocaleString()} m³</td>
        <td>${row.energyKwh} kWh</td>
        <td>${plan.meta.currency}${row.energyCost.toLocaleString()}</td>
      `;
      mBody.appendChild(tr);
    });

    // Soil comparison table
    const sBody = $('#soilCompareTable tbody');
    sBody.innerHTML = '';
    plan.comparison.soilComparison.forEach((row) => {
      const tr = document.createElement('tr');
      if (row.soilId === plan.meta.soil.id) tr.className = 'row-selected';
      tr.innerHTML = `
        <td>${row.soilName}${row.soilId === plan.meta.soil.id ? ' (Selected)' : ''}</td>
        <td>${row.awcMmPerM}</td>
        <td>${row.rawMm}</td>
        <td>~Every ${row.approxIntervalDays} days</td>
      `;
      sBody.appendChild(tr);
    });

    // Multi-crop comparison under identical field, soil, climate & rainfall
    const rainArr = getEffectiveDailyRainArray();
    const cropResults = Object.values(REF.CROPS).map((c) => {
      const sim = ENGINE.runIrrigationPlan({
        cropId: c.id,
        farmSize: state.farmSize,
        areaUnit: state.areaUnit,
        methodId: state.methodId,
        soilId: state.soilId,
        organicMatterId: state.organicMatterId,
        soilDepthMode: state.soilDepthMode,
        initialDepletionPct: state.initialDepletionPct,
        stageInputMode: 'stage',
        stageId: state.stageId,
        etoMmDay: state.etoMmDay,
        horizonDays: state.horizonDays,
        startDate: state.startDate,
        dailyRainMm: rainArr
      });
      return {
        id: c.id,
        name: c.name,
        grossMm: sim.summary.totalGrossIrrigationMm,
        cubicM: sim.summary.plannedGrossCubicM,
        events: sim.summary.plannedEventsCount
      };
    });

    const maxCropMm = Math.max(10, ...cropResults.map((r) => r.grossMm));
    const barsEl = $('#multiCropBars');
    barsEl.innerHTML = '';
    cropResults
      .sort((a, b) => b.grossMm - a.grossMm)
      .forEach((r) => {
        const pct = Math.min(100, (r.grossMm / maxCropMm) * 100);
        const div = document.createElement('div');
        div.className = `bar-row ${r.id === state.cropId ? 'is-current' : ''}`;
        div.innerHTML = `
          <div><strong>${r.name}</strong></div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct.toFixed(1)}%"></div></div>
          <div>${r.grossMm} mm (${r.cubicM} m³)</div>
        `;
        barsEl.appendChild(div);
      });
  }

  function renderCumulativeChart(plan) {
    const wrap = $('#cumulativeChartWrap');
    const convArr = plan.comparison.convDailyCumulative;
    const planArr = plan.comparison.planDailyCumulative;
    const n = convArr.length;
    const width = 560;
    const height = 220;
    const pad = { top: 20, right: 20, bottom: 34, left: 46 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const maxVal = Math.max(20, ...convArr, ...planArr);
    const xAt = (i) => pad.left + (n > 1 ? (i / (n - 1)) * plotW : plotW / 2);
    const yAt = (v) => pad.top + plotH - (v / maxVal) * plotH;

    const convPts = convArr.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ');
    const planPts = planArr.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ');

    const yTicks = [0, 0.5, 1].map((frac) => {
      const val = Math.round(maxVal * frac);
      const y = yAt(val).toFixed(1);
      return `<line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="2,3"/>
              <text x="${pad.left - 6}" y="${Number(y) + 4}" text-anchor="end" font-size="10" fill="#64748b">${val}</text>`;
    }).join('');

    wrap.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Cumulative irrigation comparison chart">
        ${yTicks}
        <polyline fill="none" stroke="#dc2626" stroke-width="2.5" stroke-dasharray="6,4" points="${convPts}" />
        <polyline fill="none" stroke="#16a34a" stroke-width="2.8" points="${planPts}" />
        <text x="${pad.left + 8}" y="14" font-size="10" fill="#dc2626">-- Conventional Fixed (${convArr[n - 1] || 0} mm)</text>
        <text x="${pad.left + 190}" y="14" font-size="10" fill="#16a34a">— Rule-Based Planned (${planArr[n - 1] || 0} mm)</text>
        <text x="${pad.left}" y="${height - 10}" font-size="10" fill="#64748b">Day 1</text>
        <text x="${width - pad.right}" y="${height - 10}" text-anchor="end" font-size="10" fill="#64748b">Day ${n}</text>
      </svg>
    `;
  }

  function renderConservationTab(plan) {
    const sav = plan.comparison.savings;
    const s = plan.summary;
    const cur = plan.meta.currency;

    $('#conservationSummaryCards').innerHTML = `
      <div class="mini-kpi">
        <span>Water Conserved</span>
        <strong>${sav.waterSavedCubicM.toLocaleString()} m³ (${sav.waterSavedPct}%)</strong>
      </div>
      <div class="mini-kpi">
        <span>Pump Energy Saved</span>
        <strong>${sav.energySavedKwh} kWh (${sav.pumpHoursSaved} hrs)</strong>
      </div>
      <div class="mini-kpi">
        <span>Est. Pumping Cost Saved</span>
        <strong>${cur}${sav.costSaved.toLocaleString()}</strong>
      </div>
    `;

    const recEl = $('#recommendationsList');
    recEl.innerHTML = '';
    plan.recommendations.forEach((r) => {
      const li = document.createElement('li');
      li.className = `rec-item priority-${r.priority}`;
      li.innerHTML = `<strong>${r.title}</strong><span>${r.detail}</span>`;
      recEl.appendChild(li);
    });

    // Reminders list
    const remEl = $('#remindersList');
    remEl.innerHTML = '';
    if (plan.irrigationEvents.length === 0) {
      remEl.innerHTML = '<p class="helper-text">No irrigation events triggered in this window — rainfall and soil reserves cover crop ETc.</p>';
    } else {
      plan.irrigationEvents.forEach((ev, idx) => {
        const div = document.createElement('div');
        div.className = 'reminder-card';
        div.innerHTML = `
          <div>
            <strong>Reminder #${idx + 1}: ${ev.date} (Day ${ev.dayNumber})</strong>
            <div class="helper-text">${plan.meta.crop.name} • Apply ${ev.grossIrrigationMm} mm gross (${ev.grossCubicM} m³) • ~${ev.pumpHours} hrs pump</div>
          </div>
          <span class="pill pill-irrigate">Scheduled</span>
        `;
        remEl.appendChild(div);
      });
    }

    // SMS / WhatsApp summary
    const eventLines = plan.irrigationEvents.length > 0
      ? plan.irrigationEvents.map((ev, i) => `${i + 1}) ${ev.date}: ${ev.grossIrrigationMm} mm (${ev.grossCubicM} m3, ~${ev.pumpHours}h)`).join('\n')
      : 'No irrigation required in this window (soil & rainfall sufficient).';

    $('#smsPreview').value = [
      `JalSutra Indicative Irrigation Alert`,
      `Crop: ${plan.meta.crop.name} (${plan.meta.startStageLabel})`,
      `Field: ${plan.meta.farmSize} ${plan.meta.areaUnit.label} | Soil: ${plan.meta.soil.name}`,
      `Method: ${plan.meta.method.name}`,
      `Window (${plan.meta.horizonDays}d): Planned ${s.totalGrossIrrigationMm} mm | Rain Stored ${s.totalEffectiveRainRetainedMm} mm`,
      `Schedule:`,
      eventLines,
      `Est. Saved vs Flood: ${sav.waterSavedCubicM} m3 (${sav.waterSavedPct}%) | ~${cur}${sav.costSaved}`,
      `Note: Indicative planning estimate only.`
    ].join('\n');
  }

  function renderReferenceTables() {
    const cropBody = $('#refCropsTable tbody');
    cropBody.innerHTML = '';
    Object.values(REF.CROPS).forEach((c) => {
      const tr = document.createElement('tr');
      const st = c.stagesDays;
      tr.innerHTML = `
        <td><strong>${c.name}</strong></td>
        <td>${c.kcIni.toFixed(2)}</td>
        <td>${c.kcMid.toFixed(2)}</td>
        <td>${c.kcEnd.toFixed(2)}</td>
        <td>${st.initial} / ${st.development} / ${st.mid} / ${st.late}</td>
        <td>${c.rootDepthMaxM.toFixed(2)} m</td>
        <td>${c.depletionP.toFixed(2)}${c.isPaddy ? ' (sat.)' : ''}</td>
      `;
      cropBody.appendChild(tr);
    });

    const soilBody = $('#refSoilsTable tbody');
    soilBody.innerHTML = '';
    Object.values(REF.SOILS).forEach((s) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${s.name}</strong></td>
        <td>${s.awcMmPerM}</td>
        <td>${s.awcRange}</td>
        <td>${s.infiltrationLabel}</td>
        <td style="white-space:normal;min-width:220px;">${s.guidance}</td>
      `;
      soilBody.appendChild(tr);
    });
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function fetchLiveWeatherForecast() {
    const statusEl = $('#weatherStatus');
    const lat = Number($('#weatherLat').value);
    const lon = Number($('#weatherLon').value);
    if (Number.isNaN(lat) || Number.isNaN(lon)) {
      statusEl.textContent = 'Please enter valid latitude and longitude.';
      return;
    }

    statusEl.textContent = 'Fetching Open-Meteo 14-day forecast...';
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&daily=precipitation_sum,et0_fao_evapotranspiration&forecast_days=14&timezone=auto`;

    try {
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      const precip = data.daily && data.daily.precipitation_sum;
      const et0Arr = data.daily && data.daily.et0_fao_evapotranspiration;

      if (!Array.isArray(precip) || precip.length === 0) {
        throw new Error('Forecast payload missing daily precipitation.');
      }

      state.weatherDailyRain = precip.map((v) => Math.max(0, Number(v) || 0));
      if (Array.isArray(et0Arr) && et0Arr.length > 0) {
        const avgEt0 = et0Arr.reduce((acc, v) => acc + (Number(v) || 0), 0) / et0Arr.length;
        if (avgEt0 >= 1.5 && avgEt0 <= 10.5) {
          state.etoMmDay = Number(avgEt0.toFixed(1));
          $('#etoMmDay').value = state.etoMmDay;
          $('#etoLabel').textContent = state.etoMmDay.toFixed(1);
        }
      }

      const totalForecastRain = state.weatherDailyRain.reduce((a, b) => a + b, 0).toFixed(1);
      statusEl.textContent = `Live forecast loaded (${totalForecastRain} mm total over 14 days; ET₀ synced).`;
      recomputeAndRender();
    } catch (err) {
      statusEl.textContent = `Offline or API unreachable (${err.message}). Using offline sample rainfall fallback.`;
      state.weatherDailyRain = null;
      recomputeAndRender();
    }
  }

  function bindEvents() {
    // Tabs
    $$('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        $$('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
        $$('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${target}`));
      });
    });

    // Footer quick-jump links
    $$('.footer-nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tabJump;
        const tabBtn = $$('.tab-btn').find((b) => b.dataset.tab === target);
        if (tabBtn) tabBtn.click();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    // Stage input mode segmented control
    $$('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.stageInputMode = btn.dataset.stageMode;
        syncFormFromState();
        recomputeAndRender();
      });
    });

    // Standard form bindings
    const simpleBindings = [
      ['#cropId', 'cropId', (v) => {
        const c = REF.CROPS[v];
        if (c) {
          state.conventionalIntervalDays = c.defaultConventionalIntervalDays;
          state.conventionalDepthMm = c.defaultConventionalDepthMm;
          $('#convIntervalDays').value = state.conventionalIntervalDays;
          $('#convIntervalLabel').textContent = state.conventionalIntervalDays;
          $('#convDepthMm').value = state.conventionalDepthMm;
          $('#convDepthLabel').textContent = state.conventionalDepthMm;
        }
        return v;
      }],
      ['#farmSize', 'farmSize', (v) => Math.max(0.05, Number(v) || 1)],
      ['#areaUnit', 'areaUnit', (v) => v],
      ['#methodId', 'methodId', (v) => v],
      ['#soilId', 'soilId', (v) => v],
      ['#organicMatterId', 'organicMatterId', (v) => v],
      ['#soilDepthMode', 'soilDepthMode', (v) => v],
      ['#stageId', 'stageId', (v) => v],
      ['#das', 'das', (v) => Math.max(1, Number(v) || 1)],
      ['#horizonDays', 'horizonDays', (v) => Number(v) || 14],
      ['#startDate', 'startDate', (v) => v || todayIso()],
      ['#totalRainMm', 'totalRainMm', (v) => Math.max(0, Number(v) || 0)],
      ['#pumpFlowLpm', 'pumpFlowLpm', (v) => Math.max(20, Number(v) || 300)],
      ['#pumpPowerKw', 'pumpPowerKw', (v) => Math.max(0.5, Number(v) || 3.7)],
      ['#energyCostPerKwh', 'energyCostPerKwh', (v) => Math.max(0, Number(v) || 0)],
      ['#currency', 'currency', (v) => v]
    ];

    simpleBindings.forEach(([sel, key, transform]) => {
      const el = $(sel);
      el.addEventListener('change', () => {
        state[key] = transform(el.value);
        if (key === 'horizonDays' && state.rainMode === 'daily') {
          renderDailyRainInputs();
        }
        recomputeAndRender();
      });
      if (el.tagName === 'INPUT') {
        el.addEventListener('input', () => {
          state[key] = transform(el.value);
          recomputeAndRender();
        });
      }
    });

    $('#initialDepletionPct').addEventListener('input', (e) => {
      state.initialDepletionPct = Number(e.target.value);
      $('#initDepletionLabel').textContent = `${state.initialDepletionPct}%`;
      recomputeAndRender();
    });

    $('#climateZoneId').addEventListener('change', (e) => {
      state.climateZoneId = e.target.value;
      const z = REF.CLIMATE_ZONES[state.climateZoneId];
      if (z) {
        state.etoMmDay = z.etoMmDay;
        $('#etoMmDay').value = z.etoMmDay;
        $('#etoLabel').textContent = z.etoMmDay.toFixed(1);
      }
      recomputeAndRender();
    });

    $('#etoMmDay').addEventListener('input', (e) => {
      state.etoMmDay = Number(e.target.value);
      $('#etoLabel').textContent = state.etoMmDay.toFixed(1);
      recomputeAndRender();
    });

    $('#rainMode').addEventListener('change', (e) => {
      state.rainMode = e.target.value;
      updateRainSubPanels();
      recomputeAndRender();
    });

    $('#rainScenarioId').addEventListener('change', (e) => {
      state.rainScenarioId = e.target.value;
      const sc = REF.SAMPLE_RAINFALL_SCENARIOS[state.rainScenarioId];
      if (sc) {
        state.customDailyRain = [...sc.dailyMm];
      }
      updateRainSubPanels();
      recomputeAndRender();
    });

    $('#weatherRegionId').addEventListener('change', (e) => {
      state.weatherRegionId = e.target.value;
      const preset = REF.WEATHER_REGION_PRESETS.find((p) => p.id === state.weatherRegionId);
      if (preset) {
        state.weatherLat = preset.lat;
        state.weatherLon = preset.lon;
        $('#weatherLat').value = preset.lat;
        $('#weatherLon').value = preset.lon;
      }
      saveState();
    });

    $('#btnFetchWeather').addEventListener('click', fetchLiveWeatherForecast);

    $('#convIntervalDays').addEventListener('input', (e) => {
      state.conventionalIntervalDays = Number(e.target.value);
      $('#convIntervalLabel').textContent = state.conventionalIntervalDays;
      recomputeAndRender();
    });

    $('#convDepthMm').addEventListener('input', (e) => {
      state.conventionalDepthMm = Number(e.target.value);
      $('#convDepthLabel').textContent = state.conventionalDepthMm;
      recomputeAndRender();
    });

    $('#btnResetDefaults').addEventListener('click', () => {
      state = getDefaultState();
      syncFormFromState();
      recomputeAndRender();
    });

    $('#btnExportCsv').addEventListener('click', () => {
      if (!lastPlan) return;
      const csv = ENGINE.generateScheduleCsv(lastPlan);
      downloadFile(`jalsutra-schedule-${lastPlan.meta.crop.id}-${lastPlan.meta.startDate}.csv`, csv, 'text/csv;charset=utf-8');
    });

    $('#btnGoReminders').addEventListener('click', () => {
      const btn = $$('.tab-btn').find((b) => b.dataset.tab === 'conservation');
      if (btn) btn.click();
    });

    $('#btnDownloadIcs').addEventListener('click', () => {
      if (!lastPlan) return;
      if (lastPlan.irrigationEvents.length === 0) {
        $('#reminderFeedback').textContent = 'No irrigation events in this window to export.';
        return;
      }
      const ics = ENGINE.generateIcsCalendar(lastPlan);
      downloadFile(`jalsutra-reminders-${lastPlan.meta.crop.id}.ics`, ics, 'text/calendar;charset=utf-8');
      $('#reminderFeedback').textContent = `Downloaded ${lastPlan.irrigationEvents.length} irrigation reminder(s) as .ics calendar file.`;
    });

    $('#btnCopySms').addEventListener('click', async () => {
      const txt = $('#smsPreview').value;
      try {
        await navigator.clipboard.writeText(txt);
        $('#reminderFeedback').textContent = 'SMS / WhatsApp summary copied to clipboard.';
      } catch (_) {
        $('#smsPreview').select();
        $('#reminderFeedback').textContent = 'Selected summary text — press Ctrl+C to copy.';
      }
    });

    $('#btnTestNotify').addEventListener('click', async () => {
      if (!lastPlan) return;
      const nextEv = lastPlan.irrigationEvents[0];
      const msg = nextEv
        ? `Upcoming Irrigation (${nextEv.date}): Apply ${nextEv.grossIrrigationMm} mm (${nextEv.grossCubicM} m³) to ${lastPlan.meta.crop.name}.`
        : `No irrigation needed for ${lastPlan.meta.crop.name} in this planning window.`;

      if ('Notification' in window) {
        if (Notification.permission === 'granted') {
          new Notification('JalSutra Irrigation Reminder', { body: msg });
          $('#reminderFeedback').textContent = 'Browser notification dispatched.';
          return;
        }
        if (Notification.permission !== 'denied') {
          const perm = await Notification.requestPermission();
          if (perm === 'granted') {
            new Notification('JalSutra Irrigation Reminder', { body: msg });
            $('#reminderFeedback').textContent = 'Browser notification permission granted and alert dispatched.';
            return;
          }
        }
      }
      $('#reminderFeedback').textContent = `Alert preview: ${msg}`;
    });

    $('#btnPrintReport').addEventListener('click', () => window.print());
  }

  document.addEventListener('DOMContentLoaded', () => {
    initStaticOptions();
    syncFormFromState();
    bindEvents();
    recomputeAndRender();
  });
})();
