/**
 * 上海地铁调价 · 通勤成本测算器前端主逻辑
 */

(function () {
  const data = window.METRO_DATA;
  const calc = window.MetroCalculator;

  if (!data || !calc) {
    console.error('Metro data or calculator not loaded.');
    return;
  }

  // State
  const state = {
    startStation: '虹桥火车站',
    endStation: '南京东路',
    distance: 17.5,
    oldSingleFare: 5,
    newSingleFare: 7,
    routeInfo: null,
    workDays: 22,
    tripsPerDay: 2,
    weekendTrips: 0,
    selectedMonth: 0, // 0 = 常规月, 1..12 = 1..12月
    monthlyTrips: 44,
    activeTab: 'month', // 'month', 'year', or 'planner'
    manualOverride: false,
    customFareOld: null,
    customFareNew: null,
    // Planner State
    plannerStartDate: '2026-12-01',
    plannerWorkPattern: 'double',
    plannerHasExisting: false,
    plannerExistingTrips: 10,
    plannerExistingExpiry: '2026-12-10',
    plannerOverrides: {},
    plannerCalYear: 2026,
    plannerCalMonth: 12,
    plannerLastResult: null
  };

  // DOM Elements
  const startInput = document.getElementById('start-station-input');
  const endInput = document.getElementById('end-station-input');
  const startDropdown = document.getElementById('start-dropdown');
  const endDropdown = document.getElementById('end-dropdown');
  const swapBtn = document.getElementById('swap-stations-btn');
  const presetChips = document.getElementById('preset-chips');

  const routeSummary = document.getElementById('route-summary');
  const distanceBadge = document.getElementById('distance-badge');
  const stopsBadge = document.getElementById('stops-badge');
  const linePills = document.getElementById('line-pills');

  const workdaysInput = document.getElementById('workdays-input');
  const tripsInput = document.getElementById('trips-input');
  const totalTripsBadge = document.getElementById('total-trips-badge');

  const tabMonth = document.getElementById('tab-month');
  const tabYear = document.getElementById('tab-year');
  const tabPlanner = document.getElementById('tab-planner');
  const standardComparisonView = document.getElementById('standard-comparison-view');
  const plannerView = document.getElementById('planner-view');
  const passMatrixControls = document.getElementById('pass-matrix-controls');

  // Planner DOM Elements
  const togglePlannerConfigBtn = document.getElementById('toggle-planner-config-btn');
  const togglePlannerConfigIcon = document.getElementById('toggle-planner-config-icon');
  const plannerConfigBody = document.getElementById('planner-config-body');
  const plannerConfigSummary = document.getElementById('planner-config-summary');
  const plannerFareBadge = document.getElementById('planner-fare-badge');
  const plannerStartDate = document.getElementById('planner-start-date');
  const plannerBtnToday = document.getElementById('planner-btn-today');
  const plannerWorkPattern = document.getElementById('planner-work-pattern');
  const plannerHasExisting = document.getElementById('planner-has-existing');
  const plannerExistingBox = document.getElementById('planner-existing-box');
  const plannerExistingTrips = document.getElementById('planner-existing-trips');
  const plannerExistingExpiry = document.getElementById('planner-existing-expiry');
  const plannerExistingNote = document.getElementById('planner-existing-note');
  const plannerHeroTitle = document.getElementById('planner-hero-title');
  const plannerHeroDesc = document.getElementById('planner-hero-desc');
  const plannerTotalCost = document.getElementById('planner-total-cost');
  const plannerSavingSummary = document.getElementById('planner-saving-summary');
  const plannerScheduleTbody = document.getElementById('planner-schedule-tbody');
  const plannerScheduleMobileList = document.getElementById('planner-schedule-mobile-list');
  const plannerCopyBtn = document.getElementById('planner-copy-btn');
  const plannerIcsBtn = document.getElementById('planner-ics-btn');
  const plannerResetOverridesBtn = document.getElementById('planner-reset-overrides-btn');
  const calPrevMonthBtn = document.getElementById('cal-prev-month');
  const calNextMonthBtn = document.getElementById('cal-next-month');
  const calCurrentMonthLabel = document.getElementById('cal-current-month-label');
  const plannerCalendarGrid = document.getElementById('planner-calendar-grid');

  // Comparison Display Elements
  const periodLabel1 = document.getElementById('period-label-1');
  const periodLabel2 = document.getElementById('period-label-2');
  const periodLabel3 = document.getElementById('period-label-3');

  const oldCostEl = document.getElementById('old-cost-val');
  const newCostEl = document.getElementById('new-cost-val');
  const diffCostEl = document.getElementById('diff-cost-val');
  const diffPercentEl = document.getElementById('diff-percent-val');
  const singleOldFareEl = document.getElementById('single-old-fare');
  const singleNewFareEl = document.getElementById('single-new-fare');
  const singleDiffFareEl = document.getElementById('single-diff-fare');

  // Best Pass Comparison Elements
  const bestPassCostEl = document.getElementById('best-pass-cost-val');
  const bestPassBadge = document.getElementById('best-pass-badge');
  const bestPassDesc = document.getElementById('best-pass-desc');
  const passVsOldDiffEl = document.getElementById('pass-vs-old-diff-val');
  const passSavingTag = document.getElementById('pass-saving-tag');
  const passOffsetPercent = document.getElementById('pass-offset-percent');

  const perceptionText = document.getElementById('perception-text');
  const barOld = document.getElementById('bar-old');
  const barNew = document.getElementById('bar-new');
  const barPass = document.getElementById('bar-pass');
  const barOldVal = document.getElementById('bar-old-val');
  const barNewVal = document.getElementById('bar-new-val');
  const barPassVal = document.getElementById('bar-pass-val');
  const barPassLabel = document.getElementById('bar-pass-label');

  // Holiday Pitfall Elements
  const weekendTripsInput = document.getElementById('weekend-trips-input');
  const holidayPitfallCard = document.getElementById('holiday-pitfall-card');
  const holidayPitfallTitle = document.getElementById('holiday-pitfall-title');
  const holidayPitfallDesc = document.getElementById('holiday-pitfall-desc');
  const holidayAdviceText = document.getElementById('holiday-advice-text');
  const holidaySaveEstimate = document.getElementById('holiday-save-estimate');

  // Month Selector & 12-Month Table Elements
  const monthSelectorContainer = document.getElementById('month-selector-container');
  const monthPillBtns = document.querySelectorAll('.month-pill-btn');
  const currentMonthTag = document.getElementById('current-month-tag');
  const monthDescText = document.getElementById('month-desc-text');
  const monthDaysHint = document.getElementById('month-days-hint');
  const toggle12mTableBtn = document.getElementById('toggle-12m-table-btn');
  const twelveMonthsTableWrapper = document.getElementById('twelve-months-table-wrapper');
  const twelveMonthsTbody = document.getElementById('twelve-months-tbody');
  const twelveMonthsMobileList = document.getElementById('twelve-months-mobile-list');
  const toggleTableIcon = document.getElementById('toggle-table-icon');

  // Pass Container & Collapsible Sections
  const passRecommendation = document.getElementById('pass-recommendation');
  const passListEl = document.getElementById('pass-list');
  const toggleCommuteBtn = document.getElementById('toggle-commute-btn');
  const toggleCommuteIcon = document.getElementById('toggle-commute-icon');
  const commuteSettingsBody = document.getElementById('commute-settings-body');
  const commuteSummaryLine = document.getElementById('commute-summary-line');
  const togglePassListBtn = document.getElementById('toggle-pass-list-btn');
  const passListWrapper = document.getElementById('pass-list-wrapper');
  const togglePlannerCalBtn = document.getElementById('toggle-planner-cal-btn');
  const togglePlannerCalIcon = document.getElementById('toggle-planner-cal-icon');
  const plannerCalBody = document.getElementById('planner-cal-body');

  // Manual Override
  const toggleOverrideBtn = document.getElementById('toggle-override-btn');
  const overridePanel = document.getElementById('override-panel');
  const manualDistInput = document.getElementById('manual-dist-input');
  const manualOldFareInput = document.getElementById('manual-old-fare');
  const manualNewFareInput = document.getElementById('manual-new-fare');

  // Preset Routes
  const PRESETS = [
    { start: '虹桥火车站', end: '南京东路', desc: '经典东西干线' },
    { start: '莘庄', end: '人民广场', desc: '1号线南向大客流' },
    { start: '陈翔公路', end: '张江高科', desc: '跨区大长途通勤' },
    { start: '陆家嘴', end: '徐家汇', desc: '核心商务区往返' },
    { start: '嘉定北', end: '江苏路', desc: '11号线长途' },
    { start: '富锦路', end: '徐家汇', desc: '1号线长距离' }
  ];

  // Initialize
  function init() {
    renderPresets();
    setupEventListeners();
    updateRouteAndCalculate();
  }

  // Render Preset Route Chips
  function renderPresets() {
    presetChips.innerHTML = PRESETS.map(p => `
      <button type="button" class="preset-btn px-2.5 py-1 text-xs bg-slate-100 hover:bg-red-50 hover:text-red-600 text-slate-700 rounded-lg transition-all flex items-center gap-1 border border-slate-200" data-start="${p.start}" data-end="${p.end}">
        <span>${p.start}</span>
        <span class="text-slate-400">⇄</span>
        <span>${p.end}</span>
      </button>
    `).join('');

    presetChips.querySelectorAll('.preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.startStation = btn.getAttribute('data-start');
        state.endStation = btn.getAttribute('data-end');
        startInput.value = state.startStation;
        endInput.value = state.endStation;
        state.manualOverride = false;
        overridePanel.classList.add('hidden');
        updateRouteAndCalculate();
      });
    });
  }

  // Search filter for dropdown
  function filterStations(query) {
    if (!query) return data.stations.slice(0, 15);
    const q = query.toLowerCase().trim();
    return data.stations.filter(s => {
      const matchName = s.name.toLowerCase().includes(q);
      const matchPy = s.pinyin.toLowerCase().includes(q);
      const matchLines = s.lines.some(l => l.toLowerCase().includes(q));
      return matchName || matchPy || matchLines;
    }).slice(0, 15);
  }

  function showDropdown(dropdown, input, onSelect) {
    const list = filterStations(input.value);
    if (list.length === 0) {
      dropdown.innerHTML = `<div class="p-3 text-sm text-slate-400 text-center">无匹配站点</div>`;
    } else {
      dropdown.innerHTML = list.map(s => `
        <div class="station-item px-3 py-2 text-sm hover:bg-red-50 hover:text-red-700 cursor-pointer flex justify-between items-center border-b border-slate-100 last:border-0" data-name="${s.name}">
          <div>
            <span class="font-medium text-slate-800">${s.name}</span>
            <span class="text-xs text-slate-400 ml-1.5">${s.pinyin}</span>
          </div>
          <div class="flex gap-1 flex-wrap justify-end">
            ${s.lines.map(l => `<span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-normal">${l.replace('号线', '')}号</span>`).join('')}
          </div>
        </div>
      `).join('');

      dropdown.querySelectorAll('.station-item').forEach(item => {
        item.addEventListener('click', () => {
          onSelect(item.getAttribute('data-name'));
          dropdown.classList.add('hidden');
        });
      });
    }
    dropdown.classList.remove('hidden');
  }

  // Event Listeners
  function setupEventListeners() {
    // Start Input
    startInput.addEventListener('focus', () => showDropdown(startDropdown, startInput, val => {
      startInput.value = val;
      state.startStation = val;
      updateRouteAndCalculate();
    }));
    startInput.addEventListener('input', () => showDropdown(startDropdown, startInput, val => {
      startInput.value = val;
      state.startStation = val;
      updateRouteAndCalculate();
    }));

    // End Input
    endInput.addEventListener('focus', () => showDropdown(endDropdown, endInput, val => {
      endInput.value = val;
      state.endStation = val;
      updateRouteAndCalculate();
    }));
    endInput.addEventListener('input', () => showDropdown(endDropdown, endInput, val => {
      endInput.value = val;
      state.endStation = val;
      updateRouteAndCalculate();
    }));

    // Close dropdown on outside click
    document.addEventListener('click', e => {
      if (!startInput.contains(e.target) && !startDropdown.contains(e.target)) {
        startDropdown.classList.add('hidden');
      }
      if (!endInput.contains(e.target) && !endDropdown.contains(e.target)) {
        endDropdown.classList.add('hidden');
      }
    });

    // Swap button
    swapBtn.addEventListener('click', () => {
      const temp = state.startStation;
      state.startStation = state.endStation;
      state.endStation = temp;
      startInput.value = state.startStation;
      endInput.value = state.endStation;
      updateRouteAndCalculate();
    });

    // Workdays buttons
    document.querySelectorAll('.workday-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.workday-btn').forEach(b => b.classList.remove('bg-red-600', 'text-white', 'border-red-600'));
        btn.classList.add('bg-red-600', 'text-white', 'border-red-600');
        const days = parseInt(btn.getAttribute('data-days'), 10);
        state.workDays = days;
        workdaysInput.value = days;
        updateCalculations();
      });
    });

    workdaysInput.addEventListener('input', () => {
      let val = parseInt(workdaysInput.value, 10);
      if (isNaN(val) || val < 1) val = 1;
      if (val > 31) val = 31;
      state.workDays = val;
      updateCalculations();
    });

    // Trips buttons
    document.querySelectorAll('.trips-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.trips-btn').forEach(b => b.classList.remove('bg-red-600', 'text-white', 'border-red-600'));
        btn.classList.add('bg-red-600', 'text-white', 'border-red-600');
        const t = parseInt(btn.getAttribute('data-trips'), 10);
        state.tripsPerDay = t;
        tripsInput.value = t;
        updateCalculations();
      });
    });

    tripsInput.addEventListener('input', () => {
      let val = parseInt(tripsInput.value, 10);
      if (isNaN(val) || val < 1) val = 1;
      if (val > 10) val = 10;
      state.tripsPerDay = val;
      updateCalculations();
    });

    // Weekend buttons
    document.querySelectorAll('.weekend-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.weekend-btn').forEach(b => b.classList.remove('bg-red-600', 'text-white', 'border-red-600'));
        btn.classList.add('bg-red-600', 'text-white', 'border-red-600');
        const t = parseInt(btn.getAttribute('data-trips'), 10);
        state.weekendTrips = t;
        weekendTripsInput.value = t;
        updateCalculations();
      });
    });

    weekendTripsInput.addEventListener('input', () => {
      let val = parseInt(weekendTripsInput.value, 10);
      if (isNaN(val) || val < 0) val = 0;
      if (val > 60) val = 60;
      state.weekendTrips = val;
      updateCalculations();
    });

    // Tab buttons (按月对比 / 按年对比 / 买卡时机排期)
    function switchTopTab(tabName) {
      state.activeTab = tabName;
      const tabs = [
        { el: tabMonth, key: 'month' },
        { el: tabYear, key: 'year' },
        { el: tabPlanner, key: 'planner' }
      ];
      tabs.forEach(t => {
        if (t.key === tabName) {
          t.el.classList.add('bg-red-600', 'text-white', 'shadow-sm');
          t.el.classList.remove('text-slate-600', 'hover:text-slate-900');
        } else {
          t.el.classList.remove('bg-red-600', 'text-white', 'shadow-sm');
          t.el.classList.add('text-slate-600', 'hover:text-slate-900');
        }
      });

      if (tabName === 'planner') {
        standardComparisonView.classList.add('hidden');
        if (passMatrixControls) passMatrixControls.classList.add('hidden');
        plannerView.classList.remove('hidden');
        updatePlanner();
      } else {
        plannerView.classList.add('hidden');
        standardComparisonView.classList.remove('hidden');
        if (tabName === 'month') {
          monthSelectorContainer.classList.remove('hidden');
          if (passMatrixControls) passMatrixControls.classList.remove('hidden');
        } else {
          monthSelectorContainer.classList.add('hidden');
          if (passMatrixControls) passMatrixControls.classList.add('hidden');
        }
        updateDisplayLabels();
        updateCalculations();
      }
    }

    tabMonth.addEventListener('click', () => switchTopTab('month'));
    tabYear.addEventListener('click', () => switchTopTab('year'));
    tabPlanner.addEventListener('click', () => switchTopTab('planner'));

    // Planner Controls Event Listeners
    plannerStartDate.addEventListener('change', () => {
      if (plannerStartDate.value) {
        state.plannerStartDate = plannerStartDate.value;
        const [y, m, d] = state.plannerStartDate.split('-').map(Number);
        state.plannerCalYear = y;
        state.plannerCalMonth = m;
        // 如果手头余卡到期日早于新的开始日期，自动顺延15天方便用户输入
        if (state.plannerExistingExpiry < state.plannerStartDate) {
          const dt = new Date(y, m - 1, d + 15);
          const ny = dt.getFullYear();
          const nm = String(dt.getMonth() + 1).padStart(2, '0');
          const nd = String(dt.getDate()).padStart(2, '0');
          const nextExp = `${ny}-${nm}-${nd}`;
          state.plannerExistingExpiry = nextExp;
          plannerExistingExpiry.value = nextExp;
        }
        updatePlanner();
      }
    });

    plannerBtnToday.addEventListener('click', () => {
      const now = new Date();
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, '0');
      const d = String(now.getDate()).padStart(2, '0');
      const todayStr = `${y}-${m}-${d}`;
      plannerStartDate.value = todayStr;
      state.plannerStartDate = todayStr;
      state.plannerCalYear = y;
      state.plannerCalMonth = now.getMonth() + 1;
      updatePlanner();
    });

    plannerWorkPattern.addEventListener('change', () => {
      state.plannerWorkPattern = plannerWorkPattern.value;
      updatePlanner();
    });

    plannerHasExisting.addEventListener('change', () => {
      state.plannerHasExisting = plannerHasExisting.checked;
      if (state.plannerHasExisting) {
        plannerExistingBox.classList.remove('hidden');
      } else {
        plannerExistingBox.classList.add('hidden');
      }
      updatePlanner();
    });

    plannerExistingTrips.addEventListener('input', () => {
      state.plannerExistingTrips = Math.max(0, parseInt(plannerExistingTrips.value, 10) || 0);
      updatePlanner();
    });

    plannerExistingExpiry.addEventListener('change', () => {
      if (plannerExistingExpiry.value) {
        state.plannerExistingExpiry = plannerExistingExpiry.value;
        updatePlanner();
      }
    });

    calPrevMonthBtn.addEventListener('click', () => {
      state.plannerCalMonth--;
      if (state.plannerCalMonth < 1) {
        state.plannerCalMonth = 12;
        state.plannerCalYear--;
      }
      renderPlannerCalendar();
    });

    calNextMonthBtn.addEventListener('click', () => {
      state.plannerCalMonth++;
      if (state.plannerCalMonth > 12) {
        state.plannerCalMonth = 1;
        state.plannerCalYear++;
      }
      renderPlannerCalendar();
    });

    plannerResetOverridesBtn.addEventListener('click', () => {
      state.plannerOverrides = {};
      updatePlanner();
    });

    plannerCopyBtn.addEventListener('click', copyPlannerSchedule);
    plannerIcsBtn.addEventListener('click', downloadPlannerICS);

    // Collapsible UI toggles
    toggleCommuteBtn.addEventListener('click', () => {
      const isHidden = commuteSettingsBody.classList.toggle('hidden');
      toggleCommuteIcon.textContent = isHidden ? '▼' : '▲';
    });

    togglePassListBtn.addEventListener('click', () => {
      const isHidden = passListWrapper.classList.toggle('hidden');
      togglePassListBtn.textContent = isHidden ? '4档套餐明细 ▼' : '收起套餐明细 ▲';
    });

    togglePlannerCalBtn.addEventListener('click', () => {
      const isHidden = plannerCalBody.classList.toggle('hidden');
      togglePlannerCalIcon.textContent = isHidden ? '展开 ▼' : '收起 ▲';
    });

    togglePlannerConfigBtn.addEventListener('click', () => {
      const isHidden = plannerConfigBody.classList.toggle('hidden');
      togglePlannerConfigIcon.textContent = isHidden ? '修改条件 ▼' : '收起 ▲';
    });

    // Modals & Share Buttons (moved from index.html inline script)
    const rulesModal = document.getElementById('rules-modal');
    document.getElementById('open-rules-modal').addEventListener('click', () => rulesModal.classList.remove('hidden'));
    document.getElementById('close-rules-modal').addEventListener('click', () => rulesModal.classList.add('hidden'));
    rulesModal.addEventListener('click', e => { if (e.target === rulesModal) rulesModal.classList.add('hidden'); });

    const posterModal = document.getElementById('poster-modal');
    document.getElementById('close-poster-btn').addEventListener('click', () => posterModal.classList.add('hidden'));
    posterModal.addEventListener('click', e => { if (e.target === posterModal) posterModal.classList.add('hidden'); });

    document.getElementById('share-card-btn').addEventListener('click', () => {
      document.getElementById('poster-stations').textContent = `${state.startStation} ⇄ ${state.endStation}`;
      document.getElementById('poster-route-detail').textContent = `${distanceBadge.textContent} · ${stopsBadge.textContent} · ${totalTripsBadge.textContent}`;
      document.getElementById('poster-old').textContent = oldCostEl.textContent;
      document.getElementById('poster-new').textContent = newCostEl.textContent;
      document.getElementById('poster-pass-name').textContent = bestPassDesc.textContent.replace('方案三：', '');
      document.getElementById('poster-pass-cost').textContent = bestPassCostEl.textContent;
      document.getElementById('poster-pass-saving').textContent = `${passSavingTag.textContent} (相比原先 ${passVsOldDiffEl.textContent})`;

      const bestBanner = document.querySelector('#pass-recommendation h4');
      if (bestBanner) {
        document.getElementById('poster-recommend').textContent = bestBanner.textContent;
      }
      posterModal.classList.remove('hidden');
    });

    document.getElementById('copy-summary-btn').addEventListener('click', () => {
      const text = `【上海地铁2026调价通勤成本全维对比】\n路线：${state.startStation} ⇄ ${state.endStation} (${distanceBadge.textContent})\n1. 调价前开销：${oldCostEl.textContent}\n2. 新直接刷码：${newCostEl.textContent} (变动 ${diffCostEl.textContent}，${diffPercentEl.textContent})\n3. 最优购票策略：${bestPassDesc.textContent} ➔ 支出降至 ${bestPassCostEl.textContent}\n★ 对冲效果：${passSavingTag.textContent}，相比原先仅变动 ${passVsOldDiffEl.textContent}！\n\n数据仅供参考，可在测算器中查看完整路线与票价分析。`;
      navigator.clipboard.writeText(text).then(() => {
        alert('测算结论已复制到剪贴板，包含计次票对冲对比，可直接粘贴分享！');
      }).catch(() => {
        alert(text);
      });
    });

    // Month selector pills
    monthPillBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        monthPillBtns.forEach(b => {
          b.classList.remove('bg-red-600', 'text-white', 'border-red-600', 'shadow-sm');
          const bm = b.getAttribute('data-month');
          if (bm === '2' || bm === '10') {
            b.classList.add('bg-amber-50', 'text-amber-900', 'border-amber-300');
          } else {
            b.classList.add('bg-slate-50', 'text-slate-700', 'border-slate-200');
          }
        });
        btn.classList.remove('bg-slate-50', 'text-slate-700', 'border-slate-200', 'bg-amber-50', 'text-amber-900', 'border-amber-300');
        btn.classList.add('bg-red-600', 'text-white', 'border-red-600', 'shadow-sm');

        const m = parseInt(btn.getAttribute('data-month'), 10);
        state.selectedMonth = m;
        const profile = calc.MONTH_PROFILES[m];
        if (m > 0 && profile) {
          state.workDays = profile.defaultDays;
          workdaysInput.value = profile.defaultDays;
        } else {
          state.workDays = 22;
          workdaysInput.value = 22;
        }
        updateDisplayLabels();
        updateCalculations();
      });
    });

    // Toggle 12-Month Table
    toggle12mTableBtn.addEventListener('click', () => {
      const isHidden = twelveMonthsTableWrapper.classList.toggle('hidden');
      toggleTableIcon.textContent = isHidden ? '▼' : '▲';
    });

    // Toggle Manual Override
    toggleOverrideBtn.addEventListener('click', () => {
      state.manualOverride = !state.manualOverride;
      if (state.manualOverride) {
        overridePanel.classList.remove('hidden');
        toggleOverrideBtn.textContent = '收起手动微调';
        manualDistInput.value = state.distance;
        manualOldFareInput.value = state.oldSingleFare;
        manualNewFareInput.value = state.newSingleFare;
      } else {
        overridePanel.classList.add('hidden');
        toggleOverrideBtn.textContent = '手动微调里程/票价';
        updateRouteAndCalculate();
      }
    });

    manualDistInput.addEventListener('input', () => {
      const d = parseFloat(manualDistInput.value) || 0;
      state.distance = d;
      state.oldSingleFare = calc.calcOldFare(d);
      state.newSingleFare = calc.calcNewFare(d);
      manualOldFareInput.value = state.oldSingleFare;
      manualNewFareInput.value = state.newSingleFare;
      updateCalculations();
    });

    manualOldFareInput.addEventListener('input', () => {
      state.oldSingleFare = parseFloat(manualOldFareInput.value) || 0;
      updateCalculations();
    });

    manualNewFareInput.addEventListener('input', () => {
      state.newSingleFare = parseFloat(manualNewFareInput.value) || 0;
      updateCalculations();
    });
  }

  function updateDisplayLabels() {
    const isMonth = state.activeTab === 'month';
    const m = state.selectedMonth;
    const mName = (isMonth && m > 0) ? `${m}月` : '常规月';
    periodLabel1.textContent = isMonth ? `调价前${mName}支出` : '调价前年总支出 (含法定假)';
    periodLabel2.textContent = isMonth ? `新直接刷码${mName}` : '新直接刷码年总 (含法定假)';
    periodLabel3.textContent = isMonth ? `选最优方案 (${mName})` : '全年最优滚动方案支出';
  }

  // Update Route and recalculate
  function updateRouteAndCalculate() {
    if (!state.manualOverride) {
      const route = calc.findShortestPath(state.startStation, state.endStation, data);
      state.routeInfo = route;

      if (route) {
        state.distance = route.distance;
        state.oldSingleFare = calc.calcOldFare(route.distance);
        state.newSingleFare = calc.calcNewFare(route.distance);

        distanceBadge.textContent = `${route.distance} 公里`;
        stopsBadge.textContent = `${route.path.length} 站`;
        if (route.transfers > 0) {
          stopsBadge.textContent += ` (换乘${route.transfers}次)`;
        }

        linePills.innerHTML = route.lines.map(l => 
          `<span class="px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-800">${l}</span>`
        ).join('');
      } else {
        distanceBadge.textContent = `未知距离`;
        stopsBadge.textContent = `-`;
        linePills.innerHTML = `<span class="text-xs text-amber-600">未找到直连路径，可手动输入距离</span>`;
      }
    }

    updateCalculations();
  }

  // Update Calculations and UI
  function updateCalculations() {
    if (commuteSummaryLine) {
      commuteSummaryLine.textContent = `每月${state.workDays}天 · ${state.tripsPerDay}趟/天 · 周末${state.weekendTrips}趟`;
    }
    // 运行含法定节假日与周末出行的综合精算模型
    const model = calc.calcHolidayAndAnnualModel(
      state.oldSingleFare,
      state.newSingleFare,
      state.workDays,
      state.tripsPerDay,
      state.weekendTrips
    );

    const isMonth = state.activeTab === 'month';
    const regPass = model.regular.passEval;
    const hol = model.holiday;

    // Single Fare UI
    singleOldFareEl.textContent = `¥${state.oldSingleFare}`;
    singleNewFareEl.textContent = `¥${state.newSingleFare}`;
    const singleDiff = state.newSingleFare - state.oldSingleFare;
    singleDiffFareEl.textContent = singleDiff > 0 ? `+¥${singleDiff}` : (singleDiff === 0 ? '持平' : `¥${singleDiff}`);
    singleDiffFareEl.className = `text-xs px-2 py-0.5 rounded-full font-semibold ${
      singleDiff > 0 ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
    }`;

    // Display numbers according to Month vs Year
    let oldDisplayCost = 0;
    let newDisplayCost = 0;
    let passDisplayCost = 0;
    let diffDisplayCost = 0;
    let diffPercent = 0;
    let passDiffVsOld = 0;
    let passSavingVsDirect = 0;
    let activePassEval = regPass;
    let activeTrips = 0;

    let annualMeta = null;
    if (isMonth) {
      if (state.selectedMonth > 0) {
        // Specific month selected (1~12)
        const profile = calc.MONTH_PROFILES[state.selectedMonth];
        const monthTrips = state.workDays * state.tripsPerDay + state.weekendTrips;
        activeTrips = monthTrips;
        const monthOld = calc.calcMonthlyCost(state.oldSingleFare, monthTrips, 70, 0.9);
        const monthNewDirect = calc.calcMonthlyCost(state.newSingleFare, monthTrips, 90, 0.9);
        const monthPassEval = calc.evaluatePassOptions(state.newSingleFare, monthTrips, monthNewDirect.total, monthOld.total);
        activePassEval = monthPassEval;

        oldDisplayCost = monthOld.total;
        newDisplayCost = monthNewDirect.total;
        passDisplayCost = monthPassEval.bestOption.monthlyCost;
        diffDisplayCost = Math.round((newDisplayCost - oldDisplayCost) * 10) / 10;
        diffPercent = oldDisplayCost > 0 ? Math.round(((newDisplayCost - oldDisplayCost) / oldDisplayCost) * 1000) / 10 : 0;
        passDiffVsOld = monthPassEval.bestOption.diffVsOldMonth;
        passSavingVsDirect = monthPassEval.bestOption.savingVsDirectMonth;

        totalTripsBadge.textContent = `${profile.shortName} 实计约 ${state.workDays} 工作日 · 共 ${monthTrips} 趟出行 (含额外/周末 ${state.weekendTrips} 趟)`;

        // Update Month Banner
        currentMonthTag.textContent = `${profile.month}月(${profile.tag}) · ${state.workDays}天`;
        if (profile.isMajorHoliday) {
          currentMonthTag.className = 'text-[11px] bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded-full';
          monthDescText.innerHTML = `🏮 <strong>${profile.name}</strong>：${profile.desc}，按法定扣减实计工作日 <strong>${state.workDays} 天</strong>`;
          monthDaysHint.textContent = `共 ${monthTrips} 趟出行 (长假计次票注意避坑！)`;
        } else {
          currentMonthTag.className = 'text-[11px] bg-blue-100 text-blue-800 font-semibold px-2 py-0.5 rounded-full';
          monthDescText.innerHTML = `📅 <strong>${profile.name}</strong>：${profile.desc}，出勤约 <strong>${state.workDays} 天</strong>`;
          monthDaysHint.textContent = `共 ${monthTrips} 趟出行`;
        }
      } else {
        // Regular month baseline
        activeTrips = model.regular.trips;
        activePassEval = regPass;
        oldDisplayCost = model.regular.oldCost;
        newDisplayCost = model.regular.newDirectCost;
        passDisplayCost = regPass.bestOption.monthlyCost;
        diffDisplayCost = Math.round((newDisplayCost - oldDisplayCost) * 10) / 10;
        diffPercent = oldDisplayCost > 0 ? Math.round(((newDisplayCost - oldDisplayCost) / oldDisplayCost) * 1000) / 10 : 0;
        passDiffVsOld = regPass.bestOption.diffVsOldMonth;
        passSavingVsDirect = regPass.bestOption.savingVsDirectMonth;

        totalTripsBadge.textContent = `${model.regular.trips} 趟/常规月 (含周末/额外 ${state.weekendTrips} 趟)`;

        // Update Month Banner
        currentMonthTag.textContent = `常规基准月 (${state.workDays}天)`;
        currentMonthTag.className = 'text-[11px] bg-red-100 text-red-700 font-semibold px-2 py-0.5 rounded-full';
        monthDescText.innerHTML = `📅 当前选择：<strong>常规基准月</strong>（${state.workDays}个工作日，双休无特殊长假）`;
        monthDaysHint.textContent = `共 ${model.regular.trips} 趟通勤`;
      }
    } else {
      // Annual mode: 直接使用 31天滚动跨月动态规划引擎（与「买卡排期」100% 口径统一）
      const annualSchedule = calc.solveOptimalPassSchedule({
        oldSingleFare: state.oldSingleFare,
        newSingleFare: state.newSingleFare,
        startDateStr: state.plannerStartDate || '2026-12-01',
        numDays: 365,
        workPattern: state.workDays >= 26 ? 'single' : 'double',
        tripsPerDay: state.tripsPerDay,
        weekendTripsPerMonth: state.weekendTrips
      });
      const aSum = annualSchedule.summary;
      const usesPassInYear = annualSchedule.schedule.some(s => s.isPass);

      activeTrips = aSum.totalRides;
      activePassEval = {
        ...regPass,
        isPassRecommended: usesPassInYear
      };
      oldDisplayCost = aSum.oldAnnualTotalCost;
      newDisplayCost = aSum.directScanTotalCost;
      passDisplayCost = aSum.totalCost;
      diffDisplayCost = Math.round((newDisplayCost - oldDisplayCost) * 10) / 10;
      diffPercent = oldDisplayCost > 0 ? Math.round(((newDisplayCost - oldDisplayCost) / oldDisplayCost) * 1000) / 10 : 0;
      passDiffVsOld = Math.round((passDisplayCost - oldDisplayCost) * 10) / 10;
      passSavingVsDirect = aSum.savingVsDirect;
      annualMeta = {
        totalCost: passDisplayCost,
        savingVsDirect: passSavingVsDirect,
        diffVsOld: passDiffVsOld
      };

      totalTripsBadge.textContent = `全年实计 ${aSum.annualWorkdays} 工作日 · 共 ${aSum.totalRides} 趟 (含法定节假调休)`;
    }

    const isPassRec = activePassEval.isPassRecommended;

    oldCostEl.textContent = `¥${oldDisplayCost.toFixed(1)}`;
    newCostEl.textContent = `¥${newDisplayCost.toFixed(1)}`;

    if (diffDisplayCost > 0) {
      diffCostEl.textContent = `+¥${diffDisplayCost.toFixed(1)}`;
      diffCostEl.className = 'text-slate-600 font-semibold';
      diffPercentEl.textContent = `涨幅 +${diffPercent}%`;
      diffPercentEl.className = 'text-[10px] text-slate-500 bg-slate-200/70 px-1.5 py-0.5 rounded';
    } else if (diffDisplayCost === 0) {
      diffCostEl.textContent = `¥0.0`;
      diffCostEl.className = 'text-slate-600 font-semibold';
      diffPercentEl.textContent = `持平 0%`;
      diffPercentEl.className = 'text-[10px] text-slate-500 bg-slate-200/70 px-1.5 py-0.5 rounded';
    } else {
      diffCostEl.textContent = `-¥${Math.abs(diffDisplayCost).toFixed(1)}`;
      diffCostEl.className = 'text-slate-600 font-semibold';
      diffPercentEl.textContent = `降幅 ${diffPercent}%`;
      diffPercentEl.className = 'text-[10px] text-slate-500 bg-slate-200/70 px-1.5 py-0.5 rounded';
    }

    // Best Pass Scenario Metrics
    if (isPassRec) {
      bestPassCostEl.textContent = `¥${passDisplayCost.toFixed(1)}`;
      bestPassBadge.textContent = '👑 最省方案';
      bestPassBadge.className = 'text-[10px] bg-amber-500 text-white font-bold px-1.5 py-0.5 rounded shadow-xs';
      bestPassDesc.textContent = isMonth 
        ? `方案一：购买【${activePassEval.bestOption.name}】`
        : `方案一：滚动31天跨月最优排期`;

      const sign = passDiffVsOld > 0 ? '+¥' : (passDiffVsOld === 0 ? '¥' : '-¥');
      passVsOldDiffEl.textContent = `${sign}${Math.abs(passDiffVsOld).toFixed(1)}`;
      passSavingTag.textContent = `比刷码省 ¥${passSavingVsDirect.toFixed(1)}`;

      if (diffDisplayCost > 0) {
        const offsetPercent = Math.min(100, Math.round((passSavingVsDirect / diffDisplayCost) * 1000) / 10);
        if (passDiffVsOld <= 0) {
          passOffsetPercent.textContent = '(比调价前还省)';
          passVsOldDiffEl.className = 'text-emerald-700 font-semibold';
        } else {
          passOffsetPercent.textContent = `(抹平 ${offsetPercent}% 涨幅)`;
          passVsOldDiffEl.className = 'text-slate-600 font-semibold';
        }
      } else {
        passOffsetPercent.textContent = '(最优水平)';
        passVsOldDiffEl.className = 'text-slate-600 font-semibold';
      }

      barPassLabel.textContent = isMonth ? `① 购买【${activePassEval.bestOption.name}】(推荐最省)` : `① 滚动31天跨月最优方案 (详见买卡排期)`;
      barPassVal.textContent = `¥${passDisplayCost.toFixed(1)}`;
    } else {
      passDisplayCost = newDisplayCost;
      bestPassCostEl.textContent = `¥${passDisplayCost.toFixed(1)}`;
      bestPassBadge.textContent = '常规刷码';
      bestPassBadge.className = 'text-[10px] bg-blue-500 text-white font-bold px-1.5 py-0.5 rounded shadow-xs';
      bestPassDesc.textContent = (isMonth && (state.selectedMonth === 2 || state.selectedMonth === 10)) 
        ? '长假乘车次数少，直接刷码避开计次票浪费' 
        : '短途单价低，直接刷码即最省';

      passVsOldDiffEl.textContent = diffDisplayCost > 0 ? `+¥${diffDisplayCost.toFixed(1)}` : `¥${diffDisplayCost.toFixed(1)}`;
      passVsOldDiffEl.className = 'text-slate-600 font-semibold';
      passSavingTag.textContent = '无需买次卡';
      passOffsetPercent.textContent = (isMonth && (state.selectedMonth === 2 || state.selectedMonth === 10))
        ? '(长假买次卡易浪费)'
        : '(直接刷码更划算)';

      barPassLabel.textContent = '① 计次票方案 (直接刷码更划算)';
      barPassVal.textContent = '无需购买';
    }

    // Visual Comparison Bar (3 Bars)
    const maxVal = Math.max(oldDisplayCost, newDisplayCost, passDisplayCost, 1);
    barOld.style.width = `${Math.min(100, (oldDisplayCost / maxVal) * 100)}%`;
    barNew.style.width = `${Math.min(100, (newDisplayCost / maxVal) * 100)}%`;
    barPass.style.width = isPassRec ? `${Math.min(100, (passDisplayCost / maxVal) * 100)}%` : '0%';
    barOldVal.textContent = `¥${oldDisplayCost.toFixed(1)}`;
    barNewVal.textContent = `¥${newDisplayCost.toFixed(1)}`;

    // Perception Text with Holiday Insight
    if (diffDisplayCost > 0) {
      const coffees = Math.round(diffDisplayCost / 15);
      const savedCoffees = Math.round(passSavingVsDirect / 15);
      
      let annualMeta = null;
    if (isMonth) {
        const mTitle = state.selectedMonth > 0 ? calc.MONTH_PROFILES[state.selectedMonth].name : '常规月份';
        perceptionText.innerHTML = `
          <div>
            <div>💡 <strong>${mTitle}影响</strong>：直接刷码本月将增加支出 <strong class="text-red-700 font-bold">¥${diffDisplayCost.toFixed(1)}</strong>。</div>
            ${isPassRec ? `<div class="mt-1 text-emerald-800 font-medium">🎯 <strong>最优对冲</strong>：选用【${activePassEval.bestOption.name}】，月支出降至 <strong class="text-amber-700 font-bold">¥${passDisplayCost.toFixed(1)}</strong>（比直接刷码立省 <strong class="text-emerald-700 font-bold">¥${passSavingVsDirect.toFixed(1)}</strong>，相比调价前仅多花 ¥${passDiffVsOld.toFixed(1)}）！</div>` : `<div class="mt-1 text-blue-800 font-medium">💡 您的单程票价低或出勤天数较少，直接刷码享受满90打9折即可。</div>`}
          </div>
        `;
      } else {
        perceptionText.innerHTML = `
          <div>
            <div>💡 <strong>按真实日历与法定节假日核算</strong>：直接刷码年总支出 <strong class="text-red-700 font-bold">¥${newDisplayCost.toFixed(1)}</strong>，比调价前多花 <strong class="text-red-700 font-bold">¥${diffDisplayCost.toFixed(1)}</strong>（相当于少喝 ${coffees} 杯瑞幸咖啡）。</div>
            ${isPassRec ? `<div class="mt-1.5 text-emerald-800 font-medium">🎯 <strong>滚动31天跨月最优策略（激活日+之后30天，自动跨月/避开假期）</strong>：全年支出降至 <strong class="text-amber-700 font-bold">¥${passDisplayCost.toFixed(1)}</strong>，相比无脑直接刷码<strong>全年立省 ¥${passSavingVsDirect.toFixed(1)}</strong>（省下 ${savedCoffees} 杯咖啡钱）！相比调价前全年总差额降至 <strong class="text-slate-800 font-bold">¥${passDiffVsOld.toFixed(1)}</strong>！</div>` : `<div class="mt-1.5 text-blue-800 font-medium">💡 全年直接刷码享受满90打9折最划算，无长假计次票作废风险。</div>`}
          </div>
        `;
      }
    } else {
      perceptionText.innerHTML = `💡 恭喜！新规则下您的通勤单程票价保持不变，无论按月还是按年计算支出均无增加。`;
    }

    // Update Holiday Pitfall Card (仅在选择 2月 或 10月 时显示)
    const isHolidayMonthSelected = isMonth && (state.selectedMonth === 2 || state.selectedMonth === 10);
    if (holidayPitfallCard) {
      holidayPitfallCard.classList.toggle('hidden', !isHolidayMonthSelected);
    }
    if (isHolidayMonthSelected) {
      const monthLabel = state.selectedMonth === 2 ? '2月（春节长假）' : '10月（国庆长假）';
      if (holidayPitfallTitle) {
        holidayPitfallTitle.textContent = `节假日避坑精算（${monthLabel}）`;
      }
      if (regPass.isPassRecommended) {
        const wasted = Math.max(0, regPass.bestOption.trips - hol.trips);
        if (wasted > 0) {
          const unitP = regPass.bestOption.unitPrice || regPass.bestOption.unitCost || (regPass.bestOption.monthlyCost / regPass.bestOption.trips);
          holidayPitfallDesc.innerHTML = `${monthLabel}包含长假，出勤仅约 <strong>${hol.workdays} 天</strong>（乘车共约 <strong>${hol.trips} 趟</strong>）。计次票自激活日及之后30天（共31天）有效，若本月依然盲目续费【${regPass.bestOption.name}】，将有 <strong>${wasted} 趟强制作废</strong>（损失约 ¥${(wasted * unitP).toFixed(1)}）！`;
          if (hol.passEval.isPassRecommended && hol.passEval.bestOption.id !== regPass.bestOption.id) {
            holidayAdviceText.textContent = `🎯 避坑策略：本月建议降档购买【${hol.passEval.bestOption.name}】（两长假月共避坑省 ¥${(hol.holidayWasteSaving * 2).toFixed(1)}）！`;
          } else {
            holidayAdviceText.textContent = `🎯 避坑策略：本月停买计次票改直接刷码（两长假月共避坑省 ¥${(hol.holidayWasteSaving * 2).toFixed(1)}）！`;
          }
          holidaySaveEstimate.textContent = `两长假月共省 ¥${(hol.holidayWasteSaving * 2).toFixed(1)}`;
        } else {
          holidayPitfallDesc.innerHTML = `${monthLabel}上班减少，但因您有每月 <strong>${state.weekendTrips} 趟</strong> 周末出行，本月仍能基本用完【${regPass.bestOption.name}】。`;
          holidayAdviceText.textContent = `💡 本月可继续保留当前计次票方案。`;
          holidaySaveEstimate.textContent = `次数利用饱满`;
        }
      } else {
        holidayPitfallDesc.innerHTML = `您的单程票价低（¥${state.newSingleFare}），无论正常月份还是${monthLabel}均推荐【直接刷码】，完全无须担忧长假计次票过期作废！`;
        holidayAdviceText.textContent = `💡 全年直接刷码享受满90打9折，最稳妥省心。`;
        holidaySaveEstimate.textContent = `无过期浪费风险`;
      }
    }

    // Render Pass Recommendations Banner & Table
    renderPassEvaluation(activePassEval, annualMeta);

    // Render 12-Month Table
    render12MonthsTable();

    // Keep Planner updated if active (or update fare badge)
    if (plannerFareBadge) {
      plannerFareBadge.textContent = `¥${state.newSingleFare}`;
    }
    if (state.activeTab === 'planner') {
      updatePlanner();
    }
  }

  // Render 12-Month Detailed Table
  function render12MonthsTable() {
    const breakdown = calc.calc12MonthsBreakdown(
      state.oldSingleFare,
      state.newSingleFare,
      state.tripsPerDay,
      state.weekendTrips
    );

    twelveMonthsTbody.innerHTML = breakdown.map(item => {
      const isSelected = state.selectedMonth === item.month;
      const isHoliday = item.isMajorHoliday;
      const bestOpt = item.bestOption;
      const isRec = item.isPassRecommended;

      return `
        <tr class="cursor-pointer transition-colors ${isSelected ? 'bg-red-50 font-semibold' : (isHoliday ? 'bg-amber-50/50 hover:bg-amber-100/50' : 'hover:bg-slate-50')}" data-month="${item.month}">
          <td class="p-2 border-b border-slate-100">
            <div class="flex items-center gap-1">
              <span class="${isSelected ? 'text-red-700 font-bold' : (isHoliday ? 'text-amber-800 font-bold' : 'text-slate-800')}">${item.shortName}</span>
              ${item.tag ? `<span class="text-[10px] px-1 py-0.2 rounded font-medium ${isHoliday ? 'bg-amber-200 text-amber-900' : 'bg-slate-100 text-slate-600'}">${item.tag}</span>` : ''}
              ${isSelected ? `<span class="text-[10px] bg-red-600 text-white font-bold px-1 rounded">当前</span>` : ''}
            </div>
            <div class="text-[10px] text-slate-400">${item.desc}</div>
          </td>
          <td class="p-2 border-b border-slate-100 text-slate-600">
            <div>${item.workdays}天</div>
            <div class="text-[10px] text-slate-400">${item.trips}趟</div>
          </td>
          <td class="p-2 border-b border-slate-100 text-slate-600">
            ¥${item.oldCost.toFixed(1)}
          </td>
          <td class="p-2 border-b border-slate-100 font-medium ${item.directDiffVsOld > 0 ? 'text-red-600' : 'text-slate-700'}">
            <div>¥${item.newDirectCost.toFixed(1)}</div>
            <div class="text-[10px] ${item.directDiffVsOld > 0 ? 'text-red-500' : 'text-emerald-600'}">
              ${item.directDiffVsOld > 0 ? `+¥${item.directDiffVsOld.toFixed(1)}` : '持平'}
            </div>
          </td>
          <td class="p-2 border-b border-slate-100">
            <span class="inline-block text-[11px] px-2 py-0.5 rounded-full font-medium ${isRec ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-blue-100 text-blue-800'}">
              ${isRec ? ('👑 ' + bestOpt.name) : '📱 直接刷码'}
            </span>
          </td>
          <td class="p-2 border-b border-slate-100 font-bold text-amber-700">
            ¥${item.bestPassCost.toFixed(1)}
          </td>
          <td class="p-2 border-b border-slate-100 font-semibold ${item.bestPassSaving > 0 ? 'text-emerald-600' : 'text-slate-400'}">
            ${item.bestPassSaving > 0 ? `省 ¥${item.bestPassSaving.toFixed(1)}` : '-'}
          </td>
        </tr>
      `;
    }).join('');

    // Attach click listeners on table rows to switch month
    twelveMonthsTbody.querySelectorAll('tr').forEach(row => {
      row.addEventListener('click', () => {
        const m = parseInt(row.getAttribute('data-month'), 10);
        const targetBtn = Array.from(monthPillBtns).find(btn => btn.getAttribute('data-month') === String(m));
        if (targetBtn) {
          targetBtn.click();
        }
      });
    });

    // Render Mobile Card List (< 640px)
    if (twelveMonthsMobileList) {
      twelveMonthsMobileList.innerHTML = breakdown.map(item => {
        const isSelected = state.selectedMonth === item.month;
        const isHoliday = item.isMajorHoliday;
        const bestOpt = item.bestOption;
        const isRec = item.isPassRecommended;
        const rowBg = isSelected ? 'bg-red-50/80' : (isHoliday ? 'bg-amber-50/50' : 'bg-white');

        return `
          <div class="p-3 space-y-1.5 cursor-pointer transition-colors ${rowBg}" data-month="${item.month}">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="text-xs font-bold ${isSelected ? 'text-red-700' : (isHoliday ? 'text-amber-800' : 'text-slate-800')} whitespace-nowrap">${item.shortName}</span>
                ${item.tag ? `<span class="text-[10px] px-1.5 py-0.2 rounded font-medium whitespace-nowrap ${isHoliday ? 'bg-amber-200 text-amber-900' : 'bg-slate-100 text-slate-600'}">${item.tag}</span>` : ''}
                <span class="text-[11px] text-slate-400 whitespace-nowrap">${item.workdays}天/${item.trips}趟</span>
              </div>
              <span class="inline-block text-[11px] px-2 py-0.5 rounded-full font-semibold whitespace-nowrap shrink-0 ${isRec ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-blue-100 text-blue-800'}">
                ${isRec ? ('👑 ' + bestOpt.name) : '📱 直接刷码'}
              </span>
            </div>
            <div class="flex items-center justify-between text-[11px]">
              <span class="text-slate-500">
                原¥${item.oldCost.toFixed(0)} <span class="text-slate-300">➔</span> 刷码<span class="text-red-600 font-semibold">¥${item.newDirectCost.toFixed(1)}</span>
              </span>
              <span class="font-bold text-amber-700">
                用后 ¥${item.bestPassCost.toFixed(1)}
                ${item.bestPassSaving > 0 ? `<span class="text-emerald-600 ml-1">(省¥${item.bestPassSaving.toFixed(1)})</span>` : ''}
              </span>
            </div>
          </div>
        `;
      }).join('');

      twelveMonthsMobileList.querySelectorAll('[data-month]').forEach(card => {
        card.addEventListener('click', () => {
          const m = parseInt(card.getAttribute('data-month'), 10);
          const targetBtn = Array.from(monthPillBtns).find(btn => btn.getAttribute('data-month') === String(m));
          if (targetBtn) {
            targetBtn.click();
          }
        });
      });
    }
  }

  // Render Pass Recommendations
  function renderPassEvaluation(regPass, annualMeta = null) {
    const isMonth = state.activeTab === 'month';
    const { options, bestOption, isPassRecommended } = regPass;

    // Header recommendation banner
    if (isPassRecommended) {
      const displaySavingVal = isMonth
        ? bestOption.savingVsDirectMonth
        : (annualMeta ? annualMeta.savingVsDirect : bestOption.savingVsDirectYear);
      const displayTotalCost = isMonth
        ? bestOption.monthlyCost
        : (annualMeta ? annualMeta.totalCost : bestOption.yearlyCost);
      const diffVsOldVal = isMonth
        ? bestOption.diffVsOldMonth
        : (annualMeta ? annualMeta.diffVsOld : bestOption.diffVsOldMonth * 12);

      const displaySaving = isMonth ? `每月立省 ¥${displaySavingVal.toFixed(1)}` : `全年立省 ¥${displaySavingVal.toFixed(1)}`;
      const titleText = isMonth
        ? `智能推荐：买【${bestOption.name}】最省！`
        : `智能推荐：采用【滚动31天跨月买卡】最省！`;
      const oldHintHtml = diffVsOldVal <= 0
        ? `<span class="text-emerald-700 font-semibold ml-1">比调价前还省 ¥${Math.abs(diffVsOldVal).toFixed(1)}</span>`
        : `<span class="text-amber-800/70 ml-1">（相比调价前${isMonth ? '每月' : '全年'}多花 ¥${diffVsOldVal.toFixed(1)}）</span>`;

      passRecommendation.innerHTML = `
        <div class="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-3.5 sm:p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3 shadow-sm">
          <div class="flex items-start sm:items-center gap-2.5 sm:gap-3">
            <span class="text-2xl sm:text-3xl shrink-0">👑</span>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2 flex-wrap">
                <h4 class="font-bold text-amber-900 text-sm sm:text-lg">${titleText}</h4>
                <span class="px-2 py-0.5 bg-amber-500 text-white text-[11px] font-bold rounded-full whitespace-nowrap shrink-0">${displaySaving}</span>
              </div>
              <p class="text-xs sm:text-sm text-amber-900 mt-1">
                相比直接刷码，${isMonth ? `每月可省 <strong class="text-red-600 font-bold">¥${displaySavingVal.toFixed(1)}</strong>` : `全年可省 <strong class="text-red-600 font-bold">¥${displaySavingVal.toFixed(1)}</strong>`}！
                ${oldHintHtml}
              </p>
            </div>
          </div>
          <div class="w-full sm:w-auto flex sm:block items-center justify-between pt-2 sm:pt-0 border-t sm:border-t-0 border-amber-200/70 sm:text-right sm:self-center shrink-0">
            <div class="text-xs text-slate-500">${isMonth ? '该方案月支出' : '全年总支出'}</div>
            <div class="text-xl sm:text-2xl font-black text-amber-700">¥${displayTotalCost.toFixed(1)}</div>
          </div>
        </div>
      `;
    } else {
      passRecommendation.innerHTML = `
        <div class="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-center gap-3">
          <span class="text-2xl">📱</span>
          <div>
            <h4 class="font-bold text-blue-900 text-sm sm:text-base">智能建议：${isMonth ? '本月' : '全年'}【直接刷码/卡】最划算，无需买计次票</h4>
            <p class="text-xs text-blue-800 mt-0.5">
              您的单程票价较低（¥${state.newSingleFare}）或频次适中，计次票均摊单价（最低4.33元/次）并不划算，直接刷乘车码享受单月满90打9折最具性价比。
            </p>
          </div>
        </div>
      `;
    }

    // Pass Options Table / Grid
    passListEl.innerHTML = options.map(opt => {
      const isBest = opt.id === bestOption.id;
      const displayCost = isMonth ? opt.monthlyCost : opt.yearlyCost;
      const costLabel = isMonth ? '元/月' : '元/年';
      const savingVal = isMonth ? opt.savingVsDirectMonth : opt.savingVsDirectYear;
      
      let badgeHtml = '';
      if (isBest) {
        badgeHtml = `<span class="bg-amber-500 text-white text-[11px] font-bold px-2 py-0.5 rounded-full shadow-sm">👑 最省方案</span>`;
      } else if (!opt.isPass) {
        badgeHtml = `<span class="bg-slate-200 text-slate-700 text-[11px] px-2 py-0.5 rounded-full">常规刷码</span>`;
      }

      return `
        <div class="relative rounded-xl border ${isBest ? 'border-amber-400 bg-amber-50/50 ring-2 ring-amber-300' : 'border-slate-200 bg-white'} p-4 transition-all hover:shadow-md">
          <div class="flex justify-between items-start mb-2">
            <div>
              <div class="flex items-center gap-2">
                <span class="font-bold text-slate-800 text-sm sm:text-base">${opt.name}</span>
                ${badgeHtml}
              </div>
              <div class="text-xs text-slate-500 mt-0.5">${opt.desc}</div>
            </div>
            <div class="text-right">
              <span class="text-xl sm:text-2xl font-black ${isBest ? 'text-amber-700' : 'text-slate-800'}">¥${displayCost.toFixed(1)}</span>
              <span class="text-xs text-slate-500"> ${costLabel}</span>
            </div>
          </div>

          <div class="pt-2 border-t border-slate-100 flex flex-wrap justify-between items-center text-xs text-slate-600 gap-2">
            <div>${opt.remark || '单趟折合 ¥' + opt.unitPrice}</div>
            <div>
              ${savingVal > 0 
                ? `<span class="text-emerald-600 font-semibold">比常规刷码省 ¥${savingVal.toFixed(1)}</span>`
                : (savingVal < 0 ? `<span class="text-red-500">比常规刷码多花 ¥${Math.abs(savingVal).toFixed(1)}</span>` : '<span class="text-slate-400">基准支出</span>')
              }
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  // =========================================================================
  // 最佳买卡时机排期模块 (滚动30天动态规划 + 交互式微调日历)
  // =========================================================================
  function updatePlanner() {
    if (plannerFareBadge) {
      plannerFareBadge.textContent = `¥${state.newSingleFare}`;
    }
    if (plannerConfigSummary) {
      const patternNames = { double: '标准双休', alt: '大小周', single: '单休' };
      const sParts = state.plannerStartDate.split('-');
      const sShort = `${parseInt(sParts[1], 10)}.${parseInt(sParts[2], 10)}起`;
      const existText = state.plannerHasExisting ? `已有余卡(${state.plannerExistingTrips}次)` : '无余卡';
      plannerConfigSummary.textContent = `${sShort} · ${patternNames[state.plannerWorkPattern] || '标准双休'} · ${existText}`;
    }

    const existingPass = state.plannerHasExisting
      ? { remainingTrips: state.plannerExistingTrips, expiryDateStr: state.plannerExistingExpiry }
      : null;

    const result = calc.solveOptimalPassSchedule({
      oldSingleFare: state.oldSingleFare,
      newSingleFare: state.newSingleFare,
      startDateStr: state.plannerStartDate,
      numDays: 365,
      workPattern: state.plannerWorkPattern,
      tripsPerDay: state.tripsPerDay,
      weekendTripsPerMonth: state.weekendTrips,
      customOverrides: state.plannerOverrides,
      existingPass
    });

    state.plannerLastResult = result;
    const { schedule, summary, existingPassSummary } = result;

    // 1. 更新顶部行动指令卡片
    if (existingPassSummary) {
      if (existingPassSummary.isExpiredBeforeStart) {
        plannerExistingNote.textContent = `⚠️ 注意：当前次卡到期日 (${existingPassSummary.expiryDateStr}) 早于开始规划日期 (${state.plannerStartDate})，已按过期处理！`;
        plannerExistingNote.className = 'text-[11px] text-red-600 font-bold';
      } else if (existingPassSummary.usedCount > 0 && existingPassSummary.lastUsedRide) {
        const lastD = existingPassSummary.lastUsedRide.dateStr.slice(5).replace('-', '.').replace(/^0/, '').replace(/\.0/, '.');
        const wasteText = existingPassSummary.remainingWasted > 0 ? `，另有 ${existingPassSummary.remainingWasted} 次将过期` : '';
        plannerExistingNote.textContent = `手头次卡预计用至 ${lastD}（已抵扣 ${existingPassSummary.usedCount} 次${wasteText}）`;
        plannerExistingNote.className = 'text-[11px] text-emerald-700 font-bold';
      } else {
        plannerExistingNote.textContent = '当前余卡在规划期内无可用次数';
        plannerExistingNote.className = 'text-[11px] text-amber-800 font-medium';
      }
    } else {
      plannerExistingNote.textContent = '';
    }

    const first = summary.firstAction;
    if (first) {
      if (first.isPass) {
        plannerHeroTitle.textContent = `建议 ${first.buyDisplay} 买【${first.passName} · ¥${first.cost}】`;
        plannerHeroDesc.textContent = `有效期至 ${first.expiryDisplay}，覆盖 ${first.workdays} 个工作日（共 ${first.coveredTrips} 趟）。${first.remark && first.remark !== '完整覆盖本周期通勤' ? '提示：' + first.remark : ''}`;
      } else {
        plannerHeroTitle.textContent = `建议近期【${first.passName}】`;
        plannerHeroDesc.textContent = `${first.remark}（覆盖 ${first.workdays} 天，预计花费 ¥${first.cost.toFixed(1)}）`;
      }
    } else {
      plannerHeroTitle.textContent = '当前规划区间内无乘车需求';
      plannerHeroDesc.textContent = '请在下方日历中点击需要通勤的日期。';
    }

    plannerTotalCost.textContent = `¥${summary.totalCost.toFixed(1)}`;
    const fixedText = summary.savingVsFixed > 0 ? ` · 比每月1号盲买省 ¥${summary.savingVsFixed.toFixed(1)}` : '';
    plannerSavingSummary.textContent = `比直接刷码省 ¥${summary.savingVsDirect.toFixed(1)}${fixedText}`;

    // 2. 渲染仿 Excel 排期表（桌面端4列表格 + 手机端专属清爽卡片列表）
    if (schedule.length === 0) {
      plannerScheduleTbody.innerHTML = `<tr><td colspan="4" class="p-4 text-center text-slate-400">暂无排期数据</td></tr>`;
      if (plannerScheduleMobileList) {
        plannerScheduleMobileList.innerHTML = `<div class="p-4 text-center text-xs text-slate-400">暂无排期数据</div>`;
      }
    } else {
      plannerScheduleTbody.innerHTML = schedule.map((item, idx) => {
        const isFirstBuy = !item.isExisting && (idx === 0 || (idx === 1 && schedule[0].isExisting));
        const rowClass = item.isExisting
          ? 'bg-emerald-50/70 font-medium'
          : (isFirstBuy ? 'bg-amber-50/60 font-medium' : 'hover:bg-slate-50');
        const badgeClass = item.isExisting
          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
          : (item.isPass
            ? (item.passId === 'p35' ? 'bg-blue-100 text-blue-800 border-blue-200' : 'bg-amber-100 text-amber-900 border-amber-300')
            : 'bg-slate-100 text-slate-700 border-slate-200');
        const periodTag = item.isExisting ? '已有余卡' : `第${item.periodIndex}期(${item.monthLabel})`;
        return `
          <tr class="${rowClass}">
            <td class="p-2.5 border-b border-slate-100 whitespace-nowrap">
              <div class="font-bold ${item.isExisting ? 'text-emerald-700' : 'text-red-600'}">
                ${item.buyDisplay} <span class="text-slate-400 font-normal">~</span> <span class="text-slate-700 font-semibold">${item.expiryDisplay}</span>
              </div>
              <div class="text-[10px] text-slate-500 mt-0.5">${periodTag} · ${item.workdays}天/${item.coveredTrips}趟</div>
            </td>
            <td class="p-2.5 border-b border-slate-100 whitespace-nowrap">
              <span class="inline-block px-2 py-0.5 rounded-full text-[11px] font-bold border ${badgeClass}">
                ${item.isExisting ? '🎟️ ' : (item.isPass ? '👑 ' : '📱 ')}${item.passName}
              </span>
            </td>
            <td class="p-2.5 border-b border-slate-100 whitespace-nowrap font-semibold ${item.savingVsDirect > 0 ? 'text-emerald-600' : 'text-slate-400'}">
              ${item.savingVsDirect > 0 ? `省¥${item.savingVsDirect.toFixed(1)}` : '-'}
            </td>
            <td class="p-2.5 border-b border-slate-100 text-slate-600 text-xs leading-snug">
              ${item.remark}
            </td>
          </tr>
        `;
      }).join('');

      if (plannerScheduleMobileList) {
        plannerScheduleMobileList.innerHTML = schedule.map((item, idx) => {
          const isFirstBuy = !item.isExisting && (idx === 0 || (idx === 1 && schedule[0].isExisting));
          const cardBg = item.isExisting
            ? 'bg-emerald-50/70'
            : (isFirstBuy ? 'bg-amber-50/60' : 'bg-white');
          const badgeClass = item.isExisting
            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
            : (item.isPass
              ? (item.passId === 'p35' ? 'bg-blue-100 text-blue-800 border-blue-200' : 'bg-amber-100 text-amber-900 border-amber-300')
              : 'bg-slate-100 text-slate-700 border-slate-200');
          const periodTag = item.isExisting ? '已有余卡' : `第${item.periodIndex}期(${item.monthLabel})`;
          return `
            <div class="p-3 space-y-1.5 ${cardBg}">
              <div class="flex items-center justify-between gap-2">
                <div class="text-xs font-bold ${item.isExisting ? 'text-emerald-700' : 'text-red-600'}">
                  ${item.buyDisplay} <span class="text-slate-400 font-normal">~</span> <span class="text-slate-800">${item.expiryDisplay}</span>
                </div>
                <span class="inline-block px-2 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${badgeClass}">
                  ${item.isExisting ? '🎟️ ' : (item.isPass ? '👑 ' : '📱 ')}${item.passName}
                </span>
              </div>
              <div class="flex items-center justify-between text-[11px]">
                <span class="text-slate-500">${periodTag} · ${item.workdays}天 / ${item.coveredTrips}趟</span>
                <span class="font-bold ${item.savingVsDirect > 0 ? 'text-emerald-600' : 'text-slate-400'}">
                  ${item.savingVsDirect > 0 ? `比刷码省 ¥${item.savingVsDirect.toFixed(1)}` : '-'}
                </span>
              </div>
              <div class="text-[11px] text-slate-600 bg-slate-50/80 rounded-md px-2 py-1 border border-slate-100">
                💡 ${item.remark}
              </div>
            </div>
          `;
        }).join('');
      }
    }

    // 3. 渲染交互式微调日历
    renderPlannerCalendar();
  }

  function renderPlannerCalendar() {
    if (!state.plannerLastResult) return;
    const { dayStates } = state.plannerLastResult;
    const year = state.plannerCalYear;
    const month = state.plannerCalMonth;

    calCurrentMonthLabel.textContent = `${year}年 ${month}月`;

    const firstDay = new Date(year, month - 1, 1);
    const daysInMonth = new Date(year, month, 0).getDate();
    // Monday = 0, ..., Sunday = 6
    const startOffset = (firstDay.getDay() + 6) % 7;

    let html = '';
    for (let b = 0; b < startOffset; b++) {
      html += `<div class="h-12 rounded-lg bg-transparent"></div>`;
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const mStr = String(month).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      const dateStr = `${year}-${mStr}-${dStr}`;
      const info = dayStates[dateStr];

      let bgClass = 'bg-white border-slate-200 text-slate-500';
      let subLabel = '';
      let overrideDot = '';

      if (info) {
        if (info.type === 'buy') {
          bgClass = 'bg-red-500 border-red-600 text-white shadow-sm';
          subLabel = '买卡';
        } else if (info.type === 'pass') {
          bgClass = 'bg-emerald-50 border-emerald-300 text-emerald-900';
          subLabel = '次卡';
        } else if (info.type === 'scan') {
          bgClass = 'bg-blue-50 border-blue-300 text-blue-900';
          subLabel = '刷码';
        } else {
          bgClass = 'bg-slate-100 border-slate-200 text-slate-400';
          subLabel = info.tag || '休';
        }
        if (info.isUserOverride) {
          overrideDot = `<span class="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-amber-400" title="已手动微调"></span>`;
        }
      } else {
        // 超出规划窗口的日期仍允许预先点击微调
        const isOverride = Object.prototype.hasOwnProperty.call(state.plannerOverrides, dateStr);
        if (isOverride) {
          subLabel = state.plannerOverrides[dateStr] ? '手动班' : '手动休';
          overrideDot = `<span class="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-amber-400"></span>`;
        } else {
          subLabel = '规划外';
        }
      }

      html += `
        <button type="button" class="cal-day-btn relative h-12 rounded-lg border flex flex-col items-center justify-center transition-all hover:ring-2 hover:ring-red-400 cursor-pointer ${bgClass}" data-date="${dateStr}" data-iswork="${info ? (info.isWork ? '1' : '0') : '0'}">
          ${overrideDot}
          <span class="text-xs font-bold leading-none">${d}</span>
          <span class="text-[9px] mt-0.5 leading-none opacity-90 truncate max-w-full px-0.5">${subLabel}</span>
        </button>
      `;
    }

    plannerCalendarGrid.innerHTML = html;

    // 绑定点击切换“上班/休息”
    plannerCalendarGrid.querySelectorAll('.cal-day-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const ds = btn.getAttribute('data-date');
        const curIsWork = btn.getAttribute('data-iswork') === '1';
        state.plannerOverrides[ds] = !curIsWork;
        updatePlanner();
      });
    });
  }

  function copyPlannerSchedule() {
    if (!state.plannerLastResult || state.plannerLastResult.schedule.length === 0) return;
    const { schedule, summary } = state.plannerLastResult;
    const lines = [
      `【上海地铁最佳买卡排期表】(${state.startStation} ⇄ ${state.endStation} · 新单程¥${state.newSingleFare})`,
      `全年总预计花费：¥${summary.totalCost.toFixed(1)}（比直接刷码省 ¥${summary.savingVsDirect.toFixed(1)}）`,
      `----------------------------------------`,
      ...schedule.map(s => `第${s.periodIndex}期(${s.monthLabel}) | 买卡:${s.buyDisplay} | 到期:${s.expiryDisplay} | ${s.workdays}天/${s.coveredTrips}趟 | ${s.passName} | ${s.remark}`)
    ];
    const text = lines.join('\n');
    navigator.clipboard.writeText(text).then(() => {
      alert('最佳买卡排期表已复制到剪贴板，可直接粘贴到微信收藏或备忘录！');
    }).catch(() => {
      alert(text);
    });
  }

  function downloadPlannerICS() {
    if (!state.plannerLastResult || state.plannerLastResult.schedule.length === 0) return;
    const { schedule } = state.plannerLastResult;
    const passItems = schedule.filter(s => s.isPass);
    if (passItems.length === 0) {
      alert('当前方案全程推荐直接刷码，无需设置买卡日历提醒！');
      return;
    }

    const events = passItems.map((item, idx) => {
      const ymd = item.buyDateStr.replace(/-/g, '');
      const isAfternoon = item.buyDisplay.includes('下午');
      const dtStart = isAfternoon ? `${ymd}T170000` : `${ymd}T080000`;
      const dtEnd = isAfternoon ? `${ymd}T173000` : `${ymd}T083000`;
      return [
        'BEGIN:VEVENT',
        `UID:sh-metro-pass-${ymd}-${idx}@metrocalc`,
        `DTSTART:${dtStart}`,
        `DTEND:${dtEnd}`,
        `SUMMARY:🚇 购买上海地铁【${item.passName}】`,
        `DESCRIPTION:覆盖 ${item.workdays} 个工作日 (${item.coveredTrips} 趟)，最晚到期日 ${item.expiryDisplay}。备注：${item.remark}`,
        'BEGIN:VALARM',
        'TRIGGER:-PT15M',
        'ACTION:DISPLAY',
        'DESCRIPTION:Reminder',
        'END:VALARM',
        'END:VEVENT'
      ].join('\r\n');
    });

    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Shanghai Metro Calculator//CN',
      ...events,
      'END:VCALENDAR'
    ].join('\r\n');

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '上海地铁最佳买卡提醒日历.ics';
    a.click();
    URL.revokeObjectURL(url);
  }

  // Start app on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
