/**
 * pages/home/index.ts
 *
 * v4 定稿还原 · 首页
 * - 登机牌 + 叙事段落 + 终极任务 + 六场景清单
 */

import { ModuleKey, Lesson, lessonStore, readLessonCache } from '../../store/lesson.store';

interface ModuleUI {
  key: ModuleKey;
  index: number;
  title: string;
  minutes: number;
  done: boolean;
  active: boolean;
}

const SCENES: Array<{ key: ModuleKey; title: string; minutes: number }> = [
  { key: 'warmup',    title: '暖场 · 春天的雨声',              minutes: 2 },
  { key: 'video',     title: '对话 · 邻座搭话',               minutes: 5 },
  { key: 'dictation', title: '听写 · 偷听阿姨打电话',          minutes: 7 },
  { key: 'chat',      title: '对话 · 咖啡时间 · Mira出场',    minutes: 7 },
  { key: 'shadow',    title: '复述 · 登机广播',                minutes: 6 },
  { key: 'wrap',      title: '收尾 · 口袋本',                  minutes: 3 },
];

const TASKS = [
  '用英语找到自己的座位',
  '听懂邻座的第一句话',
  '在咖啡馆跟人说上三句英语',
];

const app = getApp<IAppOption>();

Page({
  data: {
    lesson: null as Lesson | null,
    todayDate: '',
    dayLabel: '',
    dayNum: '',
    completedTasks: [] as string[],
    activeTask: '',
    pendingTasks: [] as string[],
    modules: [] as ModuleUI[],
    doneCount: 0,
    streak: 0,
    ctaLabel: '开始今日学习',
  },

  async onLoad() {
    this._setDate();
    await app.loginPromise;

    // 优先使用 transition 预加载数据，避免骨架屏白等
    const preloadedLesson = lessonStore.current;
    const preloadedLog = wx.getStorageSync('transition_daily_log');

    if (preloadedLesson) {
      this._renderLesson(preloadedLesson);
    }
    if (preloadedLog && preloadedLog.ok) {
      this._renderProgress(preloadedLog);
      wx.removeStorageSync('transition_daily_log');
    }

    // 预加载缺失时补充请求（冷启动直接进入 home 的场景）
    if (!preloadedLesson) {
      try {
        const res = await wx.cloud.callFunction({ name: 'lesson-fetch', data: { day: 1 } });
        if (res) {
          const lesson = (res.result as { lesson: Lesson }).lesson;
          lessonStore.setLesson(lesson);
          this._renderLesson(lesson);
        }
      } catch (err) {
        console.error('[home] lesson-fetch failed', err);
        const lesson = readLessonCache('1-1');
        if (lesson) {
          lessonStore.setLesson(lesson);
          this._renderLesson(lesson);
          wx.showToast({ title: '已使用缓存数据', icon: 'none' });
        } else {
          wx.showToast({ title: '加载失败', icon: 'none' });
        }
      }
    }

    if (!preloadedLog || !preloadedLog.ok) {
      try {
        const res = await wx.cloud.callFunction({ name: 'daily-log', data: { action: 'query' } });
        const log = res.result as { ok: boolean; streak: number; todayProgress: { modules: string[] } };
        if (log.ok) this._renderProgress(log);
      } catch {
        this._renderDefaultProgress();
      }
    }
  },

  onShow() {
    // 从子页面返回时刷新进度
    this._refreshProgress();
  },

  async _refreshProgress() {
    try {
      const logRes = await wx.cloud.callFunction({
        name: 'daily-log',
        data: { action: 'query' },
      });
      const log = logRes.result as { ok: boolean; streak: number; todayProgress: { modules: string[] } };
      if (log.ok) this._renderProgress(log);
    } catch {
      /* 忽略刷新失败 */
    }
  },

  _renderLesson(lesson: Lesson) {
    const day = lesson.day;
    this.setData({
      lesson,
      dayLabel: `DAY ${day === 1 ? 'ONE' : day === 2 ? 'TWO' : day === 3 ? 'THREE' : String(day).toUpperCase()}`,
      dayNum: String(day).padStart(2, '0'),
    });
  },

  _renderProgress(log: { ok: boolean; streak: number; todayProgress: { modules: string[] } }) {
    const completedKeys = log.todayProgress.modules || [];
    const modules: ModuleUI[] = SCENES.map((s, i) => ({
      ...s,
      index: i + 1,
      done: completedKeys.includes(s.key),
      active: false,
    }));
    const firstUndone = modules.find((m) => !m.done);
    if (firstUndone) firstUndone.active = true;
    const doneCount = modules.filter((m) => m.done).length;
    const taskDone = TASKS.slice(0, doneCount > 0 ? Math.min(doneCount, 2) : 0);
    const taskActive = TASKS[taskDone.length] || '';
    const taskPending = TASKS.slice(taskDone.length + 1);
    this.setData({
      modules,
      doneCount,
      streak: log.streak || 0,
      completedTasks: taskDone,
      activeTask: taskActive,
      pendingTasks: taskPending,
      ctaLabel: doneCount >= 6 ? '今日已完成' : taskActive || '开始今日学习',
    });
  },

  _renderDefaultProgress() {
    const modules: ModuleUI[] = SCENES.map((s, i) => ({
      ...s,
      index: i + 1,
      done: false,
      active: i === 0,
    }));
    this.setData({
      modules,
      activeTask: TASKS[0],
      pendingTasks: TASKS.slice(1),
      ctaLabel: '开始今日学习',
    });
  },

  _setDate() {
    const now = new Date();
    const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const m = now.getMonth() + 1;
    const d = now.getDate();
    const w = weekdays[now.getDay()];
    this.setData({ todayDate: `${m}月${d}日 · ${w}` });
  },

  onTapModule(e: WechatMiniprogram.BaseEvent) {
    const key = e.currentTarget.dataset.key as ModuleKey;
    const routes: Record<string, string> = {
      warmup: '/subpkg-learn/pages/warmup/index',
      video: '/subpkg-learn/pages/video/index',
      dictation: '/subpkg-learn/pages/dictation/index',
      chat: '/subpkg-learn/pages/chat/index',
      shadow: '/subpkg-learn/pages/shadow/index',
      wrap: '/subpkg-review/pages/pocketbook/index',
    };
    const url = routes[key];
    if (url) {
      wx.navigateTo({ url });
    }
  },

  onTapStart() {
    // 跳到第一个未完成的场景
    const firstActive = this.data.modules.find((m) => m.active);
    if (firstActive) {
      this.onTapModule({ currentTarget: { dataset: { key: firstActive.key } } } as unknown as WechatMiniprogram.BaseEvent);
    } else {
      wx.navigateTo({ url: '/subpkg-learn/pages/warmup/index' });
    }
  },
});

interface IAppOption {
  globalData: { openid?: string; isNew?: boolean; envId: string; bootedAt: number };
  loginPromise: Promise<void>;
}
