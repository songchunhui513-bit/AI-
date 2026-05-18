/**
 * pages/placement/index.ts
 *
 * v4 定稿还原 · 入境检查（Onboarding）
 * - Step 1: 词汇摸底（双列词卡，三态切换）
 * - Step 2: 自我介绍录音
 */

import * as recorder from '../../utils/recorder';
import { transcribeAudio } from '../../services/local-ai';

const WORDS = [
  { en: 'flight', zh: '航班' },
  { en: 'seat', zh: '座位' },
  { en: 'reservation', zh: '预订' },
  { en: 'aisle', zh: '过道' },
  { en: 'jet lag', zh: '时差' },
  { en: 'customs', zh: '海关' },
  { en: 'baggage', zh: '行李' },
  { en: 'declare', zh: '申报' },
  { en: 'boarding', zh: '登机' },
  { en: 'departure', zh: '出发' },
  { en: 'arrival', zh: '到达' },
  { en: 'terminal', zh: '航站楼' },
  { en: 'passport', zh: '护照' },
  { en: 'visa', zh: '签证' },
  { en: 'layover', zh: '中转' },
  { en: 'carry-on', zh: '随身行李' },
];

type WordState = 'unknown' | 'known' | 'unsure';

interface WordUI {
  en: string;
  zh: string;
  state: WordState;
}

Page({
  data: {
    step: 1,
    stepLabel: '第 3 步 / 共 5 步',
    progressPct: 60,
    words: [] as WordUI[],
    knownCount: 0,
    unsureCount: 0,
    recording: false,
    recordTime: '00:00',
    recordDuration: 30,
    showFeedback: false,
    introText: '',
  },

  onLoad() {
    const words: WordUI[] = WORDS.map((w) => ({ ...w, state: 'unknown' as WordState }));
    this.setData({ words });
  },

  onTapWord(e: WechatMiniprogram.BaseEvent) {
    const idx = e.currentTarget.dataset.idx as number;
    const words = this.data.words.slice();
    const word = words[idx];
    const cycle: WordState[] = ['unknown', 'known', 'unsure'];
    const next = cycle[(cycle.indexOf(word.state) + 1) % cycle.length];
    words[idx] = { ...word, state: next };

    const knownCount = words.filter((w) => w.state === 'known').length;
    const unsureCount = words.filter((w) => w.state === 'unsure').length;

    this.setData({ words, knownCount, unsureCount });
  },

  async onTapRecord() {
    if (this.data.recording) {
      recorder.stop();
      return;
    }

    try {
      await recorder.authorizeRecord();
      this.setData({ recording: true, recordTime: '00:00', showFeedback: false });
      this._startTimer();

      const record = await recorder.start({ duration: 30000, format: 'mp3' });

      // 录音结束（用户主动停止或到达上限）
      this._clearTimer();
      this.setData({ recording: false });

      // ASR 转文字
      wx.showLoading({ title: '分析中...' });
      try {
        const asr = await transcribeAudio(record.tempFilePath);
        wx.hideLoading();
        this.setData({ showFeedback: true, introText: asr.text });
      } catch (err) {
        wx.hideLoading();
        console.error('[placement] ASR error', err);
        this.setData({ showFeedback: true });
      }
    } catch (err) {
      this._clearTimer();
      console.error('[placement] record error', err);
      wx.showToast({ title: '录音失败', icon: 'none' });
      this.setData({ recording: false });
    }
  },

  _startTimer() {
    let sec = 0;
    this._timer = setInterval(() => {
      sec++;
      const m = String(Math.floor(sec / 60)).padStart(2, '0');
      const s = String(sec % 60).padStart(2, '0');
      this.setData({ recordTime: `${m}:${s}` });
    }, 1000);
  },

  _clearTimer() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
  },

  onUnload() {
    this._clearTimer();
    if (recorder.isRecording()) {
      recorder.cancel();
    }
  },

  onTapEnter() {
    wx.setStorageSync('placement_done', true);
    wx.redirectTo({ url: '/pages/catalog/index' });
  },

  _timer: null as ReturnType<typeof setInterval> | null,
});
