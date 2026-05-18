/**
 * pages/splash/index.ts
 *
 * v4 定稿还原 · 护照封面
 * - 等待 loginPromise
 * - 点击「出发 · DAY ONE」后跳转
 */

const app = getApp<IAppOption>();

Page({
  data: {
    _navigated: false,
  },

  async onLoad() {
    try {
      await app.loginPromise;
    } catch (err) {
      console.error('[splash] boot failed', err);
    }
  },

  onTapStart() {
    this._go();
  },

  onLongPressStart() {
    wx.removeStorageSync('placement_done');
    wx.showToast({ title: '已重置入境标记', icon: 'none' });
  },

  _go() {
    if (this.data._navigated) return;
    this.setData({ _navigated: true });

    const hasCompletedPlacement = wx.getStorageSync('placement_done');
    if (hasCompletedPlacement) {
      wx.redirectTo({ url: '/pages/catalog/index' });
    } else {
      wx.redirectTo({ url: '/pages/placement/index' });
    }
  },
});

interface IAppOption {
  globalData: { openid?: string; isNew?: boolean; envId: string; bootedAt: number };
  loginPromise: Promise<void>;
}
