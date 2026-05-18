/**
 * components/progress-pill/index.ts
 *
 * 进度胶囊组件
 * Properties:
 *   current - 当前值
 *   total   - 总值
 *   label   - 标签文字（可选）
 */

Component({
  properties: {
    current: { type: Number, value: 0 },
    total: { type: Number, value: 0 },
    label: { type: String, value: '' },
  },

  data: {
    percent: 0,
  },

  observers: {
    'current, total': function (current: number, total: number) {
      const percent = total > 0 ? Math.round((current / total) * 100) : 0;
      this.setData({ percent });
    },
  },
});
