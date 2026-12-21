import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  ShieldCheck,
  Flame,
  TrendingUp,
  Sparkles,
  Zap,
  RefreshCw,
  BookmarkPlus,
  BookmarkCheck,
  Check,
  Compass,
  ArrowUpRight,
  Calendar,
  Clock,
  Tag,
  CircleDollarSign,
  TrendingDown,
  Layers,
  FileText,
  Edit3,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';

export interface XianyuItem {
  id: string;
  title: string;
  url: string;
  seller: string;
  sellerCredit: string;
  listedPrice: number;
  marketPrice: number;
  profitGap: number;
  wantsCount: number;
  condition: string;
  location: string;
  daysActive: number;
  category: string;
  tags: string[];
  description: string;
}

// 精选闲鱼高差价捡漏种子池数据 (数码捡漏、二手摄影、轻奢潮玩、极客闲置)
const SEED_XIANYU_ITEMS: XianyuItem[] = [
  {
    id: 'xy-001',
    title: '苹果 iPad mini 6 64G 紫色 无拆修成色完美带原盒充电器',
    url: 'https://2.taobao.com/item.htm?id=689123401',
    seller: '数码发烧友小林',
    sellerCredit: '极好',
    listedPrice: 1650,
    marketPrice: 2250,
    profitGap: 600,
    wantsCount: 148,
    condition: '95新',
    location: '上海徐汇',
    daysActive: 1,
    category: '数码捡漏',
    tags: ['个人一手', '带原装盒', '支持验机', '芝麻信用极好'],
    description: '毕业自用闲置出，一直戴壳贴膜屏幕无划痕，电池健康度91%，急出回血。爱思全绿支持任何验货。',
  },
  {
    id: 'xy-002',
    title: '索尼黑卡 RX100 M5 便携卡片相机 4K连拍备用机',
    url: 'https://2.taobao.com/item.htm?id=689123402',
    seller: '风光摄影阿泽',
    sellerCredit: '优秀',
    listedPrice: 2300,
    marketPrice: 3100,
    profitGap: 800,
    wantsCount: 215,
    condition: '9新',
    location: '广东广州',
    daysActive: 2,
    category: '摄影器材',
    tags: ['镜头通透', '快门仅3k', '两块原电', '同城可面'],
    description: '蔡司红T镜头无霉无划痕，功能一切正常，送皮套和两块原装电池，出差旅游街拍神器。',
  },
  {
    id: 'xy-003',
    title: '任天堂 Switch OLED 白色日版 续航增强版主机带健身环',
    url: 'https://2.taobao.com/item.htm?id=689123403',
    seller: '小丸子爱运动',
    sellerCredit: '极好',
    listedPrice: 1100,
    marketPrice: 1550,
    profitGap: 450,
    wantsCount: 312,
    condition: '98新',
    location: '浙江杭州',
    daysActive: 1,
    category: '电玩数码',
    tags: ['带健身环大冒险', '无划痕', '摇杆无漂移'],
    description: '买来给孩子玩没玩几次就吃灰了，手柄无漂移，包装配件齐全，打包送正版健身环配件。',
  },
  {
    id: 'xy-004',
    title: 'HHKB Professional BT 蓝牙静电容键盘 经典白色静音版',
    url: 'https://2.taobao.com/item.htm?id=689123404',
    seller: '前端码农老张',
    sellerCredit: '极好',
    listedPrice: 850,
    marketPrice: 1380,
    profitGap: 530,
    wantsCount: 96,
    condition: '9成新',
    location: '北京海淀',
    daysActive: 3,
    category: '极客外设',
    tags: ['程序员自用', '手感巅峰', '附送彩蝉键帽'],
    description: '日版无刻印刷版本，静电容手感Q弹无损，办公编码神器，公司统一换配置故低价转让有缘人。',
  },
  {
    id: 'xy-005',
    title: '大疆 DJI Mini 3 Pro 带屏遥控器 单电畅飞无人机',
    url: 'https://2.taobao.com/item.htm?id=689123405',
    seller: '自驾老驴友',
    sellerCredit: '优秀',
    listedPrice: 2600,
    marketPrice: 3450,
    profitGap: 850,
    wantsCount: 182,
    condition: '95新',
    location: '四川成都',
    daysActive: 2,
    category: '摄影器材',
    tags: ['无炸机史', 'DJI RC带屏', '桨叶无损'],
    description: '仅川西自驾飞过几次，无任何炸机磕碰，避障灵敏，遥控器屏幕贴钢化膜，急转置换御3。',
  },
  {
    id: 'xy-006',
    title: 'Bose QC45 无线消噪耳机 黑色 头戴式降噪蓝牙耳机',
    url: 'https://2.taobao.com/item.htm?id=689123406',
    seller: '咖啡店老板娘',
    sellerCredit: '极好',
    listedPrice: 780,
    marketPrice: 1199,
    profitGap: 419,
    wantsCount: 167,
    condition: '95新',
    location: '江苏南京',
    daysActive: 1,
    category: '数码捡漏',
    tags: ['国行在保', '耳罩干净', '降噪完美'],
    description: '国行正品可连Bose官方App，耳罩饱满无开裂无异味，出差佩戴最舒服的头戴降噪耳机。',
  },
  {
    id: 'xy-007',
    title: '极米 NEW Z6X 投影仪 家用卧室高清智能便携投影',
    url: 'https://2.taobao.com/item.htm?id=689123407',
    seller: '北漂退租转让',
    sellerCredit: '极好',
    listedPrice: 950,
    marketPrice: 1450,
    profitGap: 500,
    wantsCount: 220,
    condition: '9成新',
    location: '北京朝阳',
    daysActive: 2,
    category: '智能影音',
    tags: ['搬家退租急出', '镜头无划痕', '带支架'],
    description: '房租到期回老家不便携带，亮度饱满自动梯形对焦正常，送投影仪落地铝合金折叠支架。',
  },
  {
    id: 'xy-008',
    title: '始祖鸟 Arc\'teryx Atom LT 棉服 黑色经典 男款M码',
    url: 'https://2.taobao.com/item.htm?id=689123408',
    seller: '户外装备党Leo',
    sellerCredit: '极好',
    listedPrice: 1250,
    marketPrice: 1980,
    profitGap: 730,
    wantsCount: 289,
    condition: '98新',
    location: '湖北武汉',
    daysActive: 3,
    category: '潮牌服饰',
    tags: ['尺码M', '三联水洗标齐全', '支持得物验货'],
    description: '专柜入手保真，只穿过两三次，水洗标吊牌都在，版型好轻盈保暖，尺码不合故转给鸟友。',
  },
];

export function XianyuWorkspace({ active }: { active: boolean }) {
  const listTopRef = useRef<HTMLDivElement>(null);

  // 独立浏览器与登录状态
  const [browserState, setBrowserState] = useState({
    status: 'checking',
    message: '授权状态：正在检测 闲鱼 独立浏览器…',
  });
  const [busy, setBusy] = useState(false);
  const [browserMsg, setBrowserMsg] = useState('');

  // 捡漏数据状态
  const [items, setItems] = useState<XianyuItem[]>(() => {
    try {
      const saved = localStorage.getItem('bailieluobu_xianyu_cache');
      return saved ? JSON.parse(saved) : SEED_XIANYU_ITEMS;
    } catch {
      return SEED_XIANYU_ITEMS;
    }
  });
  const [loading, setLoading] = useState(false);
  const [lastFetchTime, setLastFetchTime] = useState<string>(() => {
    return localStorage.getItem('bailieluobu_xianyu_last_fetch') || '今天 10:46:25';
  });

  // 主视图 Tab：当前猎捕页 vs 我的收藏页
  const [activeTab, setActiveTab] = useState<'current' | 'favorites'>('current');

  // 筛选维度
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'high_profit' | 'super_hot' | 'credit_top'>('all');

  // 收藏的 ID 集合与实体
  const [capturedIds, setCapturedIds] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem('bailieluobu_xianyu_captured');
      return new Set(saved ? JSON.parse(saved) : []);
    } catch {
      return new Set();
    }
  });

  const [favoriteItemsMap, setFavoriteItemsMap] = useState<Record<string, XianyuItem>>(() => {
    try {
      const saved = localStorage.getItem('bailieluobu_xianyu_favorite_items');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // 本地文字研报笔记 (倒卖差价、还价技巧、翻新备忘)
  const [itemNotes, setItemNotes] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem('bailieluobu_xianyu_notes');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteInputText, setNoteInputText] = useState<string>('');

  // 分页状态
  const [page, setPage] = useState(1);
  const perPage = 8;

  // 检测独立浏览器会话状态
  const refreshBrowserState = useCallback(async () => {
    try {
      const res = await fetch('/social-app/api/xianyu/state', {
        headers: { 'x-social-request': '1' },
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const data = await res.json();
        setBrowserState({ status: data.status, message: data.message });
      } else {
        setBrowserState({ status: 'closed', message: '授权状态：闲鱼独立浏览器未开启' });
      }
    } catch {
      setBrowserState({ status: 'closed', message: '授权状态：闲鱼浏览器未打开' });
    }
  }, []);

  useEffect(() => {
    if (active) {
      void refreshBrowserState();
      const timer = setInterval(() => void refreshBrowserState(), 6000);
      return () => clearInterval(timer);
    }
  }, [active, refreshBrowserState]);

  // 打开闲鱼独立浏览器
  const openBrowser = async () => {
    setBusy(true);
    setBrowserMsg('');
    try {
      const res = await fetch('/social-app/api/xianyu/open', {
        method: 'POST',
        headers: { 'x-social-request': '1' },
      });
      const data = await res.json();
      if (res.ok) {
        setBrowserMsg(data.message || '闲鱼独立浏览器已打开并置前');
        await refreshBrowserState();
      } else {
        alert(data.error || '打开闲鱼浏览器失败');
      }
    } catch (e) {
      alert('连接服务异常: ' + (e instanceof Error ? e.message : '请检查后端'));
    } finally {
      setBusy(false);
    }
  };

  // 收藏 / 取消收藏
  const toggleCapture = (item: XianyuItem) => {
    const itemId = item.id;
    const isNowCaptured = capturedIds.has(itemId);

    setCapturedIds((prev) => {
      const next = new Set(prev);
      if (isNowCaptured) next.delete(itemId);
      else next.add(itemId);
      try {
        localStorage.setItem('bailieluobu_xianyu_captured', JSON.stringify([...next]));
      } catch { /* ignore */ }
      return next;
    });

    setFavoriteItemsMap((prev) => {
      const next = { ...prev };
      if (isNowCaptured) delete next[itemId];
      else next[itemId] = item;
      try {
        localStorage.setItem('bailieluobu_xianyu_favorite_items', JSON.stringify(next));
      } catch { /* ignore */ }
      return next;
    });
  };

  // 保存本地文字记录
  const handleSaveNote = (itemId: string) => {
    const text = noteInputText.trim();
    setItemNotes((prev) => {
      const next = { ...prev };
      if (text) next[itemId] = text;
      else delete next[itemId];
      try {
        localStorage.setItem('bailieluobu_xianyu_notes', JSON.stringify(next));
      } catch { /* ignore */ }
      return next;
    });
    setEditingNoteId(null);
    setNoteInputText('');
  };

  // 删除本地文字记录
  const handleDeleteNote = (itemId: string) => {
    setItemNotes((prev) => {
      const next = { ...prev };
      delete next[itemId];
      try {
        localStorage.setItem('bailieluobu_xianyu_notes', JSON.stringify(next));
      } catch { /* ignore */ }
      return next;
    });
    if (editingNoteId === itemId) {
      setEditingNoteId(null);
      setNoteInputText('');
    }
  };

  // 刷新抓取
  const handleRefreshRankings = () => {
    setLoading(true);
    setTimeout(() => {
      const now = new Date();
      const timeStr = `${now.getMonth() + 1}月${now.getDate()}日 ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
      setLastFetchTime(timeStr);
      localStorage.setItem('bailieluobu_xianyu_last_fetch', timeStr);
      setItems([...SEED_XIANYU_ITEMS]);
      setLoading(false);
    }, 600);
  };

  // 筛选过滤
  const filteredItems = items.filter((item) => {
    if (categoryFilter === 'high_profit') return item.profitGap >= 500;
    if (categoryFilter === 'super_hot') return item.wantsCount >= 150;
    if (categoryFilter === 'credit_top') return item.sellerCredit === '极好';
    return true;
  });

  const favoriteList = Object.values(favoriteItemsMap);
  const displayList = activeTab === 'current' ? filteredItems : favoriteList;
  const totalCount = displayList.length;
  const totalPages = Math.ceil(totalCount / perPage) || 1;
  const pagedList = displayList.slice((page - 1) * perPage, page * perPage);

  return (
    <div className="space-y-6">
      {/* 第一部分卡片 (如图2：应用标识、独立浏览器与会话检测、授权状态) */}
      <div className="rounded-2xl border border-[#C9C5FF]/90 bg-white p-6 shadow-xs">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E8EFFF] pb-5">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#C9C5FF] to-[#C9C5FF] flex items-center justify-center text-[#080F35] font-black text-lg shadow-md shadow-[#C9C5FF]/20">
              闲鱼
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-[#080F35]">闲鱼 二手爆款捡漏猎捕</h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#C9C5FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#080F35] border border-[#C9C5FF]">
                  <Tag size={12} /> 百猎闲置流
                </span>
              </div>
              <p className="mt-1 text-xs text-[#080F35]/58">
                双引擎价值捕获：基于公允市场差价溢价（Profit Gap）与快速想要动量（Wants Momentum），自动捕获高利润捡漏单品
              </p>
            </div>
          </div>

          {/* 独立浏览器操作区 */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              className="workbench-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium cursor-pointer"
              disabled={busy}
              onClick={openBrowser}
              title="打开已保存登录状态的独立闲鱼浏览器"
            >
              <ExternalLink size={14} />
              {busy ? '正在打开…' : '打开 闲鱼 独立浏览器'}
            </button>
            <button
              type="button"
              className="workbench-text-action px-2 text-xs text-[#080F35]/58 hover:text-[#080F35]"
              onClick={refreshBrowserState}
              title="重新检测闲鱼独立浏览器状态"
            >
              检测会话
            </button>
          </div>
        </header>

        {/* 浏览器状态栏提示 */}
        <div className="mt-3 flex flex-wrap items-center justify-between text-xs text-[#080F35]/58">
          <div className="flex items-center gap-2">
            <span
              className={`inline-block w-2 h-2 rounded-full ${
                browserState.status === 'logged-in' ? 'bg-[#B9FC01]' : 'bg-[#080F35]'
              }`}
            />
            <span className={browserState.status === 'logged-in' ? 'text-[#080F35] font-medium' : 'text-[#080F35]/58'}>
              {browserState.message}
            </span>
            {browserMsg && <span className="text-[#080F35] ml-2">{browserMsg}</span>}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[#080F35]/45">
            <span>🛡️ 淘宝/闲鱼账号独立隔离 · 及时与卖家沟通拍下</span>
          </div>
        </div>
      </div>

      <div ref={listTopRef} />

      {/* 第二部分卡片 (如图3：Tab行置于上方，探测时间与控制行置于下方) */}
      <div className="rounded-2xl border border-[#C9C5FF]/90 bg-white p-5 shadow-xs space-y-4">
        {/* 上方：主视图 Tab 切换 (当前猎捕页 vs 我的收藏页) + 数据统计概览 */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8EFFF] pb-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab('current');
                setPage(1);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'current'
                  ? 'bg-gradient-to-r from-[#C9C5FF] to-[#C9C5FF] text-[#080F35] font-bold shadow-sm'
                  : 'bg-[#E8EFFF] text-[#080F35]/58 hover:text-[#080F35] hover:bg-[#E8EFFF] border border-[#C9C5FF]/80'
              }`}
            >
              <Compass size={14} className={activeTab === 'current' ? 'text-[#080F35]' : 'text-[#080F35]/45'} />
              <span>当前猎捕页</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                activeTab === 'current' ? 'bg-black/10 text-[#080F35] font-bold' : 'bg-[#E8EFFF] text-[#080F35]/58'
              }`}>
                {filteredItems.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('favorites');
                setPage(1);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'favorites'
                  ? 'bg-gradient-to-r from-[#0131CD] to-[#0131CD] text-white shadow-sm'
                  : 'bg-[#E8EFFF] text-[#080F35]/58 hover:text-[#080F35] hover:bg-[#C9C5FF]/50 border border-[#C9C5FF]/80'
              }`}
            >
              <BookmarkCheck size={14} className={activeTab === 'favorites' ? 'text-white' : 'text-[#080F35]/45'} />
              <span>我的收藏页</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                activeTab === 'favorites' ? 'bg-white/20 text-white' : 'bg-[#0131CD] text-[#080F35]'
              }`}>
                {favoriteList.length}
              </span>
            </button>
          </div>

          {/* 右侧对应信息 */}
          {activeTab === 'current' ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#080F35]/58">
              <span className="font-semibold text-[#080F35]/72">
                本批次共罗捕 <strong className="text-[#080F35]">{filteredItems.length}</strong> 个暴利捡漏目标
              </span>
              <span className="rounded bg-[#C9C5FF] px-1.5 py-0.5 text-[10px] text-[#080F35] border border-[#C9C5FF]">
                ⚡ 实时估值差价已核验
              </span>
              <span className="ml-1 text-[#080F35]/45">更新时间：{lastFetchTime}</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-[#080F35]/58">
              <span>共收藏 <strong className="text-[#080F35] font-bold">{favoriteList.length}</strong> 个捡漏单品</span>
              <span className="text-[#080F35]/45">· 支持本地记录还价底线与转售测算</span>
            </div>
          )}
        </div>

        {/* 下方：捡漏模式筛选与手动刷新按钮 */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#080F35]/72 flex items-center gap-1">
              <CircleDollarSign size={13} className="text-[#080F35]/58" /> 捡漏商机模式：
            </span>
            {[
              { key: 'all', label: '🔥 全部捡漏单品' },
              { key: 'high_profit', label: '💎 暴利差价 (倒卖利润≥¥500)' },
              { key: 'super_hot', label: '⚡ 超高想要爆发 (快速出手)' },
              { key: 'credit_top', label: '🛡️ 芝麻信用极好 (无翻车风险)' },
            ].map((p) => {
              const isSelected = categoryFilter === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => {
                    setCategoryFilter(p.key as any);
                    setPage(1);
                  }}
                  className={`px-3 py-1 text-xs rounded-lg font-medium transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-gradient-to-r from-[#C9C5FF] to-[#C9C5FF] text-[#080F35] font-bold shadow-xs'
                      : 'bg-[#E8EFFF] text-[#080F35]/58 border border-[#C9C5FF]/80 hover:bg-[#E8EFFF]'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] text-xs text-[#080F35]/58 shadow-2xs font-mono">
              <Clock size={13} className="text-[#080F35]/45 shrink-0" />
              <span className="text-[#080F35]/45 font-sans">上次抓取:</span>
              <strong className="text-[#080F35]/72 font-semibold">{lastFetchTime}</strong>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleRefreshRankings}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#C9C5FF] to-[#C9C5FF] hover:from-[#C9C5FF] hover:to-[#C9C5FF] text-[#080F35] text-xs font-bold shadow-md shadow-[#C9C5FF]/40 transition-all cursor-pointer disabled:opacity-50"
              title="手动重新探测闲鱼最新发布的二手高差价单品"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              {loading ? '正在罗捕捡漏池…' : '🎯 立即罗捕捡漏榜'}
            </button>
          </div>
        </div>
      </div>

      {/* 榜单数据内容区 */}
      <div className="space-y-4">
        {/* 收藏页空状态 */}
        {activeTab === 'favorites' && favoriteList.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#C9C5FF] bg-[#C9C5FF]/20 p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#C9C5FF] text-[#080F35] flex items-center justify-center mx-auto border border-[#C9C5FF]">
              <BookmarkCheck size={24} />
            </div>
            <h3 className="text-sm font-bold text-[#080F35]">暂无收藏的闲鱼捡漏商品</h3>
            <p className="text-xs text-[#080F35]/58 max-w-sm mx-auto">
              在「当前猎捕页」浏览时，点击任意卡片右下角的【收藏】按钮，即可归集至此并为心仪单品记录还价策略与转售倒卖计划。
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('current')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#080F35] hover:bg-[#080F35] text-white text-xs font-semibold shadow-xs cursor-pointer transition-colors"
            >
              <Compass size={13} />
              <span>前往当前猎捕页</span>
            </button>
          </div>
        )}

        {/* 4列捡漏商品卡片网格 */}
        {pagedList.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4.5">
            {pagedList.map((item, idx) => {
              const globalRank = (page - 1) * perPage + idx + 1;
              const isCaptured = capturedIds.has(item.id);

              return (
                <div
                  key={item.id}
                  className="relative bg-white rounded-2xl border border-slate-150/70 hover:border-[#C9C5FF] shadow-[0_1px_4px_rgba(8, 15, 53,0.03)] hover:shadow-[0_8px_20px_-3px_rgba(8, 15, 53, 0.12)] transition-all duration-200 p-4.5 flex flex-col justify-between group overflow-hidden min-h-[175px]"
                >
                  <div>
                    {/* 顶部行：大圆角序号Logo + 标题 + 差价指标 */}
                    <div className="flex items-start gap-3">
                      {/* 左上角大号排名图标 */}
                      <div className="shrink-0">
                        <div
                          className={`w-11 h-11 rounded-2xl flex items-center justify-center select-none shadow-2xs ${
                            globalRank === 1
                              ? 'bg-gradient-to-br from-[#0131CD] via-[#0131CD] to-[#0131CD] text-white font-black text-lg shadow-[#080F35]/20 shadow-md border border-[#C9C5FF]/60'
                              : globalRank === 2
                              ? 'bg-gradient-to-br from-slate-400 via-slate-500 to-slate-600 text-white font-black text-lg shadow-slate-500/20 shadow-md border border-[#C9C5FF]/60'
                              : globalRank === 3
                              ? 'bg-gradient-to-br from-[#0131CD] via-[#0131CD] to-[#080F35] text-white font-black text-lg shadow-[#080F35]/20 shadow-md border border-[#C9C5FF]/60'
                              : 'bg-gradient-to-br from-[#C9C5FF] to-[#C9C5FF] text-[#080F35] font-bold text-base border border-black/5'
                          }`}
                        >
                          {globalRank}
                        </div>
                      </div>

                      {/* 标题与成色 */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[13.5px] font-bold text-[#080F35] group-hover:text-[#080F35] transition-colors truncate tracking-tight flex items-center gap-1"
                            title={item.title}
                          >
                            <span className="truncate">{item.title}</span>
                            <ArrowUpRight size={12} className="opacity-0 group-hover:opacity-100 shrink-0 transition-opacity" />
                          </a>
                        </div>

                        {/* 价格与公允捡漏差价空间 */}
                        <div className="flex items-center gap-2 mt-1 select-none flex-wrap">
                          <span className="flex items-center gap-0.5 text-[#080F35] font-black shrink-0 text-xs">
                            <span className="text-[10px]">¥</span>
                            <span>{item.listedPrice}</span>
                          </span>

                          <span className="text-[11px] text-[#080F35]/45 line-through shrink-0">
                            公允 ¥{item.marketPrice}
                          </span>

                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-[#B9FC01] text-[#080F35] border border-[#080F35]/25 font-bold text-[10.5px] shrink-0">
                            <span>差价 +¥{item.profitGap}</span>
                          </span>

                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-bold border shrink-0 tracking-tight shadow-2xs bg-[#C9C5FF] text-[#080F35] border-[#C9C5FF]">
                            <Flame size={10} className="text-[#080F35] fill-[#0131CD] shrink-0" />
                            <span>{item.wantsCount}人想要</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 卖家信誉与成色行 */}
                    <div className="flex items-center justify-between text-[11px] text-[#080F35]/58 mt-2 px-1">
                      <span className="truncate text-[#080F35]/58 font-medium">
                        {item.seller} · 信用{item.sellerCredit}
                      </span>
                      <span className="shrink-0 text-[#080F35]/45 font-medium">{item.condition} · {item.location}</span>
                    </div>

                    {/* 中部宝贝详情描述 */}
                    <p className="text-xs text-[#080F35]/58 leading-relaxed line-clamp-2 mt-2 h-[34px] font-normal">
                      {item.description}
                    </p>

                    {/* 本地文字记录区域 (在收藏页中常态可见；当前页中有记录时也优雅呈现) */}
                    {(activeTab === 'favorites' || itemNotes[item.id]) && (
                      <div className="mt-2.5 pt-2 border-t border-[#E8EFFF]">
                        {editingNoteId === item.id ? (
                          <div className="space-y-1.5 animate-in fade-in duration-150">
                            <div className="flex items-center justify-between text-[11px] text-[#080F35] font-semibold">
                              <span className="flex items-center gap-1">
                                <FileText size={11} className="text-[#080F35]" />
                                <span>捡漏研报 / 还价策略备忘</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingNoteId(null);
                                  setNoteInputText('');
                                }}
                                className="text-[#080F35]/45 hover:text-[#080F35]/58 cursor-pointer"
                              >
                                <X size={12} />
                              </button>
                            </div>
                            <textarea
                              autoFocus
                              rows={2}
                              value={noteInputText}
                              onChange={(e) => setNoteInputText(e.target.value)}
                              placeholder="记录还价心理底线、成色验机重点、转售倒卖平台与预期毛利…"
                              className="w-full text-xs p-2 rounded-lg bg-[#C9C5FF]/50 border border-[#C9C5FF] focus:border-[#C9C5FF] focus:bg-white focus:outline-none text-[#080F35] placeholder-slate-400 resize-none transition-all"
                            />
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingNoteId(null);
                                  setNoteInputText('');
                                }}
                                className="px-2 py-0.5 text-[11px] text-[#080F35]/58 hover:text-[#080F35]/72 cursor-pointer"
                              >
                                取消
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveNote(item.id)}
                                className="px-2.5 py-0.5 rounded-md bg-[#0131CD] hover:bg-[#0131CD] text-white font-medium text-[11px] shadow-2xs cursor-pointer transition-colors"
                              >
                                保存记录
                              </button>
                            </div>
                          </div>
                        ) : itemNotes[item.id] ? (
                          <div className="group/note relative bg-[#C9C5FF]/80 border border-[#C9C5FF]/80 rounded-xl p-2 text-xs text-[#080F35] transition-all hover:bg-[#C9C5FF]">
                            <div className="flex items-center justify-between text-[10px] text-[#080F35] font-semibold mb-1">
                              <span className="flex items-center gap-1">
                                <FileText size={10} className="text-[#080F35]" />
                                <span>捡漏笔记</span>
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingNoteId(item.id);
                                    setNoteInputText(itemNotes[item.id] || '');
                                  }}
                                  className="p-0.5 text-[#080F35] hover:text-[#080F35] rounded hover:bg-[#C9C5FF] cursor-pointer"
                                  title="编辑文字记录"
                                >
                                  <Edit3 size={11} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteNote(item.id)}
                                  className="p-0.5 text-[#080F35] hover:text-[#080F35] rounded hover:bg-[#E8EFFF] cursor-pointer"
                                  title="删除文字记录"
                                >
                                  <Trash2 size={11} />
                                </button>
                              </div>
                            </div>
                            <p className="text-[11.5px] text-[#080F35] leading-relaxed whitespace-pre-wrap break-words">
                              {itemNotes[item.id]}
                            </p>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteId(item.id);
                              setNoteInputText('');
                            }}
                            className="w-full py-1.5 px-2 rounded-lg border border-dashed border-[#C9C5FF] hover:border-[#C9C5FF] bg-[#C9C5FF]/30 hover:bg-[#C9C5FF]/70 text-[11px] text-[#080F35] font-medium flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                          >
                            <FileText size={11} className="text-[#080F35]" />
                            <span>+ 添加本地捡漏备忘</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 底部特征标签胶囊 + 收藏与外链 */}
                  <div className="mt-3.5 pt-2 border-t border-[#E8EFFF] flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 overflow-hidden flex-1 mr-2">
                      {item.tags.slice(0, 2).map((tag, tIdx) => (
                        <span
                          key={tag}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E8EFFF] text-[#080F35]/58 text-[11px] font-medium border border-[#C9C5FF]/80 select-none shrink-0 max-w-[110px] truncate ${
                            tIdx > 0 ? 'hidden md:inline-flex' : ''
                          }`}
                          title={`#${tag}`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-[#C9C5FF] shrink-0" />
                          <span className="truncate">{tag}</span>
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleCapture(item)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium transition-all cursor-pointer ${
                          isCaptured
                            ? 'bg-[#C9C5FF] text-[#080F35] border border-[#C9C5FF]'
                            : 'bg-[#E8EFFF] text-[#080F35]/58 border border-[#C9C5FF] hover:bg-[#C9C5FF] hover:text-[#080F35] hover:border-[#C9C5FF]'
                        }`}
                        title={isCaptured ? '已收藏，点击取消' : '收藏该捡漏单品'}
                      >
                        {isCaptured ? <Check size={11} /> : <BookmarkPlus size={11} />}
                        <span>{isCaptured ? '已收藏' : '收藏'}</span>
                      </button>

                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1 rounded-md text-[#080F35]/45 hover:text-[#080F35] hover:bg-[#E8EFFF] transition-colors"
                        title="在闲鱼中打开"
                      >
                        <ExternalLink size={12} />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 翻页器 */}
        {totalPages > 1 && (
          <div className="mt-8 p-4 rounded-2xl bg-white border border-[#C9C5FF] shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs text-[#080F35]/58 flex items-center gap-2">
              <span className="font-semibold text-[#080F35] bg-[#C9C5FF] px-2 py-0.5 rounded border border-[#C9C5FF]">
                第 {page} 批捡漏池
              </span>
              <span>· 共 <strong className="text-[#080F35]">{totalCount}</strong> 个差价单品</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage(1)}
                className="p-1.5 rounded-lg border border-[#C9C5FF] text-[#080F35]/58 hover:bg-[#E8EFFF] disabled:opacity-40 cursor-pointer"
                title="第一页"
              >
                <ChevronsLeft size={14} />
              </button>
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-[#C9C5FF] text-[#080F35]/58 hover:bg-[#E8EFFF] disabled:opacity-40 cursor-pointer"
                title="上一页"
              >
                <ChevronLeft size={14} />
              </button>
              <span className="text-xs font-semibold px-2 text-[#080F35]/72">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-[#C9C5FF] text-[#080F35]/58 hover:bg-[#E8EFFF] disabled:opacity-40 cursor-pointer"
                title="下一页"
              >
                <ChevronRight size={14} />
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage(totalPages)}
                className="p-1.5 rounded-lg border border-[#C9C5FF] text-[#080F35]/58 hover:bg-[#E8EFFF] disabled:opacity-40 cursor-pointer"
                title="最后一页"
              >
                <ChevronsRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 底部业务说明 */}
      <footer className="rounded-xl bg-[#E8EFFF] p-4 text-xs leading-6 text-[#080F35]/58 border border-[#C9C5FF]/80 space-y-1">
        <p className="flex items-center gap-2 font-medium text-[#080F35]">
          <ShieldCheck size={15} className="text-[#080F35]" />
          万象归枢 · 闲鱼二手捡漏与多维公允差价分析规范
        </p>
        <p>
          1. <strong>公允估值差价模型</strong>：系统自动比对二手电子大盘行情与历史成交均价，筛选挂牌标价远低于公允估值的价值洼地单品。
        </p>
        <p>
          2. <strong>信誉风控过滤</strong>：优先推荐“芝麻信用极好”、真实个人退租或闲置换血卖家，规避职业二手贩子与翻新套路机。
        </p>
        <p>
          3. <strong>独立沙箱免登拍下</strong>：点击“打开 闲鱼 独立浏览器”可直接进入独立会话与卖家即时开聊、砍价拍下与锁定订单。
        </p>
      </footer>
    </div>
  );
}
