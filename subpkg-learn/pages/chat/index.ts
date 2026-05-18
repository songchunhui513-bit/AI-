/**
 * subpkg-learn/pages/chat/index.ts
 *
 * 对话页面：与 Mira 英文对话
 * v1.0 纯文本，语音输入 v1.1
 */

import { lessonStore, ChatScenario } from '../../../store/lesson.store';
import { chatWithMira } from '../../../services/local-ai';

interface Message {
  id: string;
  role: 'mira' | 'user';
  content: string;
  content_zh?: string;
  recast?: string;
  timestamp: number;
}

interface PageData {
  scenario: ChatScenario | null;
  messages: Message[];
  inputValue: string;
  loading: boolean;
  taskDone: boolean;
}

function genId() {
  return `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

Page({
  data: {
    scenario: null,
    messages: [],
    inputValue: '',
    loading: false,
    taskDone: false,
  } as PageData,

  onLoad() {
    const lesson = lessonStore.current;
    if (!lesson) {
      wx.showToast({ title: '请先加载课程', icon: 'none' });
      setTimeout(() => wx.navigateBack(), 1500);
      return;
    }

    const scenario = lesson.chat_scenario;
    const intro: Message = {
      id: genId(),
      role: 'mira',
      content: scenario.mira_intro_en,
      content_zh: scenario.mira_intro_zh,
      timestamp: Date.now(),
    };

    this.setData({
      scenario,
      messages: [intro],
    });
  },

  onInputChange(e: WechatMiniprogram.Input) {
    this.setData({ inputValue: e.detail.value });
  },

  async onSend() {
    const { inputValue, messages, scenario, loading, taskDone } = this.data;
    if (!inputValue.trim() || loading || taskDone) return;
    if (!scenario) return;

    const userMsg: Message = {
      id: genId(),
      role: 'user',
      content: inputValue.trim(),
      timestamp: Date.now(),
    };

    const updatedMessages = [...messages, userMsg];
    this.setData({
      messages: updatedMessages,
      inputValue: '',
      loading: true,
    });

    // 构造历史
    const history = updatedMessages.slice(0, -1).map((m) => ({
      role: m.role === 'mira' ? 'assistant' : 'user',
      content: m.content,
    }));

    try {
      const result = await chatWithMira({
        scenario,
        history,
        message: userMsg.content,
      });

      if (!result.ok) {
        throw new Error('AI 响应异常');
      }

      const miraMsg: Message = {
        id: genId(),
        role: 'mira',
        content: result.reply,
        content_zh: result.reply_zh,
        recast: result.recast ?? undefined,
        timestamp: Date.now(),
      };

      this.setData({
        messages: [...updatedMessages, miraMsg],
        loading: false,
        taskDone: result.done,
      });

      if (result.done) {
        wx.showToast({ title: '任务完成！', icon: 'success' });
      }
    } catch (err) {
      console.error('[chat] error', err);
      wx.showToast({ title: '发送失败，请重试', icon: 'none' });
      this.setData({ loading: false });
    }
  },

  onTapContinue() {
    if (!this.data.taskDone) {
      wx.showToast({ title: '请先完成对话任务', icon: 'none' });
      return;
    }
    wx.navigateTo({ url: '/subpkg-learn/pages/shadow/index' });
  },

  onTapBack() {
    wx.navigateBack();
  },
});
