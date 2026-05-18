/**
 * services/local-ai.ts
 * 本地 AI 服务栈 API 封装
 * 替换原有的 chat-mira / ise-eval / tts-synth 云函数调用
 */

// ============================================================
// 配置
// ============================================================

/**
 * 本地服务基础地址
 *
 * 模拟器调试：用 localhost（默认）
 * 真机调试：改为电脑局域网 IP，手机和电脑连同一 WiFi
 *
 * 当前电脑局域网 IP：http://10.10.10.49:8000
 */
const BASE_URL = 'http://localhost:8000';
// const BASE_URL = 'http://10.10.10.49:8000'; // 真机调试时取消注释这行，注释上面那行

// ============================================================
// 类型定义
// ============================================================

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface ChatScenario {
  scene: string;
  task: string;
  mira_intro_en: string;
  mira_intro_zh: string;
  system_prompt?: string;
}

export interface ChatResult {
  ok: boolean;
  reply: string;
  reply_zh: string;
  recast: string | null;
  done: boolean;
}

export interface ASRResult {
  text: string;
  language: string;
  confidence: boolean;
}

export interface TTSOptions {
  text: string;
  voice?: string;  // voice preset: 'female' | 'male' | 'doubao' | ''
  speed?: number;
}

export interface EvalResult {
  grade: 'Good' | 'OK' | 'Try again';
  score: number;
  similarity: number;
  speed_ratio: number;
  user_text: string;
  target_text: string;
}

// ============================================================
// 内部工具
// ============================================================

function request(options: WechatMiniprogram.RequestOption): Promise<WechatMiniprogram.RequestSuccessCallbackResult> {
  return new Promise((resolve, reject) => {
    wx.request({
      ...options,
      success: resolve,
      fail: reject,
    });
  });
}

function uploadFile(options: WechatMiniprogram.UploadFileOption): Promise<WechatMiniprogram.UploadFileSuccessCallbackResult> {
  return new Promise((resolve, reject) => {
    wx.uploadFile({
      ...options,
      success: resolve,
      fail: reject,
    });
  });
}

// ============================================================
// Chat — Mira AI 对话
// ============================================================

/**
 * 与 Mira 进行对话
 * 替换原有的 wx.cloud.callFunction({ name: 'chat-mira' })
 */
export async function chatWithMira(params: {
  scenario: ChatScenario;
  history: Array<{ role: string; content: string }>;
  message: string;
}): Promise<ChatResult> {
  const { scenario, history, message } = params;

  const messages: ChatMessage[] = [
    ...history.map((m) => ({
      role: m.role === 'mira' ? ('assistant' as const) : ('user' as const),
      content: m.content,
    })),
    { role: 'user' as const, content: message },
  ];

  const scenarioContext =
    scenario.system_prompt ||
    `[场景] ${scenario.scene}\n[任务] ${scenario.task}\n[Mira开场] ${scenario.mira_intro_en}`;

  const res = await request({
    url: `${BASE_URL}/chat`,
    method: 'POST',
    header: { 'Content-Type': 'application/json' },
    data: {
      messages,
      stream: false,
      scenario_context: scenarioContext,
    },
  });

  const data = res.data as { text: string } | undefined;
  if (!data || !data.text) {
    throw new Error('AI 返回为空');
  }

  // 任务完成判断（与原有云函数逻辑保持一致）
  const done = /well done|congratulations|任务完成|completed|great job|perfect/i.test(data.text);

  return {
    ok: true,
    reply: data.text,
    reply_zh: '',
    recast: null,
    done,
  };
}

// ============================================================
// ASR — 语音识别
// ============================================================

/**
 * 将录音文件转为文字
 */
export async function transcribeAudio(filePath: string): Promise<ASRResult> {
  const res = await uploadFile({
    url: `${BASE_URL}/asr`,
    filePath,
    name: 'audio',
  });

  const data = JSON.parse(res.data) as ASRResult;
  return data;
}

// ============================================================
// TTS — 语音合成
// ============================================================

/**
 * 将文字转为语音，返回本地临时文件路径
 */
export async function synthesizeSpeech(options: TTSOptions): Promise<string> {
  return new Promise((resolve, reject) => {
    wx.request({
      url: `${BASE_URL}/tts`,
      method: 'POST',
      header: { 'Content-Type': 'application/json' },
      data: {
        text: options.text,
        voice: options.voice || '',
        speed: options.speed || 1.0,
      },
      responseType: 'arraybuffer',
      success: (res) => {
        const fs = wx.getFileSystemManager();
        const tempPath = `${wx.env.USER_DATA_PATH}/tts_${Date.now()}.wav`;
        // writeFile without encoding for binary ArrayBuffer
        fs.writeFile({
          filePath: tempPath,
          data: res.data as ArrayBuffer,
          success: () => resolve(tempPath),
          fail: reject,
        });
      },
      fail: reject,
    });
  });
}

// ============================================================
// Eval — 发音评分
// ============================================================

/**
 * 对用户录音进行发音评分
 */
export async function evaluatePronunciation(params: {
  audioPath: string;
  targetText: string;
  standardDurationMs: number;
  userDurationMs: number;
}): Promise<EvalResult> {
  const res = await uploadFile({
    url: `${BASE_URL}/eval`,
    filePath: params.audioPath,
    name: 'audio',
    formData: {
      target_text: params.targetText,
      standard_duration_ms: String(params.standardDurationMs),
      user_duration_ms: String(params.userDurationMs),
    },
  });

  const data = JSON.parse(res.data) as EvalResult;
  return data;
}

// ============================================================
// 工具函数
// ============================================================

/**
 * 估算句子标准时长（ms）
 * 按平均 150 WPM 计算
 */
export function estimateDuration(english: string): number {
  const words = english.trim().split(/\s+/).length;
  return Math.round((words / 150) * 60 * 1000);
}

/**
 * 检查本地 AI 服务是否可用
 */
export async function checkHealth(): Promise<boolean> {
  try {
    const res = await request({
      url: `${BASE_URL}/health`,
      method: 'GET',
      timeout: 5000,
    });
    return (res.data as { status: string } | undefined)?.status === 'ok';
  } catch {
    return false;
  }
}
