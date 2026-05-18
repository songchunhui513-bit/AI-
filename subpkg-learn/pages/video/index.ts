/**
 * subpkg-learn/pages/video/index.ts
 *
 * v4 定稿还原 · 对话 · Storybook
 * - 机舱场景卡 + 对话列表 + 播放控制 + 语速
 * - 完成后进入 dictation
 */

import { lessonStore } from '../../../store/lesson.store';
import * as audio from '../../../utils/audio';
import { synthesizeSpeech } from '../../../services/local-ai';

interface Dialogue {
  speaker: string;
  initial: string;
  color: 'olive' | 'terracotta';
  label: string;
  en: string;
  zh: string;
  played: boolean;
  audioPath: string;
  loadingAudio: boolean;
}

const DIALOGUES_DAY1: Dialogue[] = [
  {
    speaker: 'Sarah',
    initial: 'S',
    color: 'olive',
    label: 'Sarah · 邻座阿姨',
    en: '"Work or vacation?"',
    zh: '出差还是度假？',
    played: true,
    audioPath: '',
    loadingAudio: false,
  },
  {
    speaker: 'Leo',
    initial: 'L',
    color: 'terracotta',
    label: 'Leo · 你',
    en: '"Business. Six months in San Francisco."',
    zh: '出差，在旧金山待六个月。',
    played: false,
    audioPath: '',
    loadingAudio: false,
  },
  {
    speaker: 'Sarah',
    initial: 'S',
    color: 'olive',
    label: 'Sarah · 邻座阿姨',
    en: '"First time flying to the States?"',
    zh: '第一次飞美国？',
    played: false,
    audioPath: '',
    loadingAudio: false,
  },
  {
    speaker: 'Leo',
    initial: 'L',
    color: 'terracotta',
    label: 'Leo · 你',
    en: '"Yep. And I have no idea how to order coffee yet."',
    zh: '是啊。而且我还不知道怎么点咖啡呢。',
    played: false,
    audioPath: '',
    loadingAudio: false,
  },
];

Page({
  data: {
    lessonTitle: '',
    sceneTitle: '对话 · 邻座搭话',
    sceneNum: '场景 2/6 · 5 min',
    cabinNarrative: '',
    dialogues: [] as Dialogue[],
    speed: 0.75,
    progressPct: 45,
    currentTime: '0:00',
    totalTime: '0:00',
    playing: false,
    playingIdx: null as number | null,
    waveBars: Array.from({ length: 20 }, (_, i) => i),
    barHeights: Array.from({ length: 20 }, (_, i) => 8 + (i * 7) % 22),
    wavePlayedCount: 0,
  },

  _ctrl: null as audio.AudioController | null,
  _totalDurationMs: 0,

  onLoad() {
    const lesson = lessonStore.current;
    if (!lesson) {
      wx.showToast({ title: '请先加载课程', icon: 'none' });
      setTimeout(() => wx.navigateBack(), 1500);
      return;
    }

    // Build combined text for TTS
    const fullText = DIALOGUES_DAY1.map(d => d.en.replace(/[\"]/g, '')).join('. ');
    const wordCount = fullText.split(/\s+/).length;
    const totalSec = Math.round((wordCount / 130) * 60);
    this._totalDurationMs = totalSec * 1000;
    const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const ss = String(totalSec % 60).padStart(2, '0');

    this.setData({
      lessonTitle: lesson.title,
      cabinNarrative: 'Leo坐在24A，邻座阿姨在读《喜福会》。她突然抬头，用英语问了一句话。Leo借机接上——座位号他早就记住了，借口而已。',
      dialogues: DIALOGUES_DAY1,
      totalTime: `${mm}:${ss}`,
    });

    // 后台预生成所有对话音频
    this._preGenerateDialogues();
  },

  async _preGenerateDialogues() {
    const dialogues = this.data.dialogues;
    for (let i = 0; i < dialogues.length; i++) {
      const d = dialogues[i];
      const voice = d.speaker === 'Sarah' ? 'female' : 'male';
      try {
        const path = await synthesizeSpeech({
          text: d.en.replace(/[\"]/g, ''),
          voice,
          speed: this.data.speed,
        });
        const updated = this.data.dialogues.map((item, idx) =>
          idx === i ? { ...item, audioPath: path } : item
        );
        this.setData({ dialogues: updated });
      } catch (err) {
        console.error('[video] TTS pre-gen failed', err);
      }
    }
  },

  onUnload() {
    if (this._ctrl) {
      this._ctrl.destroy();
      this._ctrl = null;
    }
  },

  onTapBack() {
    wx.navigateBack();
  },

  async onTapDialogue(e: WechatMiniprogram.BaseEvent) {
    const idx = e.currentTarget.dataset.idx as number;
    const dialogues = this.data.dialogues.slice();
    const d = dialogues[idx];

    // 已有音频直接播放
    if (d.audioPath) {
      this._playDialogue(d.audioPath, idx);
      dialogues[idx] = { ...d, played: true };
      this.setData({ dialogues });
      return;
    }

    // 正在生成中，忽略点击
    if (d.loadingAudio) {
      return;
    }

    // 实时生成 TTS
    dialogues[idx] = { ...d, loadingAudio: true };
    this.setData({ dialogues });

    const voice = d.speaker === 'Sarah' ? 'female' : 'male';
    try {
      const path = await synthesizeSpeech({
        text: d.en.replace(/[\"]/g, ''),
        voice,
        speed: this.data.speed,
      });
      dialogues[idx] = { ...dialogues[idx], audioPath: path, loadingAudio: false, played: true };
      this.setData({ dialogues });
      this._playDialogue(path, idx);
    } catch (err) {
      console.error('[video] TTS error', err);
      dialogues[idx] = { ...dialogues[idx], loadingAudio: false };
      this.setData({ dialogues });
      wx.showToast({ title: '音频生成失败', icon: 'none' });
    }
  },

  _playDialogue(path: string, idx: number) {
    if (this._ctrl) {
      this._ctrl.destroy();
      this._ctrl = null;
    }
    this.setData({ playingIdx: idx });
    this._ctrl = audio.play(path, {
      onTimeUpdate: () => {},
      onEnded: () => {
        this.setData({ playingIdx: null });
        this._ctrl = null;
      },
      onError: () => {
        this.setData({ playingIdx: null });
        this._ctrl = null;
      },
    });
  },

  onTapPlay() {
    if (this.data.playing) {
      this._stop();
      return;
    }

    // 播放所有对话的音频（已缓存的直接播放，未缓存的生成后播放）
    const dialogues = this.data.dialogues;
    const ready = dialogues.filter(d => d.audioPath);
    if (ready.length === 0) {
      wx.showToast({ title: '音频加载中', icon: 'none' });
      return;
    }

    this.setData({ playing: true });
    this._playSequentially(0);
  },

  _playSequentially(idx: number) {
    const dialogues = this.data.dialogues;
    if (idx >= dialogues.length) {
      this.setData({ playing: false, progressPct: 100 });
      return;
    }

    const d = dialogues[idx];
    if (!d.audioPath) {
      this._playSequentially(idx + 1);
      return;
    }

    this.setData({ playingIdx: idx });
    const pct = ((idx + 1) / dialogues.length) * 100;

    this._ctrl = audio.play(d.audioPath, {
      onTimeUpdate: (currentMs, totalMs) => {},
      onEnded: () => {
        this._playSequentially(idx + 1);
      },
      onError: () => {
        this.setData({ playingIdx: null });
        this._playSequentially(idx + 1);
      },
    });
    this.setData({ progressPct: pct });
  },

  _play(path: string) {
    if (this._ctrl) {
      this._ctrl.destroy();
      this._ctrl = null;
    }

    this._ctrl = audio.play(path, {
      onTimeUpdate: (currentMs, totalMs) => {
        const pct = totalMs > 0 ? (currentMs / totalMs) * 100 : 0;
        const total = totalMs || this._totalDurationMs;
        const curSec = Math.round(currentMs / 1000);
        const totSec = Math.round(total / 1000);
        const mm = String(Math.floor(curSec / 60)).padStart(2, '0');
        const ss = String(curSec % 60).padStart(2, '0');
        this.setData({
          progressPct: pct,
          currentTime: `${mm}:${ss}`,
          totalTime: `${String(Math.floor(totSec / 60)).padStart(2, '0')}:${String(totSec % 60).padStart(2, '0')}`,
          wavePlayedCount: Math.round((pct / 100) * 20),
        });
      },
      onEnded: () => {
        this.setData({ playing: false, progressPct: 100, currentTime: this.data.totalTime });
        this._ctrl = null;
      },
      onError: () => {
        this.setData({ playing: false });
        this._ctrl = null;
      },
    });
    this.setData({ playing: true });
  },

  _stop() {
    if (this._ctrl) {
      this._ctrl.destroy();
      this._ctrl = null;
    }
    this.setData({ playing: false });
  },

  onTapSpeed(e: WechatMiniprogram.BaseEvent) {
    const speed = e.currentTarget.dataset.speed as number;
    this.setData({ speed });
    // 清除已缓存音频，重新按新语速生成
    const cleared = this.data.dialogues.map(d => ({ ...d, audioPath: '' }));
    this.setData({ dialogues: cleared });
    this._preGenerateDialogues();
  },

  onTapReplay() {
    this._stop();
    const dialogues = this.data.dialogues.map(d => ({ ...d, played: false }));
    this.setData({
      dialogues,
      progressPct: 0,
      currentTime: '0:00',
      wavePlayedCount: 0,
    });
  },

  onTapContinue() {
    wx.navigateTo({ url: '/subpkg-learn/pages/transition/index?prev=课前预览&next=听写练习&desc=把刚才听到的句子 一句一句拼回去&step=2' });
  },
});