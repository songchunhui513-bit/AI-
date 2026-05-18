/**
 * pages/completion/index.ts
 *
 * v4 定稿还原 · 完成页
 * - Day 完成印章动画
 * - 成就回顾
 * - Mira 寄语
 */

Page({
  data: {
    day: 1,
    dayLabel: 'DAY ONE',
    title: '落地',
    dateLabel: '',
    achievements: [
      '完成了 6 个场景学习',
      '学会了 5 个新词',
      '复述了登机广播',
    ],
  },

  onLoad() {
    const now = new Date();
    const m = now.getMonth() + 1;
    const d = now.getDate();
    const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const w = weekdays[now.getDay()];

    this.setData({
      dateLabel: `—— ${this.data.dayLabel} · ${now.getFullYear()}年${m}月${d}日 · ${w} ——`,
    });
  },

  onTapMap() {
    wx.switchTab({
      url: '/pages/map/index',
      fail: () => wx.reLaunch({ url: '/pages/map/index' }),
    });
  },

  onTapHome() {
    wx.switchTab({
      url: '/pages/home/index',
      fail: () => wx.reLaunch({ url: '/pages/home/index' }),
    });
  },
});
