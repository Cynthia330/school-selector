/**
 * 主应用控制器
 */

class GaokaoApp {
  constructor() {
    this.currentPage = 'home';
    this.schools = {};
    this.compareItems = [];
    this.init();
  }

  async init() {
    this.setupEventListeners();
    await this.loadInitialData();
  }

  setupEventListeners() {
    // 顶部搜索框
    const topSearch = document.getElementById('topSearch');
    if (topSearch) {
      topSearch.addEventListener('input', (e) => this.handleTopSearch(e));
      topSearch.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          const results = document.querySelectorAll('.search-result-item');
          if (results.length > 0) {
            results[0].click();
          }
        }
      });
    }
  }

  async loadInitialData() {
    try {
      this.schools = await dataLoader.getSchools();
      this.populateProvinceFilter();
      console.log('✅ 初始数据加载完成');
    } catch (err) {
      console.error('❌ 初始化失败:', err);
    }
  }

  populateProvinceFilter() {
    const provinces = new Set();
    for (const school of Object.values(this.schools)) {
      if (school.province) provinces.add(school.province);
    }
    const select = document.getElementById('rankProvince');
    if (!select) return;
    Array.from(provinces).sort((a, b) => a.localeCompare(b, 'zh')).forEach(p => {
      const opt = document.createElement('option');
      opt.value = p;
      opt.textContent = p;
      select.appendChild(opt);
    });
  }

  /**
   * 页面导航
   */
  goHome() {
    this.goTo('home');
  }

  goTo(page) {
    // 隐藏所有页面
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));

    // 显示目标页面
    const pageMap = {
      'home': 'homePage',
      'school-search': 'schoolPage',
      'rank-recommend': 'rankRecommendPage',
      'major-trend': 'majorTrendPage',
      'major-compare': 'majorComparePage',
    };

    const targetId = pageMap[page];
    if (targetId) {
      document.getElementById(targetId).classList.add('active');
      this.currentPage = page;

      // 隐藏搜索下拉
      document.getElementById('schoolSearchDropdown').style.display = 'none';
    }
  }

  /**
   * 顶部搜索处理
   */
  async handleTopSearch(e) {
    const keyword = e.target.value.trim();
    const dropdown = document.getElementById('schoolSearchDropdown');
    const resultsDiv = document.getElementById('searchResults');

    if (!keyword) {
      dropdown.style.display = 'none';
      return;
    }

    try {
      const results = await dataLoader.searchSchools(keyword);

      resultsDiv.innerHTML = results.slice(0, 10).map(name => {
        const school = this.schools[name] || {};
        return `
          <div class="search-result-item" onclick="app.showSchool('${name.replace(/'/g, "\\'")}')">
            <div class="search-result-school">${name}</div>
            <div class="search-result-info">
              ${school.city || ''} · ${school.type || ''}
            </div>
          </div>
        `;
      }).join('');

      dropdown.style.display = results.length > 0 ? 'block' : 'none';
    } catch (err) {
      console.error('Search error:', err);
      dropdown.style.display = 'none';
    }
  }

  async handleSchoolPageSearch(e) {
    const keyword = e.target.value.trim();
    const resultsDiv = document.getElementById('schoolPageResults');

    if (!keyword) {
      resultsDiv.innerHTML = '';
      return;
    }

    try {
      const results = await dataLoader.searchSchools(keyword);
      resultsDiv.innerHTML = results.slice(0, 10).map(name => {
        const school = this.schools[name] || {};
        return `
          <div class="search-result-item" onclick="app.showSchool('${name.replace(/'/g, "\\'")}')">
            <div class="search-result-school">${name}</div>
            <div class="search-result-info">${school.city || ''} · ${school.type || ''}</div>
          </div>
        `;
      }).join('');
    } catch (err) {
      resultsDiv.innerHTML = '';
    }
  }

  async showSchool(schoolName) {
    this.goTo('school-search');
    const detailDiv = document.getElementById('schoolDetail');
    detailDiv.innerHTML = '<p style="text-align:center;padding:2rem;">加载中...</p>';

    try {
      const school = this.schools[schoolName] || {};
      const plans = await dataLoader.getSchoolPlans2026(schoolName);
      const scoreHistory = await dataLoader.getSchoolScoreHistory(schoolName);
      const admissionHistory = await dataLoader.getSchoolAdmissionHistory(schoolName);

      this.currentSchoolData = { schoolName, school, plans, scoreHistory, admissionHistory };

      this.renderSchoolDetail();

      document.getElementById('schoolSearchDropdown').style.display = 'none';
      document.getElementById('topSearch').value = '';
      const pageInput = document.getElementById('schoolSearchInput');
      if (pageInput) pageInput.value = '';
      document.getElementById('schoolPageResults').innerHTML = '';
    } catch (err) {
      console.error('Error showing school:', err);
      detailDiv.innerHTML = '<p style="color:red;">加载学校信息失败</p>';
    }
  }

  renderSchoolDetail() {
    const { schoolName, school, plans, scoreHistory, admissionHistory } = this.currentSchoolData;
    const detailDiv = document.getElementById('schoolDetail');

    // 统计数据
    const totalCount = plans.reduce((sum, p) => sum + (p.count || 0), 0);
    const majorSet = new Set(plans.map(p => p.major));
    const groupSet = new Set(plans.map(p => p.subject_require || '不限'));
    let bestRank = null;
    for (const lines of Object.values(scoreHistory)) {
      for (const l of lines) {
        if (l.min_rank && (!bestRank || l.min_rank < bestRank)) bestRank = l.min_rank;
      }
    }

    // 标签
    const tags = [];
    if (school.is_985) tags.push('<span class="sd-tag dark">985</span>');
    if (school.is_211) tags.push('<span class="sd-tag dark">211</span>');
    if (school.is_double_first) tags.push('<span class="sd-tag">双一流</span>');
    tags.push(`<span class="sd-tag">${school.nature || '公办'}</span>`);
    tags.push(`<span class="sd-tag">${school.province || ''}</span>`);
    if (plans.length > 0) tags.push('<span class="sd-tag green">有2026计划</span>');

    // 构建专业数据表（合并2026计划 + 历年分数）
    const majorData = this.buildMajorTable(plans, scoreHistory, admissionHistory);

    detailDiv.innerHTML = `
      <div class="sd-header">
        <div>
          <div class="sd-title">${schoolName}</div>
          <div class="sd-meta">所在地：${school.province || ''} ${school.city || ''} | 类型：${school.type || '-'} | ${school.website ? `<a href="${school.website}" target="_blank">官网</a>` : ''}</div>
        </div>
        <div class="sd-tags">${tags.join('')}</div>
      </div>

      <div class="sd-stats">
        <div class="sd-stat"><div class="sd-stat-label">2026专业数</div><div class="sd-stat-value">${majorSet.size}</div></div>
        <div class="sd-stat"><div class="sd-stat-label">2026计划人数</div><div class="sd-stat-value">${totalCount}</div></div>
        <div class="sd-stat"><div class="sd-stat-label">选科分组数</div><div class="sd-stat-value">${groupSet.size}</div></div>
        <div class="sd-stat"><div class="sd-stat-label">历史最高门槛位次</div><div class="sd-stat-value">${bestRank || '-'}</div></div>
      </div>

      <div class="sd-filters">
        <label>选科：</label>
        <select id="sdSubjectFilter" onchange="app.renderSchoolDetail()">
          <option value="">全部</option>
          ${Array.from(groupSet).sort().map(s => `<option value="${s}">${s}</option>`).join('')}
        </select>
        <label>排序：</label>
        <select id="sdSort" onchange="app.renderSchoolDetail()">
          <option value="rank-asc">位次 低→高(难→易)</option>
          <option value="rank-desc">位次 高→低(易→难)</option>
          <option value="name">专业名称</option>
        </select>
      </div>

      <div class="sd-summary">
        以2026招生计划为主线：${majorSet.size} 个专业，合计计划 ${totalCount} 人
      </div>

      <div class="sd-table-wrap">
        <table class="sd-table">
          <thead>
            <tr>
              <th class="col-major">专业</th>
              <th class="col-plan">2026计划</th>
              <th class="col-year">2024</th>
              <th class="col-year">2023</th>
              <th class="col-year">2022</th>
              <th class="col-year">2021</th>
              <th class="col-trend">趋势</th>
            </tr>
          </thead>
          <tbody>
            ${this.renderMajorRows(majorData)}
          </tbody>
        </table>
      </div>
    `;
  }

  buildMajorTable(plans, scoreHistory, admissionHistory) {
    const subjectFilter = document.getElementById('sdSubjectFilter')?.value || '';
    const sortMode = document.getElementById('sdSort')?.value || 'rank-asc';

    // 以2026计划为主线
    const majorMap = {};
    for (const p of plans) {
      if (subjectFilter && (p.subject_require || '不限') !== subjectFilter) continue;
      const key = p.major;
      if (!majorMap[key]) {
        majorMap[key] = { major: p.major, plans: [], scores: {} };
      }
      majorMap[key].plans.push(p);
    }

    // 填充历年分数
    const years = [2024, 2023, 2022, 2021];
    for (const year of years) {
      const lines = scoreHistory[year] || [];
      for (const line of lines) {
        if (majorMap[line.major]) {
          if (!majorMap[line.major].scores[year]) {
            majorMap[line.major].scores[year] = line;
          }
        }
      }
    }

    let result = Object.values(majorMap);

    // 排序
    if (sortMode === 'rank-asc') {
      result.sort((a, b) => {
        const ra = a.scores[2024]?.min_rank || a.scores[2023]?.min_rank || 999999;
        const rb = b.scores[2024]?.min_rank || b.scores[2023]?.min_rank || 999999;
        return ra - rb;
      });
    } else if (sortMode === 'rank-desc') {
      result.sort((a, b) => {
        const ra = a.scores[2024]?.min_rank || a.scores[2023]?.min_rank || 0;
        const rb = b.scores[2024]?.min_rank || b.scores[2023]?.min_rank || 0;
        return rb - ra;
      });
    } else {
      result.sort((a, b) => a.major.localeCompare(b.major, 'zh'));
    }

    return result;
  }

  renderMajorRows(majorData) {
    if (majorData.length === 0) return '<tr><td colspan="7" style="text-align:center;">暂无数据</td></tr>';

    return majorData.map(item => {
      const p = item.plans[0];
      const totalCount = item.plans.reduce((s, x) => s + (x.count || 0), 0);

      // 计划信息
      const planHtml = `
        <div class="plan-info">
          <div><span class="mini-tag">${p.batch || '本科批'}</span> <span class="mini-tag blue">${p.subject_require || '不限'}</span></div>
          <div>计划 ${totalCount} 人 | ${p.duration || 4}年 | ${p.tuition || '-'}元</div>
        </div>
      `;

      // 各年分数
      const years = [2024, 2023, 2022, 2021];
      const yearCells = years.map(y => {
        const s = item.scores[y];
        if (!s) return '<td class="col-year">—</td>';
        return `<td class="col-year"><div class="year-score">${s.min_score || '-'}分</div><div class="year-rank">${s.min_rank || '-'}位</div></td>`;
      }).join('');

      // 趋势计算
      const trendHtml = this.calcTrend(item.scores);

      return `<tr>
        <td class="col-major"><div class="major-name">${item.major}</div></td>
        <td class="col-plan">${planHtml}</td>
        ${yearCells}
        <td class="col-trend">${trendHtml}</td>
      </tr>`;
    }).join('');
  }

  calcTrend(scores) {
    const ranks = [];
    for (const y of [2021, 2022, 2023, 2024]) {
      if (scores[y]?.min_rank) ranks.push({ year: y, rank: scores[y].min_rank });
    }
    if (ranks.length < 2) return '<span class="trend-na">数据不足</span>';

    const first = ranks[0].rank;
    const last = ranks[ranks.length - 1].rank;
    const diff = last - first;
    const pct = Math.abs(diff / first * 100).toFixed(0);

    let label, cls;
    if (Math.abs(diff) <= first * 0.1) {
      label = '位次稳定';
      cls = 'trend-stable';
    } else if (diff > 0) {
      label = `位次+${diff}`;
      cls = 'trend-down';
    } else {
      label = `位次${diff}`;
      cls = 'trend-up';
    }

    return `<span class="${cls}">${label}</span>`;
  }

  async recommendByRank() {
    const rank = parseInt(document.getElementById('rankInput').value);
    if (!rank || rank < 1 || rank > 200000) {
      alert('请输入有效的位次（1-200000）');
      return;
    }

    const resultDiv = document.getElementById('recommendResult');
    resultDiv.innerHTML = '<p style="text-align:center;padding:2rem;">正在匹配中...</p>';

    try {
      const t = Date.now();
      const [scoresRes, plansRes] = await Promise.all([
        fetch('data/scores/scores_2024.json?t=' + t),
        fetch('data/plans_2026.json?t=' + t)
      ]);
      const scores2024 = await scoresRes.json();
      const plans2026 = await plansRes.json();

      const subjectFilter = document.getElementById('rankSubject').value;
      const provinceFilter = document.getElementById('rankProvince').value;
      const levelFilter = document.getElementById('rankLevel').value;
      const only2026 = document.getElementById('rankOnly2026').checked;
      const schools = this.schools || {};

      // 筛选范围: 冲(位次比你小 即更难, rank*0.1 ~ rank), 稳(rank ~ rank*2), 保(rank*2 ~ rank*3)
      const rushMin = Math.max(1, Math.floor(rank * 0.3));
      const rushMax = rank;
      const stableMin = rank;
      const stableMax = Math.floor(rank * 2);
      const safeMin = stableMax;
      const safeMax = Math.floor(rank * 3);

      // 按学校建立2026计划索引
      const plansBySchoolMajor = {};
      for (const p of plans2026) {
        const key = p.school_name + '||' + p.major;
        if (!plansBySchoolMajor[key]) plansBySchoolMajor[key] = [];
        plansBySchoolMajor[key].push(p);
      }

      // 匹配专业: 在位次范围内的2024专业分数线
      const schoolMap = {};

      for (const line of scores2024) {
        if (!line.min_rank || !line.school_name) continue;

        // 位次范围: rushMin ~ safeMax
        if (line.min_rank < rushMin || line.min_rank > safeMax) continue;

        // 选科筛选
        if (subjectFilter) {
          const sr = (line.subject_require || '').toLowerCase();
          if (subjectFilter === '物理') {
            if (!sr.includes('物理') && sr !== '不限' && sr !== '') continue;
          } else if (subjectFilter === '物+化') {
            if (!sr.includes('物理') || !sr.includes('化学')) continue;
          } else if (subjectFilter === '历史') {
            if (!sr.includes('历史') && sr !== '不限' && sr !== '') continue;
          } else if (subjectFilter === '不限') {
            if (sr !== '不限' && sr !== '') continue;
          } else if (subjectFilter === '化/生') {
            if (!sr.includes('化学') && !sr.includes('生物') && sr !== '不限' && sr !== '') continue;
          } else if (subjectFilter === '政治') {
            if (!sr.includes('政治') && sr !== '不限' && sr !== '') continue;
          }
        }

        const schoolInfo = schools[line.school_name] || {};

        // 省份筛选
        if (provinceFilter && schoolInfo.province !== provinceFilter) continue;

        // 层次筛选
        if (levelFilter === '985' && !schoolInfo.is_985) continue;
        if (levelFilter === '211' && !schoolInfo.is_211) continue;
        if (levelFilter === '双一流' && !schoolInfo.is_double_first) continue;

        // 只看有2026计划
        const planKey = line.school_name + '||' + line.major;
        const majorPlans = plansBySchoolMajor[planKey] || [];
        if (only2026 && majorPlans.length === 0) continue;

        // 聚合到学校
        if (!schoolMap[line.school_name]) {
          schoolMap[line.school_name] = {
            name: line.school_name,
            info: schoolInfo,
            majors: [],
          };
        }

        schoolMap[line.school_name].majors.push({
          major: line.major,
          min_score: line.min_score,
          min_rank: line.min_rank,
          subject_require: line.subject_require || '不限',
          batch: line.batch,
          rankDiff: line.min_rank - rank,
          plans: majorPlans,
        });
      }

      // 分层
      const rush = [], stable = [], safe = [];

      for (const school of Object.values(schoolMap)) {
        // 用该校最低位次(最难的专业)判断分层
        const bestRank = Math.min(...school.majors.map(m => m.min_rank));
        school.bestRank = bestRank;
        school.majors.sort((a, b) => a.min_rank - b.min_rank);

        const totalPlanCount = school.majors.reduce((s, m) => s + m.plans.reduce((ss, p) => ss + (p.count || 0), 0), 0);
        school.totalPlanCount = totalPlanCount;
        school.planMajorCount = school.majors.filter(m => m.plans.length > 0).length;

        if (bestRank < rank) {
          rush.push(school);
        } else if (bestRank < rank * 2) {
          stable.push(school);
        } else {
          safe.push(school);
        }
      }

      rush.sort((a, b) => a.bestRank - b.bestRank);
      stable.sort((a, b) => a.bestRank - b.bestRank);
      safe.sort((a, b) => a.bestRank - b.bestRank);

      this.userRank = rank;
      this._recSchoolMap = schoolMap;
      this.displayRecommendation(rush, stable, safe);
    } catch (err) {
      console.error('Recommendation error:', err);
      resultDiv.innerHTML = '<p style="color:red;">推荐失败: ' + err.message + '</p>';
    }
  }

  displayRecommendation(rush, stable, safe) {
    const resultDiv = document.getElementById('recommendResult');
    const total = rush.length + stable.length + safe.length;

    resultDiv.innerHTML = `
      <div class="rec-summary">
        <div class="rec-summary-title">位次 ${this.userRank.toLocaleString()} 推荐结果</div>
        <div class="rec-summary-desc">参考2024年历史最低位次，已聚合为 ${total} 所院校</div>
      </div>

      <div class="rec-stats">
        <div class="rec-stat rush"><div class="rec-stat-label">冲一冲</div><div class="rec-stat-value">${rush.length}</div><div class="rec-stat-unit">所院校</div></div>
        <div class="rec-stat stable"><div class="rec-stat-label">稳一稳</div><div class="rec-stat-value">${stable.length}</div><div class="rec-stat-unit">所院校</div></div>
        <div class="rec-stat safe"><div class="rec-stat-label">保一保</div><div class="rec-stat-value">${safe.length}</div><div class="rec-stat-unit">所院校</div></div>
      </div>

      ${this.renderTier('冲一冲', '历史门槛位次更靠前，风险较高', rush, 'rush')}
      ${this.renderTier('稳一稳', '历史门槛位次接近你的位次，录取概率较高', stable, 'stable')}
      ${this.renderTier('保一保', '历史门槛位次低于你的位次，较为稳妥', safe, 'safe')}
    `;
  }

  renderTier(title, desc, schools, cls) {
    if (schools.length === 0) return '';
    const shown = schools.slice(0, 15);
    return `
      <div class="rec-tier">
        <div class="rec-tier-header">
          <span class="rec-tier-tag ${cls}">${title}</span>
          <span class="rec-tier-desc">${desc}</span>
          <span class="rec-tier-count">${schools.length} 所</span>
        </div>
        ${shown.map(s => this.renderRecSchoolCard(s)).join('')}
        ${schools.length > 15 ? `<div class="rec-more">还有 ${schools.length - 15} 所院校未显示</div>` : ''}
      </div>
    `;
  }

  renderRecSchoolCard(school) {
    const info = school.info;
    const tags = [];
    if (info.is_985) tags.push('985');
    if (info.is_211) tags.push('211');
    if (info.nature) tags.push(info.nature);
    if (info.province) tags.push(info.province);

    const rankRange = school.majors.length > 1
      ? `${Math.min(...school.majors.map(m => m.min_rank)).toLocaleString()} - ${Math.max(...school.majors.map(m => m.min_rank)).toLocaleString()}位`
      : `${school.majors[0].min_rank.toLocaleString()}位`;

    const shownMajors = school.majors.slice(0, 3);
    const hiddenCount = school.majors.length - 3;

    return `
      <div class="rec-school-card">
        <div class="rec-school-header" onclick="app.toggleRecSchool(this)">
          <div class="rec-school-name"><a href="#" onclick="event.stopPropagation();app.showSchool('${school.name.replace(/'/g, "\\'")}')">${school.name}</a></div>
          <div class="rec-school-badges">
            <span class="rec-badge">匹配专业 ${school.majors.length} 个</span>
            <span class="rec-badge">位次范围 ${rankRange}</span>
            ${school.planMajorCount > 0 ? `<span class="rec-badge green">${school.planMajorCount}个专业有2026计划 | 计划${school.totalPlanCount}人</span>` : ''}
          </div>
          <div class="rec-school-tags">${tags.map(t => `<span class="rec-tag">${t}</span>`).join('')}</div>
        </div>
        <div class="rec-school-body">
          <table class="rec-major-table">
            <thead>
              <tr>
                <th>专业</th>
                <th>历史录取(2024)</th>
                <th>相对你的位次</th>
                <th>2026计划参考</th>
              </tr>
            </thead>
            <tbody>
              ${shownMajors.map(m => this.renderRecMajorRow(m)).join('')}
            </tbody>
          </table>
          ${hiddenCount > 0 ? `<div class="rec-expand" onclick="app.expandRecSchool(this, '${school.name.replace(/'/g, "\\'")}')">展开全部专业（另外 ${hiddenCount} 个）</div>` : ''}
        </div>
      </div>
    `;
  }

  renderRecMajorRow(m) {
    const diffAbs = Math.abs(m.rankDiff);
    const diffLabel = m.rankDiff < 0
      ? `<span class="rank-diff-high">高 ${diffAbs.toLocaleString()} 位</span>`
      : `<span class="rank-diff-low">低 ${diffAbs.toLocaleString()} 位</span>`;

    const planInfo = m.plans.length > 0
      ? m.plans.map(p => `${p.batch || '本科批'} | 计划${p.count}人 | ${p.subject_require || '不限'}`).join('<br>')
      : '<span style="color:#ccc">无2026计划</span>';

    return `
      <tr>
        <td>
          <div class="rec-major-name">${m.major}</div>
          <div class="rec-major-meta">${m.batch || ''} | ${m.subject_require}</div>
        </td>
        <td>
          <div class="rec-major-score">${m.min_score || '-'}分</div>
          <div class="rec-major-rank">${m.min_rank.toLocaleString()}位</div>
        </td>
        <td>${diffLabel}</td>
        <td class="rec-plan-cell">${planInfo}</td>
      </tr>
    `;
  }

  toggleRecSchool(header) {
    const card = header.closest('.rec-school-card');
    card.classList.toggle('expanded');
  }

  expandRecSchool(el, schoolName) {
    const card = el.closest('.rec-school-card');
    const tbody = card.querySelector('tbody');
    const school = this.findRecSchool(schoolName);
    if (!school) return;

    tbody.innerHTML = school.majors.map(m => this.renderRecMajorRow(m)).join('');
    el.remove();
  }

  findRecSchool(name) {
    return this._recSchoolMap?.[name];
  }

  /**
   * 专业趋势搜索
   */
  async searchMajors() {
    const keyword = document.getElementById('majorSearchInput').value.trim();

    if (!keyword || keyword.length < 2) {
      document.getElementById('majorTrendResult').innerHTML = '<p>请输入专业名称（至少2个字符）</p>';
      return;
    }

    try {
      const results = await dataLoader.searchMajor(keyword);
      this.displayMajorTrend(results, keyword);
    } catch (err) {
      console.error('Major search error:', err);
      alert('搜索专业失败');
    }
  }

  displayMajorTrend(results, keyword) {
    const resultDiv = document.getElementById('majorTrendResult');

    if (Object.keys(results).length === 0) {
      resultDiv.innerHTML = '<p>未找到相关专业</p>';
      return;
    }

    const schools = Object.entries(results).slice(0, 5);

    resultDiv.innerHTML = `
      <p>找到 ${Object.keys(results).length} 所院校开设"${keyword}"相关专业</p>
      <div id="majorChartContainer" class="chart-container"></div>
      <div class="table-responsive">
        <table>
          <thead>
            <tr>
              <th>院校</th>
              ${[2024, 2023, 2022, 2021, 2020].map(y => `<th>${y}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${schools.map(([school, majors]) => `
              <tr>
                <td><strong>${school}</strong></td>
                ${[2024, 2023, 2022, 2021, 2020].map(y => {
                  const major = Object.values(majors)[0];
                  const data = major?.[y];
                  return `<td>${data?.min_rank || '-'}</td>`;
                }).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  /**
   * 添加对比项
   */
  async addCompareItem() {
    const schoolName = prompt('输入学校名称：');
    if (!schoolName) return;

    const schools = await dataLoader.searchSchools(schoolName);
    if (schools.length === 0) {
      alert('学校未找到');
      return;
    }

    const selected = schools[0];
    const majorName = prompt(`输入${selected}的专业名称：`);
    if (!majorName) return;

    this.compareItems.push({ school: selected, major: majorName });
    this.updateComparePanel();
  }

  updateComparePanel() {
    const itemsDiv = document.getElementById('compareItems');

    itemsDiv.innerHTML = this.compareItems
      .map((item, idx) => `
        <div class="compare-item">
          <div class="compare-item-text">
            <div>${item.school}</div>
            <div style="font-size: 0.85rem; color: #666;">${item.major}</div>
          </div>
          <button class="compare-item-remove" onclick="app.removeCompareItem(${idx})">✕</button>
        </div>
      `).join('');

    if (this.compareItems.length > 0) {
      document.querySelector('.compare-controls .btn-primary').style.display = 'inline-block';
    }
  }

  removeCompareItem(idx) {
    this.compareItems.splice(idx, 1);
    this.updateComparePanel();
  }
}

// 全局应用实例
const app = new GaokaoApp();
