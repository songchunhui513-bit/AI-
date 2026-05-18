/**
 * store/user.store.ts
 * 全局用户状态(MobX)
 *
 * Sprint 0:只承载 openid + current_day + streak,持久化到 wx.storage。
 * Sprint 1+:接 placement_level / anchor_time / vocab_size 等。
 */
import { observable, action } from 'mobx-miniprogram';

export type PlacementLevel = 'A1' | 'A2' | 'B1';

interface UserStore {
  openid: string;
  isNew: boolean;
  currentDay: number;
  streakDays: number;
  placementLevel: PlacementLevel;
  anchorTime: string;
  vocabSize: number;
  setOpenid(openid: string, isNew: boolean): void;
  setCurrentDay(day: number): void;
  incrementStreak(): void;
  hydrateFromStorage(): void;
  persist(): void;
}

export const userStore: UserStore = observable({
  openid: '',
  isNew: false,
  currentDay: 1,
  streakDays: 0,
  placementLevel: 'A1' as PlacementLevel,
  anchorTime: '07:30',
  vocabSize: 200,

  setOpenid: action(function (this: UserStore, openid: string, isNew: boolean) {
    this.openid = openid;
    this.isNew = isNew;
  }),

  setCurrentDay: action(function (this: UserStore, day: number) {
    this.currentDay = day;
  }),

  incrementStreak: action(function (this: UserStore) {
    this.streakDays += 1;
  }),

  hydrateFromStorage: action(function (this: UserStore) {
    try {
      const cached = wx.getStorageSync<Partial<UserStore>>('user');
      if (cached && cached.openid) {
        Object.assign(this, cached);
      }
    } catch (err) {
      console.warn('[userStore] hydrate failed', err);
    }
  }),

  persist(this: UserStore) {
    const snapshot = {
      openid: this.openid,
      currentDay: this.currentDay,
      streakDays: this.streakDays,
      placementLevel: this.placementLevel,
      anchorTime: this.anchorTime,
      vocabSize: this.vocabSize,
    };
    wx.setStorage({ key: 'user', data: snapshot });
  },
});
