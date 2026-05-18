/**
 * pages/day-transition/index.ts
 *
 * 学习页转场动画 + 数据预加载层
 * - JS 驱动飞机沿贝塞尔曲线飞行（替代 SMIL）
 * - 并行预加载 daily-log + lesson-fetch
 * - 动画 + 数据双就绪后进入 home，避免骨架屏
 */

import { Lesson, lessonStore } from '../../store/lesson.store';

const UNIT_NAMES = [
  '第一章 · 陌生人',
  '第二章 · 第一个早晨',
  '第三章 · 新工作',
  '第四章 · 耳朵打开',
  '第五章 · 崩溃与重建',
  '第六章 · 真正的朋友',
  '第七章 · 另一个自己',
  '第八章 · 说走就走',
  '第九章 · 说不出口的话',
  '第十章 · 新的开始',
];

interface PlaneFrame {
  x: number;
  y: number;
  angle: number;
}

Page({
  data: {
    day: 1,
    unitName: '',
    fadeOut: false,
    planeLeft: 50,
    planeTop: 78,
    planeRotate: 0,
    planeVisible: false,
  },

  // 内部状态（不走 setData）
  _animationDone: false,
  _dataLoaded: false,
  _minDurationDone: false,
  _planeTimer: null as ReturnType<typeof setInterval> | null,

  onLoad(options: Record<string, string>) {
    const day = parseInt(options.day || '1', 10);
    const unitIndex = Math.floor((day - 1) / 6);
    const unitName = UNIT_NAMES[unitIndex] || '';

    this.setData({ day, unitName });

    // 三线并行：飞机动画、数据预加载、最短时长
    this._startPlaneAnimation();
    this._preloadData(day);

    setTimeout(() => {
      this._minDurationDone = true;
      this._tryTransition();
    }, 2500);
  },

  onUnload() {
    if (this._planeTimer) {
      clearInterval(this._planeTimer);
      this._planeTimer = null;
    }
  },

  // ─── 飞机动画：预计算贝塞尔曲线关键帧，20fps setData ───
  _startPlaneAnimation() {
    const duration = 3500; // 3.5s 飞完全程
    const fps = 20;
    const interval = 1000 / fps;
    const totalFrames = Math.ceil(duration / interval);

    const path1 = { p0: [187.5, 520], p1: [110, 440], p2: [270, 360], p3: [187.5, 280] };
    const path2 = { p0: [187.5, 280], p1: [105, 200], p2: [265, 160], p3: [187.5, 120] };

    const frames: PlaneFrame[] = [];
    for (let i = 0; i <= totalFrames; i++) {
      const p = i / totalFrames;
      let t: number;
      let p0: number[], p1: number[], p2: number[], p3: number[];

      if (p <= 0.5) {
        t = p * 2;
        [p0, p1, p2, p3] = [path1.p0, path1.p1, path1.p2, path1.p3];
      } else {
        t = (p - 0.5) * 2;
        [p0, p1, p2, p3] = [path2.p0, path2.p1, path2.p2, path2.p3];
      }

      const x = this._bezier(t, p0[0], p1[0], p2[0], p3[0]);
      const y = this._bezier(t, p0[1], p1[1], p2[1], p3[1]);
      const dx = this._bezierDerivative(t, p0[0], p1[0], p2[0], p3[0]);
      const dy = this._bezierDerivative(t, p0[1], p1[1], p2[1], p3[1]);
      const angle = Math.atan2(dx, -dy) * 180 / Math.PI;

      frames.push({ x, y, angle });
    }

    let frameIdx = 0;
    this._planeTimer = setInterval(() => {
      if (frameIdx >= frames.length) {
        clearInterval(this._planeTimer!);
        this._planeTimer = null;
        this._animationDone = true;
        this._tryTransition();
        return;
      }

      const f = frames[frameIdx];
      this.setData({
        planeLeft: (f.x / 375) * 100,
        planeTop: (f.y / 667) * 100,
        planeRotate: f.angle,
        planeVisible: frameIdx > 6, // 约 300ms 后显现
      });
      frameIdx++;
    }, interval);
  },

  _bezier(t: number, p0: number, p1: number, p2: number, p3: number): number {
    const omt = 1 - t;
    return omt * omt * omt * p0 + 3 * omt * omt * t * p1 + 3 * omt * t * t * p2 + t * t * t * p3;
  },

  _bezierDerivative(t: number, p0: number, p1: number, p2: number, p3: number): number {
    const omt = 1 - t;
    return 3 * omt * omt * (p1 - p0) + 6 * omt * t * (p2 - p1) + 3 * t * t * (p3 - p2);
  },

  // ─── 数据预加载：并行拉取 lesson + daily-log ───
  async _preloadData(day: number) {
    try {
      const [lessonRes, logRes] = await Promise.all([
        wx.cloud.callFunction({ name: 'lesson-fetch', data: { day } }).catch(() => null),
        wx.cloud.callFunction({ name: 'daily-log', data: { action: 'query' } }).catch(() => null),
      ]);

      if (lessonRes) {
        const lesson = (lessonRes.result as { lesson: Lesson }).lesson;
        lessonStore.setLesson(lesson);
      }

      if (logRes) {
        const log = logRes.result as { ok: boolean; streak: number; todayProgress: { modules: string[] } };
        if (log.ok) {
          wx.setStorageSync('transition_daily_log', log);
        }
      }
    } catch (err) {
      console.error('[transition] preload failed', err);
    } finally {
      this._dataLoaded = true;
      this._tryTransition();
    }
  },

  // ─── 双就绪检测 ───
  _tryTransition() {
    if (this._dataLoaded && this._animationDone && this._minDurationDone) {
      this.setData({ fadeOut: true });
      setTimeout(() => {
        wx.switchTab({
          url: '/pages/home/index',
          fail: () => wx.reLaunch({ url: '/pages/home/index' }),
        });
      }, 600);
    }
  },
});
