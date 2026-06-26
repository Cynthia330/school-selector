/**
 * 图表工具函数 - 基于Chart.js
 */

const chartColors = [
  '#0066cc',
  '#ff6b6b',
  '#51cf66',
  '#ffd43b',
  '#a78bfa',
  '#06b6d4',
  '#f97316',
  '#ec4899',
];

class ChartUtil {
  /**
   * 创建历年分数线折线图
   */
  static createLineChart(elementId, title, data, yAxisLabel = '最低分') {
    const ctx = document.getElementById(elementId).getContext('2d');

    const years = Object.keys(data).sort();
    const scores = years.map(y => data[y]?.score || null);

    return new Chart(ctx, {
      type: 'line',
      data: {
        labels: years,
        datasets: [{
          label: yAxisLabel,
          data: scores,
          borderColor: '#0066cc',
          backgroundColor: 'rgba(0, 102, 204, 0.1)',
          fill: true,
          tension: 0.4,
          pointRadius: 6,
          pointHoverRadius: 8,
          pointBackgroundColor: '#0066cc',
          pointBorderColor: '#fff',
          pointBorderWidth: 2,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true,
            position: 'top',
          },
          title: {
            display: !!title,
            text: title,
            font: { size: 14 }
          }
        },
        scales: {
          y: {
            beginAtZero: false,
            title: {
              display: true,
              text: yAxisLabel
            }
          }
        }
      }
    });
  }

  /**
   * 创建多条线对比图（用于专业趋势）
   */
  static createMultiLineChart(elementId, title, dataSets, xAxisLabel = '年份', yAxisLabel = '最低位次') {
    const ctx = document.getElementById(elementId).getContext('2d');

    // 收集所有年份
    const allYears = new Set();
    dataSets.forEach(ds => {
      Object.keys(ds.data).forEach(y => allYears.add(y));
    });
    const years = Array.from(allYears).sort();

    // 构建datasets
    const datasets = dataSets.map((ds, idx) => ({
      label: ds.label,
      data: years.map(y => ds.data[y] || null),
      borderColor: chartColors[idx % chartColors.length],
      backgroundColor: `${chartColors[idx % chartColors.length]}20`,
      fill: false,
      tension: 0.4,
      pointRadius: 4,
      pointHoverRadius: 6,
    }));

    return new Chart(ctx, {
      type: 'line',
      data: {
        labels: years,
        datasets
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true,
            position: 'top',
          },
          title: {
            display: !!title,
            text: title,
            font: { size: 14 }
          }
        },
        scales: {
          y: {
            title: {
              display: true,
              text: yAxisLabel
            }
          },
          x: {
            title: {
              display: true,
              text: xAxisLabel
            }
          }
        }
      }
    });
  }

  /**
   * 创建柱状对比图
   */
  static createBarChart(elementId, title, dataSets, yAxisLabel = '最低位次') {
    const ctx = document.getElementById(elementId).getContext('2d');

    const datasets = dataSets.map((ds, idx) => ({
      label: ds.label,
      data: ds.data,
      backgroundColor: chartColors[idx % chartColors.length],
    }));

    // 收集所有类别
    const allLabels = new Set();
    dataSets.forEach(ds => {
      ds.labels.forEach(l => allLabels.add(l));
    });
    const labels = Array.from(allLabels);

    return new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true,
            position: 'top',
          },
          title: {
            display: !!title,
            text: title,
            font: { size: 14 }
          }
        },
        scales: {
          y: {
            title: {
              display: true,
              text: yAxisLabel
            }
          }
        }
      }
    });
  }

  /**
   * 创建散点图（位次vs学校）
   */
  static createScatterChart(elementId, title, schools, yAxisLabel = '最低位次') {
    const ctx = document.getElementById(elementId).getContext('2d');

    const data = schools.map((school, idx) => ({
      x: idx,
      y: school.min_rank || 0,
      label: school.name,
    }));

    return new Chart(ctx, {
      type: 'bubble',
      data: {
        datasets: [{
          label: '学校位次分布',
          data: data.map((d, idx) => ({
            x: idx,
            y: d.y,
            r: 15
          })),
          backgroundColor: '#0066cc80',
          borderColor: '#0066cc',
          borderWidth: 2,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          tooltip: {
            callbacks: {
              label: (context) => {
                const idx = context.dataIndex;
                return schools[idx]?.name || '';
              }
            }
          },
          title: {
            display: !!title,
            text: title,
            font: { size: 14 }
          }
        },
        scales: {
          y: {
            title: {
              display: true,
              text: yAxisLabel
            }
          },
          x: {
            display: false
          }
        }
      }
    });
  }

  /**
   * 格式化数字（位次、分数等）
   */
  static formatNumber(num, type = 'number') {
    if (!num && num !== 0) return '-';
    if (type === 'rank' && num > 10000) {
      return Math.round(num / 1000) + 'k';
    }
    return num.toString();
  }
}
