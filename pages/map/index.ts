/**
 * pages/map/index.ts
 *
 * v4 定稿还原 · 路线图 · Map
 * - 60天点阵地图
 * - 当前进度标记
 * - 里程碑节点
 */

Page({
  data: {
    currentDay: 1,
    totalDays: 60,
    progressPct: 2,
    days: [] as Array<{ n: number; type: string }>,
    milestones: [
      { unit: 'U4', label: '基础对话' },
      { unit: 'U8', label: '独立出行' },
      { unit: 'U12', label: '职场生存' },
    ],
  },

  onLoad() {
    const days = [];
    for (let i = 1; i <= 60; i++) {
      let type: string;
      if (i === this.data.currentDay) {
        type = 'current';
      } else if (i < this.data.currentDay) {
        type = 'done';
      } else if (i % 5 === 0) {
        type = 'boss';
      } else if (i <= this.data.currentDay + 3) {
        type = 'near';
      } else {
        type = 'future';
      }
      days.push({ n: i, type });
    }
    this.setData({
      days,
      progressPct: Math.round((this.data.currentDay / this.data.totalDays) * 100),
    });
  },
});
