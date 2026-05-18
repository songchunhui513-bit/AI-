/**
 * subpkg-review/pages/pocketbook/index.ts
 *
 * 口袋本 · 今日材料复习
 * - 段落卡
 * - 句子复习卡（Again / Hard / Good）
 * - 词汇速览
 */

import { lessonStore } from '../../../store/lesson.store';
import { submitReview, Rating } from '../../../services/fsrs';

interface SentenceReview {
  id: string;
  english: string;
  chinese: string;
  rated: boolean;
  rating?: Rating;
}

interface VocabItem {
  id: string;
  english: string;
  chinese: string;
  phonetic?: string;
}

interface PageData {
  paragraphTitle: string;
  paragraphText: string;
  paragraphAudio?: string;
  sentences: SentenceReview[];
  vocabList: VocabItem[];
  vocabExpanded: boolean;
  allRated: boolean;
  stats: { paragraphs: number; sentences: number; vocab: number };
}

Page({
  data: {
    paragraphTitle: '',
    paragraphText: '',
    paragraphAudio: '',
    sentences: [],
    vocabList: [],
    vocabExpanded: false,
    allRated: false,
    stats: { paragraphs: 1, sentences: 0, vocab: 0 },
  } as PageData,

  onLoad() {
    const lesson = lessonStore.current;
    if (!lesson) {
      wx.showToast({ title: '请先加载课程', icon: 'none' });
      setTimeout(() => wx.navigateBack(), 1500);
      return;
    }

    // 段落：用 lesson 的 intro 或拼接 retell_sentences
    const paragraphText = lesson.intro_en || lesson.retell_sentences.map((s) => s.english).join(' ');

    // 句子复习：用 dictation_sentences + retell_sentences 去重
    const seen = new Set<string>();
    const sentences: SentenceReview[] = [];
    for (const s of [...lesson.dictation_sentences, ...lesson.retell_sentences]) {
      if (!seen.has(s.english)) {
        seen.add(s.english);
        sentences.push({
          id: s.id,
          english: s.english,
          chinese: s.chinese,
          rated: false,
        });
      }
    }

    // 词汇：用 new_chunks
    const vocabList: VocabItem[] = lesson.new_chunks.map((c) => ({
      id: c.id,
      english: c.english,
      chinese: c.chinese,
    }));

    this.setData({
      paragraphTitle: lesson.title,
      paragraphText,
      sentences,
      vocabList,
      stats: {
        paragraphs: 1,
        sentences: sentences.length,
        vocab: vocabList.length,
      },
    });
  },

  onToggleVocab() {
    this.setData({ vocabExpanded: !this.data.vocabExpanded });
  },

  async onRate(e: WechatMiniprogram.BaseEvent) {
    const { id, rating } = e.currentTarget.dataset as { id: string; rating: Rating };
    const { sentences } = this.data;

    const updated = sentences.map((s) =>
      s.id === id ? { ...s, rated: true, rating } : s
    );

    const allRated = updated.every((s) => s.rated);

    this.setData({
      sentences: updated,
      allRated,
    });

    // 立即提交单条（也可批量）
    try {
      await submitReview({ [id]: rating });
    } catch (err) {
      console.error('[pocketbook] submitReview error', err);
    }
  },

  async onTapComplete() {
    if (!this.data.allRated) {
      wx.showToast({ title: '请先完成句子复习', icon: 'none' });
      return;
    }

    // 记录完成
    try {
      await wx.cloud.callFunction({
        name: 'daily-log',
        data: { action: 'complete', module: 'wrap' },
      });
    } catch (err) {
      console.error('[pocketbook] daily-log complete failed', err);
    }

    wx.showToast({ title: '今日学习完成！', icon: 'success' });
    setTimeout(() => {
      wx.redirectTo({ url: '/pages/completion/index' });
    }, 1200);
  },

  onTapBack() {
    wx.navigateBack();
  },
});
