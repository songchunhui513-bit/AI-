/**
 * app.ts · 全局入口
 *
 * Sprint 0 职责:
 * 1. 初始化云开发(`wx.cloud.init`)
 * 2. 调 `login` 云函数拿 openid + 写 `users` 记录
 * 3. 把 openid 写入 globalData,首页可读
 *
 * 不做:订阅消息申请、用户信息授权、错误上报(P1+ 再加)。
 */

interface GlobalData {
  openid?: string;
  isNew?: boolean;
  envId: string;
  bootedAt: number;
}

interface AppExtra {
  globalData: GlobalData;
  loginPromise: Promise<void>;
  boot(): Promise<void>;
}

App<AppExtra>({
  globalData: {
    envId: 'cloudbase-d5g95bqs05fda65fb',
    bootedAt: Date.now(),
  },

  loginPromise: Promise.resolve(),

  onLaunch() {
    if (!wx.cloud) {
      console.error('当前微信版本过低,请升级到最新版');
      return;
    }
    wx.cloud.init({
      env: this.globalData.envId,
      traceUser: true,
    });

    this.loginPromise = this.boot();
  },

  async boot() {
    try {
      const res = await wx.cloud.callFunction({
        name: 'login',
        data: {},
      });
      const result = res.result as { openid: string; isNew: boolean };
      this.globalData.openid = result.openid;
      this.globalData.isNew = result.isNew;
      console.log('[boot] login ok', result.openid.slice(0, 6) + '...', 'isNew=', result.isNew);
    } catch (err) {
      console.error('[boot] login failed', err);
      // Sprint 0 不做兜底,后续接 retry.ts
    }
  },
});
