/**
 * 数据加载器 - 管理所有JSON数据的加载和缓存
 */

class DataLoader {
  constructor() {
    this.cache = {};
    this.basePath = 'data/';
  }

  async loadJSON(filename) {
    if (this.cache[filename]) {
      return this.cache[filename];
    }

    const url = this.basePath + filename + '?t=' + Date.now();
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to load ' + filename + ': ' + res.status);
    const data = await res.json();
    this.cache[filename] = data;
    return data;
  }

  /**
   * 加载院校基本信息
   */
  async getSchools() {
    return this.loadJSON('schools.json');
  }

  /**
   * 加载投档线数据
   */
  async getAdmissionLines() {
    return this.loadJSON('admission_lines.json');
  }

  /**
   * 加载一分一段表
   */
  async getRankTable() {
    return this.loadJSON('rank_table.json');
  }

  /**
   * 加载2026招生计划
   */
  async getPlans2026() {
    return this.loadJSON('plans_2026.json');
  }

  /**
   * 加载指定年份的专业分数线
   */
  async getScoreLines(year) {
    return this.loadJSON(`scores/scores_${year}.json`);
  }

  async rankToScore(rank, year) {
    const rankTable = await this.getRankTable();
    const yearStr = String(year || '2025');
    const yearData = rankTable[yearStr];

    if (!yearData || !Array.isArray(yearData) || yearData.length === 0) {
      console.error('No rank table data for year:', yearStr, 'available keys:', Object.keys(rankTable));
      return null;
    }

    for (let i = 0; i < yearData.length; i++) {
      if (yearData[i].cumulative >= rank) {
        return yearData[i].score;
      }
    }

    return yearData[yearData.length - 1].score;
  }

  /**
   * 分数转位次
   */
  async scoreToRank(score, year = 2025) {
    const rankTable = await this.getRankTable();
    const yearData = rankTable[year] || rankTable['2025'] || [];

    // 找到第一个不超过该分数的记录的累计人数
    let result = null;
    for (const entry of yearData) {
      if (entry.score <= score) {
        result = entry.cumulative;
        break;
      }
    }

    return result;
  }

  /**
   * 获取学校的所有投档线历史
   */
  async getSchoolAdmissionHistory(schoolName) {
    const lines = await this.getAdmissionLines();
    const results = [];

    for (const [key, data] of Object.entries(lines)) {
      if (data.name === schoolName) {
        results.push(data);
      }
    }

    return results;
  }

  /**
   * 获取学校的2026招生计划
   */
  async getSchoolPlans2026(schoolName) {
    const plans = await this.getPlans2026();
    return plans.filter(p => p.school_name === schoolName);
  }

  /**
   * 获取学校的历年分数线
   */
  async getSchoolScoreHistory(schoolName) {
    const history = {};

    for (let year = 2024; year >= 2017; year--) {
      try {
        const lines = await this.getScoreLines(year);
        const schoolLines = lines.filter(l => l.school_name === schoolName);
        if (schoolLines.length > 0) {
          history[year] = schoolLines;
        }
      } catch (err) {
        console.log(`No data for ${schoolName} in ${year}`);
      }
    }

    return history;
  }

  /**
   * 搜索学校
   */
  async searchSchools(keyword) {
    const schools = await this.getSchools();
    const plans = await this.getPlans2026();

    const keyword_lower = keyword.toLowerCase();
    const schoolNames = new Set();

    // 从学校基本信息中搜索
    Object.keys(schools)
      .filter(name => name.toLowerCase().includes(keyword_lower))
      .forEach(name => schoolNames.add(name));

    // 从招生计划中搜索
    plans
      .filter(p => p.school_name.toLowerCase().includes(keyword_lower))
      .forEach(p => schoolNames.add(p.school_name));

    // 转换为数组并排序
    return Array.from(schoolNames).sort((a, b) => {
      const aStartsWith = a.toLowerCase().startsWith(keyword_lower);
      const bStartsWith = b.toLowerCase().startsWith(keyword_lower);
      if (aStartsWith && !bStartsWith) return -1;
      if (!aStartsWith && bStartsWith) return 1;
      return a.localeCompare(b, 'zh');
    });
  }

  /**
   * 获取所有不重复的专业名称
   */
  async getAllMajors() {
    const majors = new Set();

    for (let year = 2024; year >= 2017; year--) {
      try {
        const lines = await this.getScoreLines(year);
        lines.forEach(l => {
          if (l.major) majors.add(l.major);
        });
      } catch (err) {
        // ignore
      }
    }

    return Array.from(majors).sort();
  }

  /**
   * 搜索专业，返回包含该专业的学校
   */
  async searchMajor(keyword) {
    const result = {};

    for (let year = 2024; year >= 2017; year--) {
      try {
        const lines = await this.getScoreLines(year);
        const filtered = lines.filter(l =>
          l.major.toLowerCase().includes(keyword.toLowerCase())
        );

        for (const line of filtered) {
          if (!result[line.school_name]) {
            result[line.school_name] = {};
          }
          if (!result[line.school_name][line.major]) {
            result[line.school_name][line.major] = {};
          }
          result[line.school_name][line.major][year] = {
            min_score: line.min_score,
            min_rank: line.min_rank,
          };
        }
      } catch (err) {
        // ignore
      }
    }

    return result;
  }
}

// 全局实例
const dataLoader = new DataLoader();
