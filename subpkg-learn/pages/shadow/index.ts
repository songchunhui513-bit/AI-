/**
 * subpkg-learn/pages/shadow/index.ts
 *
 * 复述页面 (Shadow/Retell)
 * - 展示原句
 * - 录音复述
 * - WPM + 三维度评分（v1.0 简化版）
 */

import { lessonStore } from '../../../store/lesson.store';
import * as recorder from '../../../utils/recorder';
import * as audio from '../../../utils/audio';
import { evaluatePronunciation, estimateDuration } from '../../../services/local-ai';

interface SentenceUI {
  id: string;
  english: string;
  chinese: string;
  audio_url?: string;
  wpm_target?: number;
  recorded: boolean;
  recordDuration: number; // ms
  scores: {
    fluency: number;
    accuracy: number;
    completeness: number;
  };
}

interface PageData {
  sentences: SentenceUI[];
  currentIndex: number;
  recording: boolean;
  recordStartAt: number;
  allDone: boolean;
}

Page({
  data: {
    sentences: [],
    currentIndex: 0,
    recording: false,
    recordStartAt: 0,
    allDone: false,
  } as PageData,

  onLoad() {
    const lesson = lessonStore.current;
    if (!lesson) {
      wx.showToast({ title: '请先加载课程', icon: 'none' });
      setTimeout(() => wx.navigateBack(), 1500);
      return;
    }

    const sentences: SentenceUI[] = lesson.retell_sentences.map((s) => ({
      ...s,
      recorded: false,
      recordDuration: 0,
      scores: { fluency: 0, accuracy: 0, completeness: 0 },
    }));

    this.setData({ sentences });
  },

  onUnload() {
    if (recorder.isRecording()) {
      recorder.cancel();
    }
  },

  // ─── 音频播放 ───

  onTapPlay() {
    const { sentences, currentIndex } = this.data;
    const s = sentences[currentIndex];
    if (!s?.audio_url) {
      wx.showToast({ title: '暂无音频', icon: 'none' });
      return;
    }
    const ctrl = audio.play(s.audio_url, {
      onEnded: () => ctrl.destroy(),
      onError: () => ctrl.destroy(),
    });
  },

  // ─── 录音 ───

  async onTapRecord() {
    if (this.data.recording) {
      await this._stopRecord();
      return;
    }

    try {
      await recorder.authorizeRecord();
      this.setData({ recording: true, recordStartAt: Date.now() });
      const res = await recorder.start({ duration: 30000 });
      // 录音结束（用户主动停止或到达上限）
      this._handleRecordDone(res);
    } catch (err) {
      console.error('[shadow] record error', err);
      wx.showToast({ title: '录音失败', icon: 'none' });
      this.setData({ recording: false });
    }
  },

  async _stopRecord() {
    recorder.stop();
    // 录音结果通过 start() 的 Promise 返回，这里不需要额外处理
  },

  async _handleRecordDone(record: recorder.RecorderResult) {
    const { sentences, currentIndex } = this.data;
    const s = sentences[currentIndex];

    wx.showLoading({ title: '评分中...' });

    try {
      const evalResult = await evaluatePronunciation({
        audioPath: record.tempFilePath,
        targetText: s.english,
        standardDurationMs: estimateDuration(s.english),
        userDurationMs: record.duration,
      });

      wx.hideLoading();

      // 映射到现有的三维度评分体系
      const fluency = Math.round(Math.min(98, 60 + (1 / evalResult.speed_ratio) * 30));
      const accuracy = Math.round(evalResult.similarity * 100);
      const completeness = Math.round(evalResult.score);

      const updated = [...sentences];
      updated[currentIndex] = {
        ...s,
        recorded: true,
        recordDuration: record.duration,
        scores: { fluency, accuracy, completeness },
      };

      const allDone = updated.every((x) => x.recorded);

      this.setData({
        sentences: updated,
        recording: false,
        allDone,
      });

      if (evalResult.grade === 'Good') {
        wx.showToast({ title: '发音很棒！', icon: 'success' });
      } else if (evalResult.grade === 'OK') {
        wx.showToast({ title: '还可以，再试一次', icon: 'none' });
      } else {
        wx.showToast({ title: '再练习一下', icon: 'none' });
      }
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: '评分失败', icon: 'none' });
      console.error('[shadow] eval error', err);
      this.setData({ recording: false });
    }
  },

  // ─── 导航 ───

  onTapNext() {
    const { currentIndex, sentences } = this.data;
    if (currentIndex < sentences.length - 1) {
      this.setData({ currentIndex: currentIndex + 1 });
    }
  },

  onTapPrev() {
    const { currentIndex } = this.data;
    if (currentIndex > 0) {
      this.setData({ currentIndex: currentIndex - 1 });
    }
  },

  onTapContinue() {
    if (!this.data.allDone) {
      wx.showToast({ title: '请先完成复述', icon: 'none' });
      return;
    }
    wx.navigateTo({ url: '/subpkg-review/pages/pocketbook/index' });
  },

  onTapBack() {
    wx.navigateBack();
  },
});
