/**
 * 上海地铁新旧票价算法及通勤成本测算引擎
 */

// 1. 旧版单程票价（2005年 - 2026年11月）
// 0-6公里 3元；6公里以上每10公里加1元
function calcOldFare(distance) {
  if (distance <= 0) return 0;
  if (distance <= 6) return 3;
  return 3 + Math.ceil((distance - 6) / 10);
}

// 2. 新版单程票价（2026年12月1日起实施）
// 0-4公里 3元；
// 4-8公里 4元；8-12公里 5元；12-16公里 6元；
// 16-23公里 7元；23-30公里 8元；30-40公里 9元；40-50公里 10元；
// 50公里以上每15公里加1元
function calcNewFare(distance) {
  if (distance <= 0) return 0;
  if (distance <= 4) return 3;
  if (distance <= 8) return 4;
  if (distance <= 12) return 5;
  if (distance <= 16) return 6;
  if (distance <= 23) return 7;
  if (distance <= 30) return 8;
  if (distance <= 40) return 9;
  if (distance <= 50) return 10;
  return 10 + Math.ceil((distance - 50) / 15);
}

// 3. 计算单月乘车费用（支持逐趟模拟累计满额折扣）
// threshold: 满额门槛（旧版70元，新版90元）
// discount: 折扣（0.9）
function calcMonthlyCost(singleFare, trips, threshold = 90, discount = 0.9) {
  if (singleFare <= 0 || trips <= 0) return { total: 0, fullPriceTrips: 0, discountTrips: 0, saved: 0 };
  
  let accumulated = 0;
  let totalCost = 0;
  let fullPriceTrips = 0;
  let discountTrips = 0;

  for (let i = 0; i < trips; i++) {
    if (accumulated >= threshold) {
      // 已经跨过满额阈值，整趟享受9折
      const cost = singleFare * discount;
      totalCost += cost;
      accumulated += singleFare;
      discountTrips++;
    } else if (accumulated + singleFare <= threshold) {
      // 尚未达到阈值，全额扣费
      totalCost += singleFare;
      accumulated += singleFare;
      fullPriceTrips++;
    } else {
      // 这一趟刚好跨越阈值，分段计费
      const fullPart = threshold - accumulated;
      const discountPart = (singleFare - fullPart) * discount;
      totalCost += fullPart + discountPart;
      accumulated += singleFare;
      discountTrips++; // 计入享受了折扣的趟数
    }
  }

  const rawTotal = singleFare * trips;
  const saved = Math.max(0, rawTotal - totalCost);

  return {
    total: Math.round(totalCost * 10) / 10, // 保留1位小数
    rawTotal: rawTotal,
    fullPriceTrips,
    discountTrips,
    saved: Math.round(saved * 10) / 10
  };
}

// 4. 最短路径寻路（Dijkstra）
function findShortestPath(startStation, endStation, metroData) {
  if (!metroData || !metroData.graph) return null;
  if (startStation === endStation) {
    return {
      distance: 0,
      path: [startStation],
      transfers: 0,
      lines: metroData.stations.find(s => s.name === startStation)?.lines || []
    };
  }

  const graph = metroData.graph;
  if (!graph[startStation] || !graph[endStation]) return null;

  const distances = {};
  const prev = {};
  const visited = new Set();
  
  // 简易优先队列/集合
  const nodes = Object.keys(graph);
  for (const node of nodes) {
    distances[node] = Infinity;
  }
  distances[startStation] = 0;

  // 使用堆或者简单最小距离查找
  const unvisited = new Set(nodes);

  while (unvisited.size > 0) {
    let curr = null;
    let minD = Infinity;
    for (const node of unvisited) {
      if (distances[node] < minD) {
        minD = distances[node];
        curr = node;
      }
    }

    if (curr === null || minD === Infinity) break;
    if (curr === endStation) break;

    unvisited.delete(curr);
    visited.add(curr);

    const neighbors = graph[curr] || {};
    for (const [neighbor, weight] of Object.entries(neighbors)) {
      if (!visited.has(neighbor)) {
        const alt = distances[curr] + weight;
        if (alt < distances[neighbor]) {
          distances[neighbor] = alt;
          prev[neighbor] = curr;
        }
      }
    }
  }

  if (distances[endStation] === Infinity) return null;

  const fareDistance = Math.round(distances[endStation] * 10) / 10;

  // 2) 乘车路线推荐：带“换乘惩罚 (1.8km/次)”的线路状态 Dijkstra，避免为省200米出现3~4次折腾换乘（如富锦路->徐家汇直接1号线直达）
  const stationMap = {};
  metroData.stations.forEach(s => { stationMap[s.name] = s; });

  const TRANSFER_PENALTY = 1.8;
  const stateDist = {};
  const statePrev = {};
  const stateVisited = new Set();
  const stateQueue = new Set();

  const startLines = stationMap[startStation]?.lines || [''];
  startLines.forEach(line => {
    const k = `${startStation}|${line}`;
    stateDist[k] = 0;
    stateQueue.add(k);
  });

  let bestEndKey = null;
  let bestEndCost = Infinity;

  while (stateQueue.size > 0) {
    let currKey = null;
    let minC = Infinity;
    for (const k of stateQueue) {
      if (stateDist[k] < minC) {
        minC = stateDist[k];
        currKey = k;
      }
    }
    if (!currKey || minC === Infinity) break;

    stateQueue.delete(currKey);
    stateVisited.add(currKey);

    const sepIdx = currKey.lastIndexOf('|');
    const currStation = currKey.slice(0, sepIdx);
    const currLine = currKey.slice(sepIdx + 1);

    if (currStation === endStation) {
      bestEndKey = currKey;
      bestEndCost = minC;
      break;
    }

    const neighbors = graph[currStation] || {};
    const s1Lines = stationMap[currStation]?.lines || [];

    for (const [neighbor, weight] of Object.entries(neighbors)) {
      const s2Lines = stationMap[neighbor]?.lines || [];
      const commonLines = s1Lines.filter(l => s2Lines.includes(l));
      const candidateLines = commonLines.length > 0 ? commonLines : [''];

      for (const nextLine of candidateLines) {
        const nextKey = `${neighbor}|${nextLine}`;
        if (stateVisited.has(nextKey)) continue;
        const penalty = (currLine && nextLine && currLine !== nextLine) ? TRANSFER_PENALTY : 0;
        const alt = minC + weight + penalty;
        if (stateDist[nextKey] === undefined || alt < stateDist[nextKey]) {
          stateDist[nextKey] = alt;
          statePrev[nextKey] = currKey;
          stateQueue.add(nextKey);
        }
      }
    }
  }

  // 回溯推荐乘车路线
  const path = [];
  const passedLines = [];
  let transferCount = 0;

  if (bestEndKey) {
    const keyChain = [];
    let uk = bestEndKey;
    while (uk) {
      keyChain.unshift(uk);
      uk = statePrev[uk];
    }
    let lastLine = null;
    for (let i = 0; i < keyChain.length; i++) {
      const sep = keyChain[i].lastIndexOf('|');
      const st = keyChain[i].slice(0, sep);
      const ln = keyChain[i].slice(sep + 1);
      path.push(st);
      if (i > 0 && ln) {
        if (lastLine && ln !== lastLine) {
          transferCount++;
        }
        lastLine = ln;
        if (!passedLines.includes(ln)) {
          passedLines.push(ln);
        }
      }
    }
  } else {
    // 兜底回溯纯最短距离路径
    let u = endStation;
    while (u) {
      path.unshift(u);
      u = prev[u];
    }
  }

  return {
    distance: fareDistance,
    path: path,
    transfers: transferCount,
    lines: passedLines
  };
}

// 5. 计次票策略评估
// 4档计次票：35次/190元、45次/210元、60次/270元、90次/390元（官方规则：激活当日 + 之后30个自然日 = 共31天有效）
const METRO_PASSES = [
  { id: 'p35', name: '35次计次票', trips: 35, price: 190, unitCost: 5.43, validDays: 31 },
  { id: 'p45', name: '45次计次票', trips: 45, price: 210, unitCost: 4.67, validDays: 31 },
  { id: 'p60', name: '60次计次票', trips: 60, price: 270, unitCost: 4.50, validDays: 31 },
  { id: 'p90', name: '90次计次票', trips: 90, price: 390, unitCost: 4.33, validDays: 31 }
];

function evaluatePassOptions(newSingleFare, monthlyTrips, newDirectCost, oldMonthlyCost) {
  const options = [];

  // 选项0：直接扫码
  options.push({
    id: 'direct',
    name: '常规直接刷码/卡',
    isPass: false,
    trips: monthlyTrips,
    monthlyCost: newDirectCost,
    yearlyCost: Math.round(newDirectCost * 12 * 10) / 10,
    unitPrice: monthlyTrips > 0 ? Math.round((newDirectCost / monthlyTrips) * 100) / 100 : 0,
    desc: '单月消费满90元后享9折',
    diffVsOldMonth: Math.round((newDirectCost - oldMonthlyCost) * 10) / 10,
    diffVsOldYear: Math.round((newDirectCost - oldMonthlyCost) * 12 * 10) / 10,
    savingVsDirectMonth: 0,
    savingVsDirectYear: 0
  });

  // 遍历计次票选项
  for (const pass of METRO_PASSES) {
    let passMonthlyCost = 0;
    let extraTrips = 0;
    let unusedTrips = 0;

    if (monthlyTrips <= pass.trips) {
      passMonthlyCost = pass.price;
      unusedTrips = pass.trips - monthlyTrips;
    } else {
      extraTrips = monthlyTrips - pass.trips;
      // 超出次数按新单程票价自费（由于计次票不累计满额90，所以超出部分按新单价直接支付）
      passMonthlyCost = pass.price + (extraTrips * newSingleFare);
    }

    const passYearlyCost = Math.round(passMonthlyCost * 12 * 10) / 10;
    const savingVsDirectMonth = Math.round((newDirectCost - passMonthlyCost) * 10) / 10;
    const savingVsDirectYear = Math.round(savingVsDirectMonth * 12 * 10) / 10;
    const diffVsOldMonth = Math.round((passMonthlyCost - oldMonthlyCost) * 10) / 10;
    const diffVsOldYear = Math.round((passYearlyCost - (oldMonthlyCost * 12)) * 10) / 10;

    let remark = '';
    if (unusedTrips > 0) {
      remark = `剩余 ${unusedTrips} 次未使用（30天作废）`;
    } else if (extraTrips > 0) {
      remark = `超出 ${extraTrips} 趟按 ¥${newSingleFare} 补票`;
    } else {
      remark = '次数刚好用完，利用率 100%';
    }

    options.push({
      id: pass.id,
      name: pass.name,
      isPass: true,
      trips: pass.trips,
      basePrice: pass.price,
      monthlyCost: passMonthlyCost,
      yearlyCost: passYearlyCost,
      unitPrice: monthlyTrips > 0 ? Math.round((passMonthlyCost / monthlyTrips) * 100) / 100 : 0,
      desc: `30天有效 · 折合 ¥${pass.unitCost}/次`,
      remark: remark,
      diffVsOldMonth,
      diffVsOldYear,
      savingVsDirectMonth,
      savingVsDirectYear,
      unusedTrips,
      extraTrips
    });
  }

  // 按月成本由低到高排序找出最优方案
  const sortedOptions = [...options].sort((a, b) => a.monthlyCost - b.monthlyCost);
  const bestOption = sortedOptions[0];

  return {
    options,
    bestOption,
    isPassRecommended: bestOption.isPass,
    bestSavingMonthly: bestOption.isPass ? bestOption.savingVsDirectMonth : 0,
    bestSavingYearly: bestOption.isPass ? bestOption.savingVsDirectYear : 0
  };
}

// 6. 全年节假日与长假避坑精算模型
// 考量中国法定节假日（全年11天法定假，实际工作日约250天，春节月2月/国庆月10月出勤仅约16天）
function calcHolidayAndAnnualModel(oldSingleFare, newSingleFare, regularWorkdays, tripsPerDay, weekendTripsPerMonth = 0) {
  // 1. 常规月份（10个月）
  const regularWorkdayTrips = regularWorkdays * tripsPerDay;
  const regularTotalTrips = regularWorkdayTrips + weekendTripsPerMonth;
  const regularOldMonth = calcMonthlyCost(oldSingleFare, regularTotalTrips, 70, 0.9);
  const regularNewDirectMonth = calcMonthlyCost(newSingleFare, regularTotalTrips, 90, 0.9);
  const regularPassEval = evaluatePassOptions(newSingleFare, regularTotalTrips, regularNewDirectMonth.total, regularOldMonth.total);

  // 2. 长假月份（2个月，如春节2月、国庆10月，出勤日通常减至约16天）
  const holidayWorkdays = Math.max(10, Math.round(regularWorkdays * 0.73)); // 比如22天减至16天
  const holidayWorkdayTrips = holidayWorkdays * tripsPerDay;
  const holidayTotalTrips = holidayWorkdayTrips + weekendTripsPerMonth;
  const holidayOldMonth = calcMonthlyCost(oldSingleFare, holidayTotalTrips, 70, 0.9);
  const holidayNewDirectMonth = calcMonthlyCost(newSingleFare, holidayTotalTrips, 90, 0.9);
  const holidayPassEval = evaluatePassOptions(newSingleFare, holidayTotalTrips, holidayNewDirectMonth.total, holidayOldMonth.total);

  // 3. 全年法定节假日真实工作日与出行次数汇总
  // 真实全年工作日 = 10 * regularWorkdays + 2 * holidayWorkdays (如 10*22 + 2*16 = 252天)
  const realAnnualWorkdays = 10 * regularWorkdays + 2 * holidayWorkdays;
  const realAnnualTrips = 10 * regularTotalTrips + 2 * holidayTotalTrips;

  // 全年调价前真实总支出
  const realOldAnnualCost = Math.round((regularOldMonth.total * 10 + holidayOldMonth.total * 2) * 10) / 10;
  // 全年新直接刷码真实总支出
  const realNewDirectAnnualCost = Math.round((regularNewDirectMonth.total * 10 + holidayNewDirectMonth.total * 2) * 10) / 10;

  // 全年智能混合方案：常规月选用常规月最优，长假月选用长假月最优
  const regularBestCost = regularPassEval.bestOption.monthlyCost;
  const holidayBestCost = holidayPassEval.bestOption.monthlyCost;
  const smartHybridAnnualCost = Math.round((regularBestCost * 10 + holidayBestCost * 2) * 10) / 10;
  
  // 若长假月份盲目购买常规月计次票的成本
  const dumbPass12mCost = regularPassEval.isPassRecommended
    ? Math.round((regularBestCost * 10 + (regularPassEval.bestOption.basePrice || regularBestCost) * 2) * 10) / 10
    : realNewDirectAnnualCost;

  // 长假避坑预警检测
  const isPassWastedInHoliday = regularPassEval.isPassRecommended && 
    (holidayPassEval.bestOption.id !== regularPassEval.bestOption.id || !holidayPassEval.isPassRecommended);
  
  const holidayWasteSaving = Math.round((dumbPass12mCost - smartHybridAnnualCost) * 10) / 10;

  return {
    regular: {
      workdays: regularWorkdays,
      trips: regularTotalTrips,
      oldCost: regularOldMonth.total,
      newDirectCost: regularNewDirectMonth.total,
      passEval: regularPassEval
    },
    holiday: {
      workdays: holidayWorkdays,
      trips: holidayTotalTrips,
      oldCost: holidayOldMonth.total,
      newDirectCost: holidayNewDirectMonth.total,
      passEval: holidayPassEval,
      isPassWasted: isPassWastedInHoliday,
      holidayWasteSaving: holidayWasteSaving
    },
    annual: {
      workdays: realAnnualWorkdays,
      totalTrips: realAnnualTrips,
      oldCost: realOldAnnualCost,
      newDirectCost: realNewDirectAnnualCost,
      smartHybridCost: smartHybridAnnualCost,
      dumbPass12mCost: dumbPass12mCost,
      savingVsDirect: Math.round((realNewDirectAnnualCost - smartHybridAnnualCost) * 10) / 10,
      diffVsOld: Math.round((smartHybridAnnualCost - realOldAnnualCost) * 10) / 10,
      diffDirectVsOld: Math.round((realNewDirectAnnualCost - realOldAnnualCost) * 10) / 10
    }
  };
}

// 7. 中国法定节假日 12 个月份档案
const MONTH_PROFILES = [
  { month: 0, name: '常规基准月', shortName: '常规月', defaultDays: 22, tag: '基准', desc: '标准双休无特殊长假' },
  { month: 1, name: '1月 (元旦)', shortName: '1月', defaultDays: 21, tag: '元旦', desc: '元旦假期 (通常放假1~3天)' },
  { month: 2, name: '2月 (春节)', shortName: '2月 🏮', defaultDays: 15, tag: '春节长假', desc: '春节黄金周 (休假8天，出勤显著减少)', isMajorHoliday: true },
  { month: 3, name: '3月 (常规)', shortName: '3月', defaultDays: 22, tag: '全勤', desc: '无国家法定长假，正常工作' },
  { month: 4, name: '4月 (清明)', shortName: '4月', defaultDays: 21, tag: '清明', desc: '清明节放假 (休假3天)' },
  { month: 5, name: '5月 (五一)', shortName: '5月 🚩', defaultDays: 20, tag: '五一', desc: '五一劳动节 (调休放假5天)' },
  { month: 6, name: '6月 (端午)', shortName: '6月', defaultDays: 21, tag: '端午', desc: '端午节放假 (休假3天)' },
  { month: 7, name: '7月 (暑期)', shortName: '7月', defaultDays: 23, tag: '全勤', desc: '夏季无长假，工作日通常为23天' },
  { month: 8, name: '8月 (盛夏)', shortName: '8月', defaultDays: 21, tag: '全勤', desc: '无国家法定长假，正常出勤' },
  { month: 9, name: '9月 (中秋)', shortName: '9月', defaultDays: 21, tag: '中秋', desc: '中秋节放假 (休假3天)' },
  { month: 10, name: '10月 (国庆)', shortName: '10月 🇨🇳', defaultDays: 18, tag: '国庆长假', desc: '十一国庆黄金周 (休假7天，出勤偏少)', isMajorHoliday: true },
  { month: 11, name: '11月 (秋冬)', shortName: '11月', defaultDays: 21, tag: '全勤', desc: '无国家法定长假，正常工作' },
  { month: 12, name: '12月 (年终)', shortName: '12月', defaultDays: 23, tag: '全勤', desc: '年终冲刺，工作日通常为23天' }
];

// 计算全年 12 个月的逐月详细透视数据
function calc12MonthsBreakdown(oldSingleFare, newSingleFare, tripsPerDay, weekendTripsPerMonth = 0) {
  return MONTH_PROFILES.slice(1).map(profile => {
    const days = profile.defaultDays;
    const workdayTrips = days * tripsPerDay;
    const totalTrips = workdayTrips + weekendTripsPerMonth;
    const oldMonth = calcMonthlyCost(oldSingleFare, totalTrips, 70, 0.9);
    const newDirect = calcMonthlyCost(newSingleFare, totalTrips, 90, 0.9);
    const passEval = evaluatePassOptions(newSingleFare, totalTrips, newDirect.total, oldMonth.total);

    const directDiffVsOld = Math.round((newDirect.total - oldMonth.total) * 10) / 10;
    const bestPassCost = passEval.bestOption.monthlyCost;
    const bestPassSaving = passEval.bestOption.savingVsDirectMonth;
    const bestPassDiffVsOld = passEval.bestOption.diffVsOldMonth;

    return {
      month: profile.month,
      name: profile.name,
      shortName: profile.shortName,
      tag: profile.tag,
      desc: profile.desc,
      isMajorHoliday: !!profile.isMajorHoliday,
      workdays: days,
      trips: totalTrips,
      oldCost: oldMonth.total,
      newDirectCost: newDirect.total,
      directDiffVsOld: directDiffVsOld,
      bestOption: passEval.bestOption,
      bestPassCost: bestPassCost,
      bestPassSaving: bestPassSaving,
      bestPassDiffVsOld: bestPassDiffVsOld,
      isPassRecommended: passEval.isPassRecommended
    };
  });
}

// 8. 2026.12 ~ 2027.12 法定节假日与调休安排（支持用户界面点击日历微调覆盖）
const HOLIDAY_OVERRIDES_2026_2027 = {
  // 2027 元旦 (1.1-1.3)
  '2027-01-01': { isWork: false, tag: '元旦' },
  '2027-01-02': { isWork: false, tag: '元旦' },
  '2027-01-03': { isWork: false, tag: '元旦' },
  // 2027 春节 (2.5除夕 - 2.11初六，1.31周日 & 2.14周日预估调休，或2.6-2.12，用户可点击微调)
  '2027-01-31': { isWork: true, tag: '调休班' },
  '2027-02-05': { isWork: false, tag: '除夕' },
  '2027-02-06': { isWork: false, tag: '春节' },
  '2027-02-07': { isWork: false, tag: '春节' },
  '2027-02-08': { isWork: false, tag: '春节' },
  '2027-02-09': { isWork: false, tag: '春节' },
  '2027-02-10': { isWork: false, tag: '春节' },
  '2027-02-11': { isWork: false, tag: '春节' },
  '2027-02-14': { isWork: true, tag: '调休班' },
  // 2027 清明 (4.3-4.5)
  '2027-04-03': { isWork: false, tag: '清明' },
  '2027-04-04': { isWork: false, tag: '清明' },
  '2027-04-05': { isWork: false, tag: '清明' },
  // 2027 劳动节 (5.1-5.5，4.25 & 5.8 调休)
  '2027-04-25': { isWork: true, tag: '调休班' },
  '2027-05-01': { isWork: false, tag: '五一' },
  '2027-05-02': { isWork: false, tag: '五一' },
  '2027-05-03': { isWork: false, tag: '五一' },
  '2027-05-04': { isWork: false, tag: '五一' },
  '2027-05-05': { isWork: false, tag: '五一' },
  '2027-05-08': { isWork: true, tag: '调休班' },
  // 2027 端午 (6.9-6.11，6.12周六调休)
  '2027-06-09': { isWork: false, tag: '端午' },
  '2027-06-10': { isWork: false, tag: '端午' },
  '2027-06-11': { isWork: false, tag: '端午' },
  '2027-06-12': { isWork: true, tag: '调休班' },
  // 2027 中秋 (9.15-9.17，9.18周六调休)
  '2027-09-15': { isWork: false, tag: '中秋' },
  '2027-09-16': { isWork: false, tag: '中秋' },
  '2027-09-17': { isWork: false, tag: '中秋' },
  '2027-09-18': { isWork: true, tag: '调休班' },
  // 2027 国庆 (10.1-10.7，9.26 & 10.9 调休)
  '2027-09-26': { isWork: true, tag: '调休班' },
  '2027-10-01': { isWork: false, tag: '国庆' },
  '2027-10-02': { isWork: false, tag: '国庆' },
  '2027-10-03': { isWork: false, tag: '国庆' },
  '2027-10-04': { isWork: false, tag: '国庆' },
  '2027-10-05': { isWork: false, tag: '国庆' },
  '2027-10-06': { isWork: false, tag: '国庆' },
  '2027-10-07': { isWork: false, tag: '国庆' },
  '2027-10-09': { isWork: true, tag: '调休班' }
};

function formatDateYMD(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatShortMD(dateStr) {
  const parts = dateStr.split('-');
  return `${parseInt(parts[1], 10)}.${parseInt(parts[2], 10)}`;
}

function parseYMD(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * 构建未来 N 天的逐日出行需求数组
 * @param {string} startDateStr YYYY-MM-DD
 * @param {number} numDays 默认 365
 * @param {string} workPattern 'double' | 'single' | 'alt'
 * @param {number} tripsPerDay 工作日每天趟数
 * @param {number} weekendTripsPerMonth 周末额外出行趟数
 * @param {Object} customOverrides 用户手动点击日历的覆盖 { 'YYYY-MM-DD': boolean } (true=上班, false=休假)
 */
function buildCalendarDays(startDateStr, numDays = 365, workPattern = 'double', tripsPerDay = 2, weekendTripsPerMonth = 0, customOverrides = {}) {
  const start = parseYMD(startDateStr);
  const days = [];
  // 每月大概4个周末，把 weekendTripsPerMonth 平均分配到周六/周日
  const extraPerWeekend = weekendTripsPerMonth > 0 ? Math.round(weekendTripsPerMonth / 4) : 0;

  for (let i = 0; i < numDays; i++) {
    const cur = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const dateStr = formatDateYMD(cur);
    const dow = cur.getDay(); // 0=Sun, 6=Sat
    const holidayInfo = HOLIDAY_OVERRIDES_2026_2027[dateStr];

    let isWork = false;
    let tag = '';
    let isHoliday = false;

    if (holidayInfo) {
      isWork = holidayInfo.isWork;
      tag = holidayInfo.tag;
      isHoliday = !holidayInfo.isWork;
    } else {
      if (workPattern === 'double') {
        isWork = (dow !== 0 && dow !== 6);
      } else if (workPattern === 'single') {
        isWork = (dow !== 0);
      } else if (workPattern === 'alt') {
        // 大小周：奇数周双休，偶数周单休
        const weekNum = Math.floor(i / 7);
        isWork = (weekNum % 2 === 0) ? (dow !== 0 && dow !== 6) : (dow !== 0);
      }
    }

    let isUserOverride = false;
    if (Object.prototype.hasOwnProperty.call(customOverrides, dateStr)) {
      isWork = customOverrides[dateStr];
      isUserOverride = true;
      tag = isWork ? '手动上班' : '请假/休息';
    }

    let trips = isWork ? tripsPerDay : 0;
    if (!isWork && !isHoliday && !isUserOverride && extraPerWeekend > 0 && dow === 6) {
      // 若有周末额外出行，分配到周六（简明模拟）
      trips = extraPerWeekend;
    }

    days.push({
      index: i,
      dateStr,
      year: cur.getFullYear(),
      month: cur.getMonth() + 1,
      day: cur.getDate(),
      dow,
      isWork,
      isHoliday,
      isUserOverride,
      tag,
      trips
    });
  }
  return days;
}

/**
 * 动态规划求解「滚动 30 天次卡」全局最低花费购买时机方案
 */
function solveOptimalPassSchedule(options) {
  const {
    oldSingleFare = 0,
    newSingleFare,
    startDateStr = '2026-12-01',
    numDays = 365,
    workPattern = 'double',
    tripsPerDay = 2,
    weekendTripsPerMonth = 0,
    customOverrides = {},
    existingPass = null // { remainingTrips: number, expiryDateStr: string }
  } = options;

  const days = buildCalendarDays(startDateStr, numDays, workPattern, tripsPerDay, weekendTripsPerMonth, customOverrides);

  // 构建全局 ride 序列以便支持“上午用完、下午买新卡”的精确状态转移
  // 每个 stateId 对应 (dayIndex, rideOffsetOnDay)
  const rides = [];
  const dayFirstRideIdx = new Array(days.length).fill(-1);
  for (let d = 0; d < days.length; d++) {
    if (days[d].trips > 0) {
      dayFirstRideIdx[d] = rides.length;
      for (let r = 0; r < days[d].trips; r++) {
        rides.push({
          dayIndex: d,
          offset: r,
          totalOnDay: days[d].trips,
          dateStr: days[d].dateStr,
          monthKey: `${days[d].year}-${days[d].month}`
        });
      }
    }
  }

  const totalRides = rides.length;
  const dayStates = {}; // dateStr -> { type, passName, tag }
  days.forEach(d => {
    dayStates[d.dateStr] = {
      type: d.trips > 0 ? 'work' : 'off',
      tag: d.tag,
      isWork: d.isWork,
      isUserOverride: d.isUserOverride,
      trips: d.trips
    };
  });

  if (totalRides === 0) {
    return {
      days,
      schedule: [],
      dayStates,
      summary: { totalCost: 0, directScanTotalCost: 0, fixedMonthlyTotalCost: 0, savingVsDirect: 0, savingVsFixed: 0, firstAction: null }
    };
  }

  // 1. 先扣除用户手头已有次卡（如果有）
  let startRideIdx = 0;
  let existingPassSummary = null;
  if (existingPass && existingPass.remainingTrips > 0 && existingPass.expiryDateStr) {
    let rem = existingPass.remainingTrips;
    const expStr = existingPass.expiryDateStr;
    let usedCount = 0;
    const existingDaySet = new Set();
    while (startRideIdx < totalRides && rem > 0 && rides[startRideIdx].dateStr <= expStr) {
      const rInfo = rides[startRideIdx];
      dayStates[rInfo.dateStr].type = 'pass';
      dayStates[rInfo.dateStr].passName = '现有次卡';
      existingDaySet.add(rInfo.dayIndex);
      rem--;
      usedCount++;
      startRideIdx++;
    }
    existingPassSummary = {
      usedCount,
      coveredWorkdays: existingDaySet.size,
      remainingWasted: rem,
      expiryDateStr: expStr,
      isExpiredBeforeStart: expStr < startDateStr,
      lastUsedRide: usedCount > 0 ? rides[startRideIdx - 1] : null,
      resumeRide: startRideIdx < totalRides ? rides[startRideIdx] : null
    };
  }

  // 2. 预计算每月刷码汇总边界（用于精确支持“整月剩余天数直接刷码享受满90打9折”）
  const monthEndRideIdx = new Array(totalRides).fill(totalRides);
  for (let i = totalRides - 1; i >= 0; i--) {
    if (i === totalRides - 1 || rides[i].monthKey !== rides[i + 1].monthKey) {
      monthEndRideIdx[i] = i + 1;
    } else {
      monthEndRideIdx[i] = monthEndRideIdx[i + 1];
    }
  }

  // 3. 预计算每种次卡从 rideIdx 出发能覆盖到哪个 rideIdx（激活日 + 之后30天 = 共31个自然日 [d, d+30]）
  const passNextRide = METRO_PASSES.map(pass => {
    const validDays = pass.validDays || 31;
    const arr = new Array(totalRides);
    for (let i = 0; i < totalRides; i++) {
      const startDay = rides[i].dayIndex;
      const maxDay = startDay + validDays - 1;
      let j = i;
      let count = 0;
      while (j < totalRides && count < pass.trips && rides[j].dayIndex <= maxDay) {
        count++;
        j++;
      }
      arr[i] = j;
    }
    return arr;
  });

  // 4. 动态规划：dp[i] = 从第 i 趟车到最后一趟的最低花费
  // 注意：新票价与31天计次票自 2026-12-01 起才正式执行/发售，12.1 之前只能按旧票价刷码
  const PASS_LAUNCH_DATE = '2026-12-01';
  const dp = new Float64Array(totalRides + 1);
  const choice = new Array(totalRides);

  for (let i = totalRides - 1; i >= startRideIdx; i--) {
    const isBeforeLaunch = rides[i].dateStr < PASS_LAUNCH_DATE;
    const rideFare = isBeforeLaunch ? (oldSingleFare > 0 ? oldSingleFare : newSingleFare) : newSingleFare;
    const fareThreshold = isBeforeLaunch ? 70 : 90;

    // 选项 A: 单趟直接刷码（用于1~3天过渡空窗期，或12.1前按原票价刷码）
    let bestCost = rideFare + dp[i + 1];
    let bestAction = { type: 'scan_single', nextIdx: i + 1, cost: rideFare };

    // 选项 B: 当前自然月剩余全部直接刷码（精确计算满90/满70打9折）
    const mEnd = monthEndRideIdx[i];
    const mCount = mEnd - i;
    const mCost = calcMonthlyCost(rideFare, mCount, fareThreshold, 0.9).total;
    if (mCost + dp[mEnd] < bestCost) {
      bestCost = mCost + dp[mEnd];
      bestAction = { type: 'scan_month', nextIdx: mEnd, cost: mCost, count: mCount };
    }

    // 选项 C: 激活 4 档次卡之一（2026-12-01 起才发售）
    if (!isBeforeLaunch) {
      for (let p = 0; p < METRO_PASSES.length; p++) {
        const pass = METRO_PASSES[p];
        const nextIdx = passNextRide[p][i];
        const c = pass.price + dp[nextIdx];
        if (c < bestCost) {
          bestCost = c;
          bestAction = { type: 'pass', passIdx: p, pass, nextIdx, cost: pass.price };
        }
      }
    }

    dp[i] = bestCost;
    choice[i] = bestAction;
  }

  // 5. 回溯最优路径，整理成仿 Excel 排期表
  const rawEvents = [];
  let cur = startRideIdx;
  while (cur < totalRides) {
    const act = choice[cur];
    rawEvents.push({
      startIdx: cur,
      endIdx: act.nextIdx,
      ...act
    });
    cur = act.nextIdx;
  }

  // 把零散的 scan_single / scan_month 合并到相邻周期的“空窗期备注”或独立刷码周期
  const schedule = [];

  if (existingPassSummary && existingPassSummary.usedCount > 0) {
    const firstExist = rides[0];
    const lastExist = existingPassSummary.lastUsedRide;
    const wasteNote = existingPassSummary.remainingWasted > 0
      ? `到期尚余 ${existingPassSummary.remainingWasted} 次未使用（已作废）`
      : `完美用完 ${existingPassSummary.usedCount} 次`;
    schedule.push({
      periodIndex: 0,
      monthLabel: '当前余卡',
      buyDateStr: firstExist.dateStr,
      buyDisplay: `${formatShortMD(firstExist.dateStr)}起(已有)`,
      expiryDateStr: existingPassSummary.expiryDateStr,
      expiryDisplay: `${formatShortMD(lastExist.dateStr)} (到期${formatShortMD(existingPassSummary.expiryDateStr)})`,
      workdays: existingPassSummary.coveredWorkdays,
      coveredTrips: existingPassSummary.usedCount,
      passName: `现有次卡(用${existingPassSummary.usedCount}次)`,
      passId: 'existing',
      isPass: false,
      isExisting: true,
      cost: 0,
      savingVsDirect: 0,
      remark: wasteNote
    });
  }

  let pendingScanRideIndices = [];
  let pendingScanCost = 0;

  function summarizeScanRideIndices(indices) {
    if (indices.length === 0) return '';
    const byDate = {};
    indices.forEach(idx => {
      const r = rides[idx];
      if (!byDate[r.dateStr]) byDate[r.dateStr] = [];
      byDate[r.dateStr].push(r);
    });
    return Object.keys(byDate).map(ds => {
      const arr = byDate[ds];
      const md = formatShortMD(ds);
      if (arr.length === arr[0].totalOnDay) return md;
      if (arr[0].totalOnDay === 2) {
        return arr[0].offset === 0 ? `${md}早` : `${md}下午`;
      }
      return `${md}(${arr.length}趟)`;
    }).join('、');
  }

  function flushPendingScansAsRemark() {
    if (pendingScanRideIndices.length === 0) return '';
    const text = summarizeScanRideIndices(pendingScanRideIndices) + `直接刷码(¥${Math.round(pendingScanCost * 10) / 10})`;
    pendingScanRideIndices = [];
    pendingScanCost = 0;
    return text;
  }

  function formatRideMoment(rideIdx, isEnd = false) {
    const r = rides[rideIdx];
    const md = formatShortMD(r.dateStr);
    if (r.totalOnDay === 2) {
      if (!isEnd && r.offset === 1) return `${md}下午`;
      if (isEnd && r.offset === 0) return `${md}早`;
    }
    return md;
  }

  for (let e = 0; e < rawEvents.length; e++) {
    const ev = rawEvents[e];
    if (ev.type === 'pass') {
      const preNote = flushPendingScansAsRemark();
      const firstR = rides[ev.startIdx];
      const lastR = rides[ev.endIdx - 1];
      const maxExpiryDayIdx = Math.min(days.length - 1, firstR.dayIndex + ev.pass.validDays - 1);
      const maxExpiryDateStr = days[maxExpiryDayIdx].dateStr;

      // 统计覆盖的工作日数和乘车趟数
      const coveredDaySet = new Set();
      for (let k = ev.startIdx; k < ev.endIdx; k++) {
        const rd = rides[k];
        coveredDaySet.add(rd.dayIndex);
        if (dayStates[rd.dateStr].type !== 'buy') {
          dayStates[rd.dateStr].type = 'pass';
          dayStates[rd.dateStr].passName = ev.pass.name;
        }
      }
      dayStates[firstR.dateStr].type = 'buy';
      dayStates[firstR.dateStr].passName = ev.pass.name;

      // 计算本周期如果直接刷码要花多少
      const coveredTrips = ev.endIdx - ev.startIdx;
      const directEquivalent = calcMonthlyCost(newSingleFare, coveredTrips, 90, 0.9).total;
      const saving = Math.round((directEquivalent - ev.pass.price) * 10) / 10;

      // 预看紧随其后的零散刷码过渡日，放进本行备注（类似图片 12.31刷卡）
      const postScanIndices = [];
      let postScanCost = 0;
      let lookAhead = e + 1;
      while (lookAhead < rawEvents.length && rawEvents[lookAhead].type === 'scan_single') {
        const sEv = rawEvents[lookAhead];
        const sr = rides[sEv.startIdx];
        dayStates[sr.dateStr].type = 'scan';
        postScanIndices.push(sEv.startIdx);
        postScanCost += sEv.cost;
        e = lookAhead; // consume
        lookAhead++;
      }

      const remarks = [];
      if (preNote) remarks.push(`此前${preNote}`);
      if (firstR.offset > 0) remarks.push(`${formatShortMD(firstR.dateStr)}下午买新卡`);
      if (postScanIndices.length > 0) {
        remarks.push(`到期后 ${summarizeScanRideIndices(postScanIndices)} 刷码过渡(¥${Math.round(postScanCost * 10) / 10})`);
      }

      // 如果次数在31天到期前就提前用完了，明确标出“实际用完日 (有效期至X.X)”，避免和下一期起始日看起来重叠
      let expiryDisplay = formatShortMD(maxExpiryDateStr);
      if (lastR.dayIndex < maxExpiryDayIdx) {
        if (lastR.offset === 0 && lastR.totalOnDay === 2) {
          expiryDisplay = `${formatShortMD(lastR.dateStr)}早 (有效期至${formatShortMD(maxExpiryDateStr)})`;
        } else {
          expiryDisplay = `${formatShortMD(lastR.dateStr)}用完 (有效期至${formatShortMD(maxExpiryDateStr)})`;
        }
      } else if (lastR.offset === 0 && lastR.totalOnDay === 2) {
        expiryDisplay = `${formatShortMD(lastR.dateStr)}早`;
      }

      schedule.push({
        periodIndex: schedule.filter(s => !s.isExisting).length + 1,
        monthLabel: `${firstR.dateStr.slice(5, 7).replace(/^0/, '')}月`,
        buyDateStr: firstR.dateStr,
        buyDisplay: formatRideMoment(ev.startIdx, false),
        expiryDateStr: maxExpiryDateStr,
        expiryDisplay,
        workdays: coveredDaySet.size,
        coveredTrips,
        passName: ev.pass.name,
        passId: ev.pass.id,
        isPass: true,
        cost: ev.pass.price,
        savingVsDirect: saving,
        remark: remarks.join('；') || '完整覆盖本周期通勤'
      });
    } else if (ev.type === 'scan_single') {
      const sr = rides[ev.startIdx];
      dayStates[sr.dateStr].type = 'scan';
      pendingScanRideIndices.push(ev.startIdx);
      pendingScanCost += ev.cost;
    } else if (ev.type === 'scan_month') {
      flushPendingScansAsRemark();
      const firstR = rides[ev.startIdx];
      const lastR = rides[ev.endIdx - 1];
      const coveredDaySet = new Set();
      for (let k = ev.startIdx; k < ev.endIdx; k++) {
        const rd = rides[k];
        coveredDaySet.add(rd.dayIndex);
        dayStates[rd.dateStr].type = 'scan';
      }
      schedule.push({
        periodIndex: schedule.filter(s => !s.isExisting).length + 1,
        monthLabel: `${firstR.monthKey.split('-')[1]}月`,
        buyDateStr: firstR.dateStr,
        buyDisplay: `${formatShortMD(firstR.dateStr)}起`,
        expiryDateStr: lastR.dateStr,
        expiryDisplay: formatShortMD(lastR.dateStr),
        workdays: coveredDaySet.size,
        coveredTrips: ev.count,
        passName: '直接刷码(满90九折)',
        passId: 'direct',
        isPass: false,
        cost: ev.cost,
        savingVsDirect: 0,
        remark: '本月次卡不划算，直接刷乘车码最省'
      });
    }
  }

  if (pendingScanRideIndices.length > 0) {
    const firstPending = rides[pendingScanRideIndices[0]];
    const lastPending = rides[pendingScanRideIndices[pendingScanRideIndices.length - 1]];
    schedule.push({
      periodIndex: schedule.filter(s => !s.isExisting).length + 1,
      monthLabel: '期末',
      buyDateStr: lastPending.dateStr,
      buyDisplay: '-',
      expiryDateStr: lastPending.dateStr,
      expiryDisplay: '-',
      workdays: new Set(pendingScanRideIndices.map(idx => rides[idx].dayIndex)).size,
      coveredTrips: pendingScanRideIndices.length,
      passName: '零星刷码过渡',
      passId: 'direct',
      isPass: false,
      cost: Math.round(pendingScanCost * 10) / 10,
      savingVsDirect: 0,
      remark: `${summarizeScanRideIndices(pendingScanRideIndices)} 直接刷码`
    });
  }

  // 6. 对比基准 A：调价前全年 & 调价后全年无脑直接刷码总花费（逐个自然月算满70/满90打9折）
  let oldAnnualTotalCost = 0;
  let directScanTotalCost = 0;
  let mPtr = startRideIdx;
  while (mPtr < totalRides) {
    const mEnd = monthEndRideIdx[mPtr];
    const cnt = mEnd - mPtr;
    if (oldSingleFare > 0) {
      oldAnnualTotalCost += calcMonthlyCost(oldSingleFare, cnt, 70, 0.9).total;
    }
    directScanTotalCost += calcMonthlyCost(newSingleFare, cnt, 90, 0.9).total;
    mPtr = mEnd;
  }
  oldAnnualTotalCost = Math.round(oldAnnualTotalCost * 10) / 10;
  directScanTotalCost = Math.round(directScanTotalCost * 10) / 10;

  // 7. 对比基准 B：按自然月固定1号盲买最省次卡（不跳过假期/31号）
  let fixedMonthlyTotalCost = 0;
  mPtr = startRideIdx;
  while (mPtr < totalRides) {
    const mEnd = monthEndRideIdx[mPtr];
    const cnt = mEnd - mPtr;
    const dCost = calcMonthlyCost(newSingleFare, cnt, 90, 0.9).total;
    const evPass = evaluatePassOptions(newSingleFare, cnt, dCost, dCost);
    fixedMonthlyTotalCost += evPass.bestOption.monthlyCost;
    mPtr = mEnd;
  }
  fixedMonthlyTotalCost = Math.round(fixedMonthlyTotalCost * 10) / 10;

  const optimalTotalCost = Math.round(dp[startRideIdx] * 10) / 10;
  const annualWorkdays = days.filter(d => d.isWork).length;

  return {
    days,
    schedule,
    dayStates,
    existingPassSummary,
    summary: {
      oldAnnualTotalCost,
      totalCost: optimalTotalCost,
      directScanTotalCost,
      fixedMonthlyTotalCost,
      annualWorkdays,
      totalRides,
      savingVsDirect: Math.round((directScanTotalCost - optimalTotalCost) * 10) / 10,
      savingVsFixed: Math.round((fixedMonthlyTotalCost - optimalTotalCost) * 10) / 10,
      firstAction: schedule.find(s => !s.isExisting) || (schedule.length > 0 ? schedule[0] : null)
    }
  };
}

// 导出全局对象
window.MetroCalculator = {
  calcOldFare,
  calcNewFare,
  calcMonthlyCost,
  findShortestPath,
  evaluatePassOptions,
  calcHolidayAndAnnualModel,
  calc12MonthsBreakdown,
  solveOptimalPassSchedule,
  HOLIDAY_OVERRIDES_2026_2027,
  MONTH_PROFILES,
  METRO_PASSES
};
