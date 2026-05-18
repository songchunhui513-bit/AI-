Page({
  data: {
    prevScene: '',
    prevLabel: '',
    nextScene: '',
    nextLabel: '',
    nextDesc: '',
    currentStep: 2,
    totalSteps: 4,
  },

  _timer: null as ReturnType<typeof setTimeout> | null,

  onLoad(options) {
    const prev = (options || {}).prev || '课前预览';
    const next = (options || {}).next || '听写练习';
    const nextDesc = (options || {}).desc || '把刚才听到的句子\n一句一句拼回去';
    const step = Number((options || {}).step) || 2;

    this.setData({
      prevLabel: prev,
      nextLabel: next,
      nextDesc: nextDesc,
      currentStep: step,
    });

    // Auto-advance after 2.5s
    this._timer = setTimeout(() => { this._goNext(); }, 2500);
  },

  onUnload() {
    if (this._timer) {
      clearTimeout(this._timer);
      this._timer = null;
    }
  },

  onTapSkip() {
    this._goNext();
  },

  _goNext() {
    if (this._gone) return;
    this._gone = true;
    wx.redirectTo({ url: '/subpkg-learn/pages/dictation/index' });
  },

  _gone: false,
});
