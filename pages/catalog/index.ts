/**
 * pages/catalog/index.ts
 *
 * 60天旅程目录页
 * - 卡片式故事地图，左右交替
 * - 路径线贯穿，节点标记状态
 * - 点击已解锁Day → 转场动画 → 学习页
 */

interface DayData {
  day: number;
  title: string;
  subtitle: string;
}

interface UnitData {
  index: number;
  name: string;
  startDay: number;
}

interface DayUI extends DayData {
  status: 'done' | 'current' | 'locked';
}

const UNITS: UnitData[] = [
  { index: 1, name: '第一章 · 陌生人', startDay: 1 },
  { index: 2, name: '第二章 · 第一个早晨', startDay: 7 },
  { index: 3, name: '第三章 · 新工作', startDay: 13 },
  { index: 4, name: '第四章 · 耳朵打开', startDay: 19 },
  { index: 5, name: '第五章 · 崩溃与重建', startDay: 25 },
  { index: 6, name: '第六章 · 真正的朋友', startDay: 31 },
  { index: 7, name: '第七章 · 另一个自己', startDay: 37 },
  { index: 8, name: '第八章 · 说走就走', startDay: 43 },
  { index: 9, name: '第九章 · 说不出口的话', startDay: 49 },
  { index: 10, name: '第十章 · 新的开始', startDay: 55 },
];

const DAYS: DayData[] = [
  { day: 1, title: '邻座有人非要跟我说话', subtitle: '飞机上的Sarah' },
  { day: 2, title: '这张表我一个词都不认识', subtitle: '填入境卡' },
  { day: 3, title: '我的Uber司机好像迷路了', subtitle: '打车去酒店' },
  { day: 4, title: '前台问我要信用卡，我没有', subtitle: '酒店check-in' },
  { day: 5, title: '海关把我拦下来了', subtitle: 'Boss关' },
  { day: 6, title: '一个陌生人说要教我英语', subtitle: "Mira的约定" },
  { day: 7, title: '没有Mira，我自己点了杯咖啡', subtitle: 'Blue Bottle' },
  { day: 8, title: '我在超市找了20分钟酱油', subtitle: '超市迷路' },
  { day: 9, title: '菜单上没有图，我瞎点了一个', subtitle: '餐厅点餐' },
  { day: 10, title: '银行问我信用记录，我沉默了', subtitle: '银行开户' },
  { day: 11, title: '我把牛肉说成了马肉', subtitle: 'Boss关·投诉' },
  { day: 12, title: '同事邀请我去派对，我不敢', subtitle: '派对恐惧' },
  { day: 13, title: '新公司，新噩梦', subtitle: '第一天上班' },
  { day: 14, title: '隔壁同事的口音像加了密', subtitle: '遇见Raj' },
  { day: 15, title: '整个会议我只听懂了自己的名字', subtitle: '听不懂会议' },
  { day: 16, title: '一封邮件我写了删、删了写', subtitle: '工作邮件' },
  { day: 17, title: '老板突然问我意见，我...', subtitle: 'Boss关·项目' },
  { day: 18, title: '周五晚上，我第一次走进派对', subtitle: '美国派对' },
  { day: 19, title: '今天早上，我突然听懂了', subtitle: '耳朵打开' },
  { day: 20, title: '和Raj吃饭，我居然没紧张', subtitle: '午餐闲聊' },
  { day: 21, title: '路上陌生人问我路，聊了20分钟', subtitle: '徒步偶遇' },
  { day: 22, title: 'Mira，我觉得我的耳朵打开了', subtitle: '质变确认' },
  { day: 23, title: '今晚我主动跟5个人说了话', subtitle: 'Boss关·社交' },
  { day: 24, title: 'Mira说：后面会有更难的时候', subtitle: '新的悬念' },
  { day: 25, title: '老板在会议上公开批评了我', subtitle: '项目出错' },
  { day: 26, title: '我给家里打电话，说我想回去', subtitle: '想放弃' },
  { day: 27, title: '发烧39度，一个人躺在公寓', subtitle: '生病' },
  { day: 28, title: 'Mira敲门，带了一碗酸辣粉', subtitle: 'Mira家访' },
  { day: 29, title: 'Doctor, I have a...比划了五分钟', subtitle: '看医生' },
  { day: 30, title: '我想家了，但我不会逃回去', subtitle: '决定留下' },
  { day: 31, title: 'Raj说：来我家过感恩节', subtitle: 'Raj邀请' },
  { day: 32, title: '我第一次在美国人的餐桌上吃饭', subtitle: '感恩节' },
  { day: 33, title: "Raj的妈妈问我：中国是什么样？", subtitle: '讲自己的故事' },
  { day: 34, title: '我用英文给妈妈写了第一封信', subtitle: '家书' },
  { day: 35, title: 'Mira说：你已经不是来时候那个人了', subtitle: '改变' },
  { day: 36, title: '我遇见了Raj的表妹Amy', subtitle: '遇见Amy' },
  { day: 37, title: 'Leo，你去西雅图见客户', subtitle: '独自出差' },
  { day: 38, title: '一个人check-in、一个人安检', subtitle: '机场' },
  { day: 39, title: '晚餐上客户故意给我压力', subtitle: '商务晚餐' },
  { day: 40, title: '他考我，我居然接住了', subtitle: '化解尴尬' },
  { day: 41, title: '回公司后David说：干得漂亮', subtitle: 'Boss关·谈判' },
  { day: 42, title: '你愿意负责中国区的落地吗？', subtitle: '被认可' },
  { day: 43, title: '周末去LA？说走就走', subtitle: '决定去LA' },
  { day: 44, title: '租车、导航、问路，全靠自己', subtitle: '租车大作战' },
  { day: 45, title: '海边一个陌生人听我说了5分钟', subtitle: '海边长聊·质变' },
  { day: 46, title: '他说：你的英语比我想的好很多', subtitle: '被肯定' },
  { day: 47, title: '我给妈妈录了一段语音，全程英文', subtitle: 'Voice Notes' },
  { day: 48, title: '妈，60天后我回国，你能听懂吗？', subtitle: '期待' },
  { day: 49, title: 'Raj生日会上，Amy主动走过来', subtitle: 'Amy搭话' },
  { day: 50, title: '我发现我不只是想练英语', subtitle: '心动确认' },
  { day: 51, title: '约她喝咖啡，不知道怎么表达喜欢', subtitle: '约咖啡' },
  { day: 52, title: 'What are you really looking for?', subtitle: '我卡壳了' },
  { day: 53, title: '我用英语写了一封信，改了8遍', subtitle: 'Boss关·表白' },
  { day: 54, title: '我收到了Amy的回复', subtitle: '回信' },
  { day: 55, title: '60天到了，回国还是留下？', subtitle: '抉择' },
  { day: 56, title: 'Mira问我：你找到答案了吗？', subtitle: '深谈' },
  { day: 57, title: '我给所有人发了告别消息', subtitle: '告别' },
  { day: 58, title: '我用英语讲了这60天的故事', subtitle: '毕业演讲' },
  { day: 59, title: '5分钟自由对话，没再查词典', subtitle: '毕业测试' },
  { day: 60, title: '证书上写着：You Made It', subtitle: '典礼' },
];

Page({
  data: {
    units: UNITS,
    days: [] as DayUI[],
    currentDay: 1,
    doneCount: 0,
    progressPct: 0,
    scrollIntoView: '',
  },

  async onLoad() {
    // 先渲染默认数据，避免白屏等待
    this._buildDays(0, 1);
    // 异步获取真实进度并刷新
    await this._fetchProgress();
  },

  async _fetchProgress() {
    try {
      const res = await wx.cloud.callFunction({
        name: 'daily-log',
        data: { action: 'query' },
      });
      const log = res.result as { ok: boolean; todayProgress?: { modules: string[] }; currentDay?: number };
      if (log.ok) {
        const completedModules = log.todayProgress?.modules || [];
        // 根据 completedModules 推断已完成的天数
        // 每个模块对应一天，这里简化：module 完成数 = doneCount
        const doneCount = completedModules.length;
        const currentDay = log.currentDay || doneCount + 1;
        this._buildDays(doneCount, currentDay);
        return;
      }
    } catch {
      // 忽略错误，使用默认状态
    }
    // 默认：第1天为当前，0天完成
    this._buildDays(0, 1);
  },

  _buildDays(doneCount: number, currentDay: number) {
    const days: DayUI[] = DAYS.map((d) => {
      let status: 'done' | 'current' | 'locked';
      if (d.day < currentDay) {
        status = 'done';
      } else if (d.day === currentDay) {
        status = 'current';
      } else {
        status = 'locked';
      }
      return { ...d, status };
    });

    this.setData({
      days,
      currentDay,
      doneCount,
      progressPct: Math.round((doneCount / 60) * 100),
      scrollIntoView: `day-${currentDay}`,
    });
  },

  onTapDay(e: WechatMiniprogram.BaseEvent) {
    const day = e.currentTarget.dataset.day as number;
    const item = this.data.days.find((d) => d.day === day);
    if (!item || item.status === 'locked') {
      wx.showToast({ title: '尚未解锁', icon: 'none' });
      return;
    }
    // 进入转场动画
    wx.navigateTo({ url: `/pages/day-transition/index?day=${day}` });
  },

  onTapContinue() {
    const { currentDay } = this.data;
    wx.navigateTo({ url: `/pages/day-transition/index?day=${currentDay}` });
  },

  onTapBack() {
    wx.reLaunch({ url: '/pages/splash/index' });
  },
});
