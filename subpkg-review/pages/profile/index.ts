/**
 * subpkg-review/pages/profile/index.ts
 *
 * 个人档案页
 * - 用户昵称/头像
 * - 学习统计（streak、总天数、总时长）
 * - 关于/版本信息
 */

interface PageData {
  nickname: string;
  avatarUrl: string;
  streak: number;
  totalDays: number;
  totalMinutes: number;
  version: string;
}

const DEFAULT_AVATAR = '';

Page({
  data: {
    nickname: '学习者',
    avatarUrl: DEFAULT_AVATAR,
    streak: 0,
    totalDays: 0,
    totalMinutes: 0,
    version: '1.0.0',
  } as PageData,

  async onLoad() {
    this._loadStats();
  },

  async onShow() {
    this._loadStats();
  },

  async _loadStats() {
    try {
      // 拉今日进度
      const res = await wx.cloud.callFunction({
        name: 'daily-log',
        data: { action: 'query' },
      });
      const result = res.result as {
        ok: boolean;
        streak: number;
        todayProgress: { started: boolean; completed: boolean; modules: string[] };
        error?: string;
      };

      if (result.ok) {
        this.setData({ streak: result.streak || 0 });
      }
    } catch (err) {
      console.error('[profile] load stats failed', err);
    }

    // 本地缓存中读取累计数据（后续可从数据库拉）
    try {
      const stats = wx.getStorageSync<{ totalDays: number; totalMinutes: number }>('profile_stats');
      if (stats) {
        this.setData({
          totalDays: stats.totalDays || 0,
          totalMinutes: stats.totalMinutes || 0,
        });
      }
    } catch {
      // ignore
    }
  },

  onTapBack() {
    wx.navigateBack();
  },

  onTapEditName() {
    wx.showModal({
      title: '修改昵称',
      editable: true,
      placeholderText: '输入你的昵称',
      success: (res) => {
        if (res.confirm && res.content) {
          this.setData({ nickname: res.content.trim() || '学习者' });
          wx.setStorageSync('profile_nickname', this.data.nickname);
        }
      },
    });
  },

  onChooseAvatar(e: WechatMiniprogram.CustomEvent) {
    const url = e.detail.avatarUrl;
    if (url) {
      this.setData({ avatarUrl: url });
      wx.setStorageSync('profile_avatar', url);
    }
  },
});
