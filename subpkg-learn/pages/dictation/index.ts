/**
 * subpkg-learn/pages/dictation/index.ts
 *
 * 听写页面核心逻辑:
 * 1. 从 lessonStore 取 5 句 dictation
 * 2. 播放音频 → 用户输入 → 意群评分
 * 3. 全部通过 → 跳 chat
 */

import { lessonStore } from '../../../store/lesson.store';
import { match, MatchResult } from '../../../utils/meaning-group';
import * as audio from '../../../utils/audio';
import { synthesizeSpeech } from '../../../services/local-ai';

function extractWords(english: string): string[] {
  return english
    .replace(/["?.,!]/g, '')
    .split(/\s+/)
    .filter(Boolean);
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

interface SentenceUI {
  id: string;
  english: string;
  chinese: string;
  meaning_groups: string[];
  audio_url?: string;
  audio_slow_url?: string;
  input: string;
  submitted: boolean;
  passed: boolean;
  groups: Array<{ group: string; ok: boolean; matched?: string }>;
  loadingAudio: boolean;
  wordTags: string[];
  usedWordTags: boolean[];
}

interface PageData {
  lessonTitle: string;
  sentences: SentenceUI[];
  currentIndex: number;
  playing: boolean;
  playbackRate: number;
  looping: boolean;
  inputValue: string;
  miraTip: string;
  allDone: boolean;
  waveData: number[];
}

let _audioController: audio.AudioController | null = null;

Page({
  data: {
    lessonTitle: '',
    sentences: [],
    currentIndex: 0,
    playing: false,
    playbackRate: 0.75,
    looping: false,
    inputValue: '',
    miraTip: '',
    allDone: false,
    waveData: [12, 20, 26, 16, 8, 22, 14, 6, 18, 28, 12, 20],
    loadingAudio: false,
  } as PageData,

  onLoad() {
    const lesson = lessonStore.current;
    if (!lesson) {
      wx.showToast({ title: '请先加载课程', icon: 'none' });
      setTimeout(() => wx.navigateBack(), 1500);
      return;
    }

    const sentences: SentenceUI[] = lesson.dictation_sentences.map((s) => {
      const words = extractWords(s.english);
      return {
        ...s,
        input: '',
        submitted: false,
        passed: false,
        groups: [],
        loadingAudio: false,
        wordTags: shuffle(words),
        usedWordTags: words.map(() => false),
      };
    });

    this.setData({
      lessonTitle: lesson.title,
      sentences,
    });

    // 预生成所有句子的 TTS（后台，不阻塞 UI）
    this._preGenerateAudio(sentences);

    wx.cloud.callFunction({
      name: 'daily-log',
      data: { action: 'start', day: lesson.day },
    }).catch((err) => console.error('[dictation] daily-log start failed', err));
  },

  onHide() {
    this._stopAudio();
  },

  onUnload() {
    this._stopAudio();
  },

  // ─── 音频控制 ───

  async _preGenerateAudio(sentences: SentenceUI[]) {
    // 后台预生成所有音频，不阻塞页面加载
    for (let i = 0; i < sentences.length; i++) {
      const s = sentences[i];
      if (s.audio_url) continue; // 已有预录音频，跳过

      try {
        const url = await synthesizeSpeech({ text: s.english });
        const updated = this.data.sentences.map((item, idx) =>
          idx === i ? { ...item, audio_url: url } : item,
        );
        this.setData({ sentences: updated });
      } catch (err) {
        console.error('[dictation] TTS pre-gen failed for', s.english, err);
      }
    }
  },

  async onTapPlay() {
    const { sentences, currentIndex, playbackRate } = this.data;
    const sentence = sentences[currentIndex];

    // 没有预录音频时，实时生成 TTS
    if (!sentence.audio_url) {
      if (sentence.loadingAudio) return;
      const updatedLoading = this.data.sentences.map((s, i) =>
        i === currentIndex ? { ...s, loadingAudio: true } : s,
      );
      this.setData({ sentences: updatedLoading });

      try {
        const url = await synthesizeSpeech({ text: sentence.english });
        const updatedUrl = this.data.sentences.map((s, i) =>
          i === currentIndex ? { ...s, audio_url: url, loadingAudio: false } : s,
        );
        this.setData({ sentences: updatedUrl });
        // 音频生成后继续播放
        const updatedSentence = this.data.sentences[currentIndex];
        if (updatedSentence.audio_url) {
          this._playAudio(updatedSentence.audio_url, playbackRate);
        }
      } catch (err) {
        console.error('[dictation] TTS error', err);
        const updatedFail = this.data.sentences.map((s, i) =>
          i === currentIndex ? { ...s, loadingAudio: false } : s,
        );
        this.setData({ sentences: updatedFail });
        wx.showToast({ title: '音频生成失败', icon: 'none' });
      }
      return;
    }

    if (_audioController && _audioController.playing) {
      this._stopAudio();
      return;
    }

    this._playAudio(sentence.audio_url, playbackRate);
  },

  _playAudio(src: string, rate: number) {
    this._stopAudio();
    this.setData({ playing: true });

    _audioController = audio.play(
      src,
      {
        onEnded: () => {
          this.setData({ playing: false });
          if (this.data.looping) {
            this.onTapPlay();
          }
        },
        onError: () => {
          this.setData({ playing: false });
          wx.showToast({ title: '播放失败', icon: 'none' });
        },
      },
      { rate, loop: false },
    );
  },

  _stopAudio() {
    if (_audioController) {
      _audioController.destroy();
      _audioController = null;
    }
    this.setData({ playing: false });
  },

  onRateChange(e: WechatMiniprogram.BaseEvent) {
    const rate = Number(e.currentTarget.dataset.rate);
    this.setData({ playbackRate: rate });
  },

  onToggleLoop() {
    this.setData({ looping: !this.data.looping });
  },

  // ─── 输入与评分 ───

  onInputChange(e: WechatMiniprogram.Input) {
    this.setData({ inputValue: e.detail.value });
  },

  _doSubmit(input: string, idx: number) {
    const { sentences } = this.data;
    const sentence = sentences[idx];

    const result: MatchResult = match(input, sentence.meaning_groups);

    const updated = [...sentences];
    updated[idx] = {
      ...sentence,
      input,
      submitted: true,
      passed: result.passed,
      groups: result.groups,
    };

    const allDone = updated.every((s) => s.submitted);
    const miraTip = result.passed
      ? '很好，这句完全正确！'
      : '再仔细听一遍，注意连读和弱读。';

    this.setData({ sentences: updated, inputValue: input, miraTip, allDone });

    // 通过后自动推进并播放下一句音频
    if (result.passed && idx < sentences.length - 1) {
      setTimeout(() => {
        const next = idx + 1;
        this.setData({
          currentIndex: next,
          inputValue: updated[next].input,
          miraTip: '',
        });
        setTimeout(() => this.onTapPlay(), 50);
      }, 500);
    }
  },

  onSubmit() {
    const { currentIndex, inputValue } = this.data;
    if (!inputValue.trim()) {
      wx.showToast({ title: '请先输入内容', icon: 'none' });
      return;
    }
    this._doSubmit(inputValue, currentIndex);
  },

  onTapWordTag(e: WechatMiniprogram.BaseEvent) {
    const wordIndex = Number(e.currentTarget.dataset.wordIndex);
    const { sentences, currentIndex, inputValue } = this.data;
    const sentence = sentences[currentIndex];
    if (sentence.submitted) return;

    const word = sentence.wordTags[wordIndex];
    const isUsed = sentence.usedWordTags[wordIndex];

    let newInput = inputValue;
    let newUsed = [...sentence.usedWordTags];

    if (!isUsed) {
      // 追加单词
      newInput = inputValue ? inputValue + ' ' + word : word;
      newUsed[wordIndex] = true;

      // 所有单词标签都已使用，自动提交
      const allTagsUsed = newUsed.every((u) => u);
      if (allTagsUsed) {
        const updated = [...sentences];
        updated[currentIndex] = {
          ...sentence,
          input: newInput,
          usedWordTags: newUsed,
        };
        this.setData({ sentences: updated, inputValue: newInput });
        this._doSubmit(newInput, currentIndex);
        return;
      }
    } else {
      // 取消：从 input 中移除该单词的最后一次出现
      const words = inputValue.split(/\s+/);
      const pos = words.lastIndexOf(word);
      if (pos !== -1) {
        words.splice(pos, 1);
        newInput = words.join(' ');
      }
      newUsed[wordIndex] = false;
    }

    const updated = [...sentences];
    updated[currentIndex] = {
      ...sentence,
      input: newInput,
      usedWordTags: newUsed,
    };

    this.setData({ sentences: updated, inputValue: newInput });
  },

  onTapCorrect(e: WechatMiniprogram.BaseEvent) {
    const idx = e.currentTarget.dataset.index as number;
    const { sentences } = this.data;
    const sentence = sentences[idx];
    if (!sentence.submitted || sentence.passed) return;

    const words = extractWords(sentence.english);
    const updated = [...sentences];
    updated[idx] = {
      ...sentence,
      input: '',
      submitted: false,
      passed: false,
      groups: [],
      usedWordTags: words.map(() => false),
    };

    this.setData({
      sentences: updated,
      inputValue: idx === this.data.currentIndex ? '' : this.data.inputValue,
      miraTip: '',
    });
  },

  // ─── 导航 ───

  onTapNext() {
    const { currentIndex, sentences } = this.data;
    if (currentIndex < sentences.length - 1) {
      const next = currentIndex + 1;
      this.setData({
        currentIndex: next,
        inputValue: sentences[next].input,
        miraTip: '',
      });
      this._stopAudio();
    }
  },

  onTapPrev() {
    const { currentIndex, sentences } = this.data;
    if (currentIndex > 0) {
      const prev = currentIndex - 1;
      this.setData({
        currentIndex: prev,
        inputValue: sentences[prev].input,
        miraTip: '',
      });
      this._stopAudio();
    }
  },

  onTapSentence(e: WechatMiniprogram.BaseEvent) {
    const idx = e.currentTarget.dataset.index as number;
    const { sentences } = this.data;

    // 只允许点击到"最后一个连续提交句 + 1"的位置
    let maxSubmitted = -1;
    for (let i = 0; i < sentences.length; i++) {
      if (sentences[i].submitted) maxSubmitted = i;
      else break;
    }
    const maxAllowed = maxSubmitted + 1;

    if (idx > maxAllowed) {
      wx.showToast({ title: '请按顺序填写', icon: 'none' });
      return;
    }

    this.setData({
      currentIndex: idx,
      inputValue: sentences[idx].input,
      miraTip: '',
    });
    this._stopAudio();
  },

  onTapContinue() {
    if (!this.data.allDone) {
      wx.showToast({ title: '请先完成所有句子', icon: 'none' });
      return;
    }
    wx.navigateTo({ url: '/subpkg-learn/pages/chat/index' });
  },

  onTapBack() {
    wx.navigateBack();
  },
});
