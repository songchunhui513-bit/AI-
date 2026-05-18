/**
 * subpkg-learn/pages/warmup/index.ts
 *
 * 暖场页 (Warmup)
 * - 展示当日 5 个新 chunk（老朋友）
 * - 可播放音频预览
 * - 完成后进入 video
 */

import { lessonStore } from '../../../store/lesson.store';
import * as audio from '../../../utils/audio';
import { synthesizeSpeech } from '../../../services/local-ai';

interface ChunkUI {
  id: string;
  english: string;
  chinese: string;
  audio_url?: string;
}

interface PageData {
  lessonTitle: string;
  chunks: ChunkUI[];
  playingId: string | null;
}

Page({
  data: {
    lessonTitle: '',
    chunks: [],
    playingId: null,
  } as PageData,

  _ctrl: null as audio.AudioController | null,

  onLoad() {
    const lesson = lessonStore.current;
    if (!lesson) {
      wx.showToast({ title: '请先加载课程', icon: 'none' });
      setTimeout(() => wx.navigateBack(), 1500);
      return;
    }

    this.setData({
      lessonTitle: lesson.title,
      chunks: lesson.new_chunks || [],
    });
  },

  onUnload() {
    if (this._ctrl) {
      this._ctrl.destroy();
      this._ctrl = null;
    }
  },

  async onTapPlay(e: WechatMiniprogram.BaseEvent) {
    const id = e.currentTarget.dataset.id as string;
    const { chunks } = this.data;
    const chunk = chunks.find((c) => c.id === id);
    if (!chunk) return;

    if (this._ctrl) {
      this._ctrl.destroy();
      this._ctrl = null;
    }

    this.setData({ playingId: id });

    let audioUrl = chunk.audio_url;

    // 没有预录音频时，调用本地 TTS 生成
    if (!audioUrl) {
      try {
        audioUrl = await synthesizeSpeech({ text: chunk.english });
        // 缓存生成的音频路径，避免重复生成
        const updatedChunks = chunks.map((c) =>
          c.id === id ? { ...c, audio_url: audioUrl } : c,
        );
        this.setData({ chunks: updatedChunks });
      } catch (err) {
        console.error('[warmup] TTS error', err);
        wx.showToast({ title: '音频生成失败', icon: 'none' });
        this.setData({ playingId: null });
        return;
      }
    }

    this._ctrl = audio.play(audioUrl, {
      onEnded: () => {
        this.setData({ playingId: null });
        this._ctrl = null;
      },
      onError: () => {
        this.setData({ playingId: null });
        this._ctrl = null;
      },
    });
  },

  onTapContinue() {
    wx.redirectTo({ url: '/subpkg-learn/pages/video/index' });
  },

  onTapBack() {
    wx.navigateBack();
  },
});
