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
  Star,
  Compass,
  ArrowUpRight,
  Calendar,
  Clock,
  Package,
  ShoppingBag,
  DollarSign,
  Percent,
  Truck,
  FileText,
  Edit3,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  Heart,
  Play,
  Volume2,
  Layers,
  Copy,
  ChevronDown,
  CheckCircle2,
  Building2,
  Box,
  Shield,
  SlidersHorizontal,
  ChevronRightSquare,
} from 'lucide-react';

export interface AlibabaProductItem {
  id: string;
  title: string;
  subTitle: string;
  url: string;
  images: string[];
  supplier: string;
  supplierYears: number;
  supplierCategory: string;
  supplierOrigin: string;
  wholesalePrice: number;
  activityPrice: number;
  retailPrice: number;
  profitMargin: number;
  salesTotal: string;
  stockTotal: string;
  shippingFee: string;
  skus: string[];
  selectedSku: string;
  services: string[];
  daysActive: number;
  category: string;
  tags: string[];
  description: string;
  positioning: { title: string; desc: string };
  identifiedInfo: { title: string; desc: string };
  supplementInfo: { title: string; desc: string };
  tradeCompliance: { dispatchTime: string; returnPolicy: string; minOrder: string };
  merchantAbility: { factoryScale: string; responseRate: string; repeatRate: string };
}

// 核心商品种子库（包含图2/图3原型的胖达熊猫拍拍小夜灯，以及精选AI硬件、创意数码等商机单品）
const SEED_1688_PRODUCTS: AlibabaProductItem[] = [
  {
    id: '1688-001',
    title: '胖达熊猫拍拍小夜灯',
    subTitle: '送女生礼物 · 卧室婴儿喂奶氛围灯 · 柔光桌面摆件',
    url: 'https://detail.1688.com/offer/789123450.html',
    images: [
      'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=800&auto=format&fit=crop&q=80',
    ],
    supplier: '义乌市的喜电子商务有限公司',
    supplierYears: 2,
    supplierCategory: '居家日用',
    supplierOrigin: '浙江金华 · 发货地',
    wholesalePrice: 4.86,
    activityPrice: 3.86,
    retailPrice: 29.9,
    profitMargin: 83.7,
    salesTotal: '2,500+ 件',
    stockTotal: '7,066 件',
    shippingFee: '¥2.5 起',
    skus: ['胖达小夜灯【趴姿款】', '胖达小夜灯【坐姿款】', '七彩遥控感应款'],
    selectedSku: '胖达小夜灯【趴姿款】',
    services: ['支持一件代发', '品质不符包赔', '晚发必赔', '7天无理由退货'],
    daysActive: 3,
    category: '家居日用',
    tags: ['氛围夜灯', '家居日用', '创意礼品', '1688 货源'],
    description: '采用高弹食品级硅胶，手感细腻轻捏解压，三档暖光无频闪，轻拍即亮，送礼爆款。',
    positioning: {
      title: '软萌外观 × 情绪陪伴',
      desc: '以熊猫造型、拍拍互动与氛围照明为主要卖点，适用于礼物与卧室摆件场景。',
    },
    identifiedInfo: {
      title: '规格与货源',
      desc: '趴姿款 / 1688 商品来源，参考单价 ¥4.86 · 支持一件代发。',
    },
    supplementInfo: {
      title: '材质、尺寸、包装',
      desc: '当前详情未完全公开包装重量。可在「资料补充」中持续记录、完善档案。',
    },
    tradeCompliance: {
      dispatchTime: '48小时极速现货发货',
      returnPolicy: '支持7天无理由，破损包赔',
      minOrder: '1件起批，支持一件代发',
    },
    merchantAbility: {
      factoryScale: '5000㎡ 硅胶注塑一体化厂房',
      responseRate: '3分钟响应率 98.6%',
      repeatRate: '42.8% 近90天高复购率',
    },
  },
  {
    id: '1688-002',
    title: '智能AI随身翻译耳机 实时双向跨语种通话降噪TWS',
    subTitle: '跨国商旅会议 · 多语言同声传译 · ENC四麦降噪',
    url: 'https://detail.1688.com/offer/789123456.html',
    images: [
      'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1572536147248-ac59a8abfa4b?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1484704849700-f032a568e944?w=800&auto=format&fit=crop&q=80',
    ],
    supplier: '深圳智联声学科技有限公司',
    supplierYears: 5,
    supplierCategory: '智能影音',
    supplierOrigin: '广东深圳 · 发货地',
    wholesalePrice: 42.5,
    activityPrice: 38.0,
    retailPrice: 199.0,
    profitMargin: 78.6,
    salesTotal: '12,500+ 件',
    stockTotal: '3,840 件',
    shippingFee: '包邮',
    skus: ['AI尊享版【黑金旗舰】', '标准版【皓月白】', '商务双舱版'],
    selectedSku: 'AI尊享版【黑金旗舰】',
    services: ['支持一件代发', '品质不符包赔', '48h快速发货', '一年质保换新'],
    daysActive: 2,
    category: '智能硬件',
    tags: ['一件代发', '48H发货', '海外跨境专供', '实力工厂'],
    description: '接入多语种大模型翻译协议，超低延迟跨国实时对讲，跨境独立站与抖音直播间爆款货源。',
    positioning: {
      title: 'AI出海 × 跨境翻译高客单',
      desc: '切中跨国旅行、外贸谈判、语言学习刚需，高利润率且具备强技术壁垒。',
    },
    identifiedInfo: {
      title: '供应链规格',
      desc: '蓝牙5.4旗舰低延迟芯片，内置40国语言本地离线包。',
    },
    supplementInfo: {
      title: '软件授权与服务器',
      desc: '需确认出海云端翻译API订阅费用是否包含在采购单价中。',
    },
    tradeCompliance: {
      dispatchTime: '24小时闪电发货',
      returnPolicy: '支持质量问题无忧退换',
      minOrder: '1件代发，大单可定制LOGO',
    },
    merchantAbility: {
      factoryScale: '拥有ISO9001声学消音室',
      responseRate: '平均响应时间 1.5分钟',
      repeatRate: '46.2% 跨境大卖家直供',
    },
  },
  {
    id: '1688-003',
    title: '桌面磁吸无线充电器 三合一折叠便携快充支架',
    subTitle: '苹果全家桶15W快充 · 铝合金折叠 · 商务差旅桌面美学',
    url: 'https://detail.1688.com/offer/789123457.html',
    images: [
      'https://images.unsplash.com/photo-1586953208448-b95a79798f07?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1616440347437-b1c73416efc2?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1618761714954-0b8cd0026356?w=800&auto=format&fit=crop&q=80',
    ],
    supplier: '东莞市立创电子科技有限公司',
    supplierYears: 4,
    supplierCategory: '数码配件',
    supplierOrigin: '广东东莞 · 发货地',
    wholesalePrice: 28.0,
    activityPrice: 25.5,
    retailPrice: 109.0,
    profitMargin: 74.3,
    salesTotal: '9,800+ 件',
    stockTotal: '11,200 件',
    shippingFee: '包邮',
    skus: ['深空灰【CNC铝合金款】', '太空银【旗舰快充款】'],
    selectedSku: '深空灰【CNC铝合金款】',
    services: ['一件代发', '开具专票', '品质金冠店', '晚发必赔'],
    daysActive: 3,
    category: '数码配件',
    tags: ['一件代发', '开具专票', '品质金冠店', '3C认证'],
    description: '铝合金CNC外壳，支持苹果全家桶15W峰值快充，小红书数码博主测评极高推荐。',
    positioning: {
      title: '桌搭极简风 × 高频快充刚需',
      desc: '专为果粉多设备桌面理线设计，折叠收纳适合移动办公与出差。',
    },
    identifiedInfo: {
      title: '认证与发热控制',
      desc: '已通过国家3C及Qi协议认证，内置NTC温控防止烫伤电池。',
    },
    supplementInfo: {
      title: '适配头配置说明',
      desc: '出厂默认标配C-C编织快充线，需确认是否附带30W氮化镓插头。',
    },
    tradeCompliance: {
      dispatchTime: '48小时发货',
      returnPolicy: '7天无理由，非人为保修1年',
      minOrder: '支持一件代发',
    },
    merchantAbility: {
      factoryScale: '拥有SMT贴片车间与老化房',
      responseRate: '旺旺秒回率 99.1%',
      repeatRate: '38.5% 数码外贸商稳定进货',
    },
  },
  {
    id: '1688-004',
    title: '掌上复古开源掌机 3.5寸IPS屏双摇杆便携游戏机',
    subTitle: '开源Linux系统 · 经典街机掌机模拟 · 怀旧小众极客单品',
    url: 'https://detail.1688.com/offer/789123458.html',
    images: [
      'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1592840496694-26d035b52b48?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1612287233207-6a1656886e00?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1551103782-8ab07afd45c1?w=800&auto=format&fit=crop&q=80',
    ],
    supplier: '深圳市霸王数码旗舰厂',
    supplierYears: 6,
    supplierCategory: '创意数码',
    supplierOrigin: '广东深圳 · 发货地',
    wholesalePrice: 95.0,
    activityPrice: 89.0,
    retailPrice: 268.0,
    profitMargin: 64.5,
    salesTotal: '6,400+ 件',
    stockTotal: '2,150 件',
    shippingFee: '¥4.0',
    skus: ['透明黑【64G万款游戏】', '复古白【128G全模拟器】'],
    selectedSku: '透明黑【64G万款游戏】',
    services: ['源头直供', '支持一件代发', '现货批发', '固件终身维护'],
    daysActive: 1,
    category: '创意数码',
    tags: ['源头直供', '支持一件代发', '现货批发', '极客改装'],
    description: '内置全格式模拟器，Linux系统可自编译固件，小众极客与怀旧圈高转化单品。',
    positioning: {
      title: '童年情怀 × 独立极客玩物',
      desc: '精准打击80/90后男性群体的情怀玩具，B站与小红书开箱流量爆发力极强。',
    },
    identifiedInfo: {
      title: '硬件方案与屏幕',
      desc: 'RK3326经典四核架构，640x480 OCA全贴合高刷屏。',
    },
    supplementInfo: {
      title: '游戏ROM版权合规',
      desc: '出厂纯净固件，需配合引导卡或自制ROM教程指引买家。',
    },
    tradeCompliance: {
      dispatchTime: '24小时现货秒发',
      returnPolicy: '7天无理由退换',
      minOrder: '1台起批',
    },
    merchantAbility: {
      factoryScale: '自主模具开发与组装流水线',
      responseRate: '技术客服全程在线指导',
      repeatRate: '29.8% 淘宝掌机店代销',
    },
  },
  {
    id: '1688-005',
    title: '全自动静音真空封口机 小型家用食品保鲜封口器',
    subTitle: '干湿两用强吸力 · 保鲜锁水防串味 · 赠20只食品级纹路袋',
    url: 'https://detail.1688.com/offer/789123459.html',
    images: [
      'https://images.unsplash.com/photo-1584269600464-37b1b58a9fe7?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1544816155-12df9643f363?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1584992236310-6edddc08acff?w=800&auto=format&fit=crop&q=80',
    ],
    supplier: '浙江乐享电器实业有限公司',
    supplierYears: 8,
    supplierCategory: '家居百货',
    supplierOrigin: '浙江金华 · 发货地',
    wholesalePrice: 18.5,
    activityPrice: 16.8,
    retailPrice: 69.9,
    profitMargin: 73.5,
    salesTotal: '21,000+ 件',
    stockTotal: '18,500 件',
    shippingFee: '包邮',
    skus: ['象牙白【标配版送20袋】', '曜石黑【升级强抽版送50袋】'],
    selectedSku: '象牙白【标配版送20袋】',
    services: ['源头工厂', '爆款代发', '破损包赔', '终身耗材折扣'],
    daysActive: 5,
    category: '家居百货',
    tags: ['源头工厂', '爆款代发', '破损包赔', '团长严选'],
    description: '干湿两用强劲大吸力，送20只食品级纹路袋，私域与各大团长主推刚需日用品。',
    positioning: {
      title: '厨房刚需 × 食品锁鲜高频使用',
      desc: '家庭分装锁鲜与冰箱收纳神器，短视频实操对比视觉冲击力强。',
    },
    identifiedInfo: {
      title: '负压泵与加热丝寿命',
      desc: '60kPa大负压真空泵，30cm加长封口尺寸，可同时封存多包。',
    },
    supplementInfo: {
      title: '耗材复购与搭售',
      desc: '建议配合纹理真空卷袋组合销售，拉高客单价与终身复购。',
    },
    tradeCompliance: {
      dispatchTime: '48小时发货',
      returnPolicy: '支持退换，质量包赔',
      minOrder: '1台代发',
    },
    merchantAbility: {
      factoryScale: '年产能超百万台小家电制造基地',
      responseRate: '客服3分钟极速响应',
      repeatRate: '41.0% 私域团购核心供货商',
    },
  },
  {
    id: '1688-006',
    title: '人体工学减压记忆棉坐垫 办公久坐透气尾椎保护垫',
    subTitle: '慢回弹太空记忆棉 · W型包裹双臀 · 中空导气久坐不累',
    url: 'https://detail.1688.com/offer/789123460.html',
    images: [
      'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1540518614846-7ede433c4ef9?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=800&auto=format&fit=crop&q=80',
    ],
    supplier: '南通舒眠家居科技有限公司',
    supplierYears: 3,
    supplierCategory: '家居百货',
    supplierOrigin: '江苏南通 · 发货地',
    wholesalePrice: 15.8,
    activityPrice: 14.5,
    retailPrice: 59.0,
    profitMargin: 73.2,
    salesTotal: '15,800+ 件',
    stockTotal: '8,400 件',
    shippingFee: '¥3.0',
    skus: ['藏青色【透气磁布面料】', '烟灰色【四季天丝款】'],
    selectedSku: '藏青色【透气磁布面料】',
    services: ['实力商家', '48H发货', '一件代发', '无异味包退'],
    daysActive: 2,
    category: '家居百货',
    tags: ['实力商家', '48H发货', '一件代发', '职场刚需'],
    description: '慢回弹太空记忆棉，中空导气孔设计，打工人办公与考研党高复购刚需。',
    positioning: {
      title: '职场痛点 × 办公久坐健康护理',
      desc: '专解程序员、白领、学生久坐腰酸背痛与尾椎压迫，痛点转化率高。',
    },
    identifiedInfo: {
      title: '密度与回弹参数',
      desc: '60D高密度记忆棉内芯，5秒恒温慢回弹，久坐不易塌陷。',
    },
    supplementInfo: {
      title: '外套可拆洗与包装体积',
      desc: '支持真空压缩袋包装以降低跨境与国内快递体积重运费。',
    },
    tradeCompliance: {
      dispatchTime: '48小时发货',
      returnPolicy: '7天无理由退换',
      minOrder: '支持一件代发',
    },
    merchantAbility: {
      factoryScale: '南通家纺产业带核心实体工厂',
      responseRate: '响应率 97.9%',
      repeatRate: '35.6% 企业工会采购核心货源',
    },
  },
  {
    id: '1688-007',
    title: 'RGB律动拾音氛围灯 音乐节奏声控桌面氛围感立柱',
    subTitle: '32位ARM声控处理器 · 8种动效节奏 · 铝合金电竞桌面美学',
    url: 'https://detail.1688.com/offer/789123461.html',
    images: [
      'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1518770660439-4636190af475?w=800&auto=format&fit=crop&q=80',
    ],
    supplier: '深圳市明辉光电有限公司',
    supplierYears: 5,
    supplierCategory: '数码配件',
    supplierOrigin: '广东深圳 · 发货地',
    wholesalePrice: 12.0,
    activityPrice: 10.5,
    retailPrice: 45.0,
    profitMargin: 73.3,
    salesTotal: '18,200+ 件',
    stockTotal: '14,000 件',
    shippingFee: '¥2.5',
    skus: ['黑色充电款【32位立柱】', '银色插电款【APP智控款】'],
    selectedSku: '黑色充电款【32位立柱】',
    services: ['爆款货源', '一件代发', '7天无理由', '灯珠质保两年'],
    daysActive: 4,
    category: '数码配件',
    tags: ['爆款货源', '一件代发', '7天无理由', '电竞桌搭'],
    description: '32位ARM处理器，拾音敏锐内置多种动效，电竞桌搭与短视频拍摄利器。',
    positioning: {
      title: '电竞桌搭 × 音乐发烧友氛围感',
      desc: '随着音乐节奏起伏跳动，小红书数码桌搭视频出镜率极高的点睛好物。',
    },
    identifiedInfo: {
      title: '拾音算法与灵敏度',
      desc: '高灵敏度全向电容麦，AGC自动增益控制，滤除环境底噪。',
    },
    supplementInfo: {
      title: '车载出风口夹配件',
      desc: '可增配车载出风口底座，跨界拓宽汽车内饰改装品类。',
    },
    tradeCompliance: {
      dispatchTime: '24小时发货',
      returnPolicy: '7天无理由',
      minOrder: '1件代发',
    },
    merchantAbility: {
      factoryScale: '光电SMT产线与光衰检测室',
      responseRate: '响应率 98.4%',
      repeatRate: '31.2% 天猫淘宝店主推',
    },
  },
  {
    id: '1688-008',
    title: '多功能数显户外露营强光手电筒 超长续航带充电宝功能',
    subTitle: '超亮白激光射程1000米 · 伸缩变焦 · Type-C双向快充应急',
    url: 'https://detail.1688.com/offer/789123462.html',
    images: [
      'https://images.unsplash.com/photo-1510519138161-58474ebf8804?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1508873696983-2df5703bc20d?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1533240332313-0db49b459ad6?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?w=800&auto=format&fit=crop&q=80',
    ],
    supplier: '宁波极光户外用品有限公司',
    supplierYears: 7,
    supplierCategory: '户外出行',
    supplierOrigin: '浙江宁波 · 发货地',
    wholesalePrice: 22.0,
    activityPrice: 19.8,
    retailPrice: 88.0,
    profitMargin: 75.0,
    salesTotal: '8,900+ 件',
    stockTotal: '5,600 件',
    shippingFee: '包邮',
    skus: ['大号双电版【26650高容量】', '标配单电版【日常家用】'],
    selectedSku: '大号双电版【26650高容量】',
    services: ['工厂直销', '品质现货', '一件代发', '终身换灯珠'],
    daysActive: 1,
    category: '户外出行',
    tags: ['工厂直销', '品质现货', '一件代发', '户外刚需'],
    description: '超亮白激光灯珠，数显剩余电量，Type-C双向应急快充，春季自驾露营热品。',
    positioning: {
      title: '自驾越野 × 应急防灾安防照明',
      desc: '满足夜钓、户外露营、车载应急自救等多重场景，受众基数大。',
    },
    identifiedInfo: {
      title: '流明与电池续航',
      desc: '白激光P90灯芯实测2800流明，内置电量数显屏直观查看百分比。',
    },
    supplementInfo: {
      title: '防水等级与跌落测试',
      desc: 'IPX6生活级防水，航空级铝合金机身支持1.5米防跌摔。',
    },
    tradeCompliance: {
      dispatchTime: '24小时闪电发货',
      returnPolicy: '7天无理由退换',
      minOrder: '1件代发',
    },
    merchantAbility: {
      factoryScale: '宁海手电筒基地核心龙头厂',
      responseRate: '响应率 99.0%',
      repeatRate: '33.4% 跨境亚马逊及私域供货',
    },
  },
  {
    id: '1688-009',
    title: '纳米防雾擦镜布 眼镜防雾神器长效除雾湿巾',
    subTitle: '单片密封独立装 · 擦拭一次防雾24小时 · 吃火锅戴口罩刚需',
    url: 'https://detail.1688.com/offer/789123463.html',
    images: [
      'https://images.unsplash.com/photo-1591076482161-42ce6da69f67?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1574258495973-f010dfbb5371?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1508296695146-257a814070b4?w=800&auto=format&fit=crop&q=80',
    ],
    supplier: '义乌市洁丽日用品商行',
    supplierYears: 4,
    supplierCategory: '家居百货',
    supplierOrigin: '浙江金华 · 发货地',
    wholesalePrice: 1.2,
    activityPrice: 0.95,
    retailPrice: 9.9,
    profitMargin: 87.8,
    salesTotal: '45,000+ 件',
    stockTotal: '68,000 件',
    shippingFee: '¥1.5 起',
    skus: ['10片尝鲜体验装', '50片家庭实惠装', '100片批发大盒装'],
    selectedSku: '50片家庭实惠装',
    services: ['暴利引流款', '小件代发', '现货秒发', '品质保证'],
    daysActive: 3,
    category: '家居百货',
    tags: ['暴利引流款', '小件代发', '现货秒发', '高频消耗'],
    description: '单片独立装，擦拭一次防雾长达24小时，吃火锅戴口罩刚需高频消耗品。',
    positioning: {
      title: '高频刚需 × 极致暴利小单品',
      desc: '单片成本毛钱级别，客单售价9.9~19.9包邮，小红书与短视频引流效果极佳。',
    },
    identifiedInfo: {
      title: '防雾原理与成分',
      desc: '采用纳米亲水有机高分子涂层，不伤镜片防反光膜。',
    },
    supplementInfo: {
      title: '保质期与密封包装',
      desc: '铝箔袋密封避光储存保质期长达3年，开封后建议6个月内用完。',
    },
    tradeCompliance: {
      dispatchTime: '当天秒发',
      returnPolicy: '破损包换',
      minOrder: '支持一件代发，量大运费包邮',
    },
    merchantAbility: {
      factoryScale: '日产防雾湿巾超20万片无尘车间',
      responseRate: '秒级响应率 99.5%',
      repeatRate: '52.1% 淘系拼系爆品卖家直供',
    },
  },
];

export function AlibabaWorkspace({ active }: { active: boolean }) {
  const listTopRef = useRef<HTMLDivElement>(null);

  // 独立浏览器与登录状态
  const [browserState, setBrowserState] = useState({
    status: 'checking',
    message: '授权状态：正在检测 1688 浏览器…',
  });
  const [busy, setBusy] = useState(false);
  const [browserMsg, setBrowserMsg] = useState('');

  // 货源探测数据池
  const [products, setProducts] = useState<AlibabaProductItem[]>(() => {
    try {
      const saved = localStorage.getItem('bailieluobu_1688_cache_v2');
      return saved ? JSON.parse(saved) : SEED_1688_PRODUCTS;
    } catch {
      return SEED_1688_PRODUCTS;
    }
  });

  const [loading, setLoading] = useState(false);
  const [lastFetchTime, setLastFetchTime] = useState<string>(() => {
    return localStorage.getItem('bailieluobu_1688_last_fetch') || '今天 10:45:10';
  });

  // 主视图 Tab：当前猎捕页 vs 我的收藏页
  const [activeTab, setActiveTab] = useState<'current' | 'favorites'>('current');

  // 维度模式选择：'all' | 'profit' | 'dropship' | 'factory'
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'profit' | 'dropship' | 'factory'>('all');

  // 当前选中的商品 ID (用于右侧大卡预览)
  const [selectedProductId, setSelectedProductId] = useState<string>('1688-001');

  // 右侧大卡当前轮播缩略图高亮索引
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0);

  // 右侧大卡底部 Tab 切换
  const [activeTabDetail, setActiveTabDetail] = useState<'overview' | 'compliance' | 'merchant' | 'notes'>('overview');

  // 已经加入“我的产品库”的反馈集合
  const [addedLibraryMap, setAddedLibraryMap] = useState<Record<string, boolean>>({});

  // 复制反馈
  const [copiedLink, setCopiedLink] = useState(false);

  // 收藏的商品 ID 集合
  const [capturedIds, setCapturedIds] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem('bailieluobu_1688_captured');
      return new Set(saved ? JSON.parse(saved) : ['1688-001']);
    } catch {
      return new Set(['1688-001']);
    }
  });

  // 收藏的商品实体字典
  const [favoriteProductsMap, setFavoriteProductsMap] = useState<Record<string, AlibabaProductItem>>(() => {
    try {
      const saved = localStorage.getItem('bailieluobu_1688_favorite_items_v2');
      if (saved) return JSON.parse(saved);
      return { '1688-001': SEED_1688_PRODUCTS[0] };
    } catch {
      return { '1688-001': SEED_1688_PRODUCTS[0] };
    }
  });

  // 本地文字记录笔记 (按商品 ID 存储私有研报笔记)
  const [productNotes, setProductNotes] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem('bailieluobu_1688_notes');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [noteInputText, setNoteInputText] = useState<string>('');
  const [isEditingNote, setIsEditingNote] = useState(false);

  // 规格选择状态映射
  const [selectedSkuMap, setSelectedSkuMap] = useState<Record<string, string>>({
    '1688-001': '胖达小夜灯【趴姿款】',
  });

  // 检测独立浏览器会话状态
  const refreshBrowserState = useCallback(async () => {
    try {
      const res = await fetch('/social-app/api/1688/state', {
        headers: { 'x-social-request': '1' },
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const data = await res.json();
        setBrowserState({ status: data.status, message: data.message });
      } else {
        setBrowserState({ status: 'closed', message: '授权状态：1688 独立浏览器未开启' });
      }
    } catch {
      setBrowserState({ status: 'closed', message: '授权状态：1688 浏览器未打开' });
    }
  }, []);

  useEffect(() => {
    if (active) {
      void refreshBrowserState();
      const timer = setInterval(() => void refreshBrowserState(), 6000);
      return () => clearInterval(timer);
    }
  }, [active, refreshBrowserState]);

  // 打开 1688 独立浏览器
  const openBrowser = async () => {
    setBusy(true);
    setBrowserMsg('');
    try {
      const res = await fetch('/social-app/api/1688/open', {
        method: 'POST',
        headers: { 'x-social-request': '1' },
      });
      const data = await res.json();
      if (res.ok) {
        setBrowserMsg(data.message || '1688 独立浏览器已打开并置前');
        await refreshBrowserState();
      } else {
        alert(data.error || '打开 1688 浏览器失败');
      }
    } catch (e) {
      alert('连接服务异常: ' + (e instanceof Error ? e.message : '请检查后端'));
    } finally {
      setBusy(false);
    }
  };

  // 收藏 / 取消收藏
  const toggleCapture = (item: AlibabaProductItem) => {
    const itemId = item.id;
    const isNowCaptured = capturedIds.has(itemId);

    setCapturedIds((prev) => {
      const next = new Set(prev);
      if (isNowCaptured) next.delete(itemId);
      else next.add(itemId);
      try {
        localStorage.setItem('bailieluobu_1688_captured', JSON.stringify([...next]));
      } catch {
        /* ignore */
      }
      return next;
    });

    setFavoriteProductsMap((prev) => {
      const next = { ...prev };
      if (isNowCaptured) delete next[itemId];
      else next[itemId] = item;
      try {
        localStorage.setItem('bailieluobu_1688_favorite_items_v2', JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  // 保存本地选品文字记录
  const handleSaveCurrentNote = (itemId: string) => {
    const text = noteInputText.trim();
    setProductNotes((prev) => {
      const next = { ...prev };
      if (text) next[itemId] = text;
      else delete next[itemId];
      try {
        localStorage.setItem('bailieluobu_1688_notes', JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
    setIsEditingNote(false);
  };

  // 删除本地选品文字记录
  const handleDeleteCurrentNote = (itemId: string) => {
    setProductNotes((prev) => {
      const next = { ...prev };
      delete next[itemId];
      try {
        localStorage.setItem('bailieluobu_1688_notes', JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
    setNoteInputText('');
    setIsEditingNote(false);
  };

  // 刷新抓取
  const handleRefreshRankings = () => {
    setLoading(true);
    setTimeout(() => {
      const now = new Date();
      const timeStr = `${now.getMonth() + 1}月${now.getDate()}日 ${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
      setLastFetchTime(timeStr);
      localStorage.setItem('bailieluobu_1688_last_fetch', timeStr);
      setProducts([...SEED_1688_PRODUCTS]);
      setLoading(false);
    }, 600);
  };

  // 筛选过滤
  const filteredProducts = products.filter((p) => {
    if (categoryFilter === 'profit') return p.profitMargin >= 75;
    if (categoryFilter === 'dropship') return p.services.includes('支持一件代发') || p.tags.includes('一件代发');
    if (categoryFilter === 'factory') return p.tags.includes('实力工厂') || p.tags.includes('源头工厂') || p.services.includes('源头工厂');
    return true;
  });

  const favoriteList = Object.values(favoriteProductsMap);
  const displayList = activeTab === 'current' ? filteredProducts : favoriteList;

  // 当前激活的大卡商品实体
  const currentProduct =
    displayList.find((p) => p.id === selectedProductId) ||
    displayList[0] ||
    products[0] ||
    SEED_1688_PRODUCTS[0];

  // 当商品切换时重置图片索引与笔记输入框
  useEffect(() => {
    setActiveImageIndex(0);
    setNoteInputText(productNotes[currentProduct?.id] || '');
    setIsEditingNote(false);
  }, [currentProduct?.id, productNotes]);

  // 加入我的产品库
  const handleAddToLibrary = (id: string) => {
    setAddedLibraryMap((prev) => ({ ...prev, [id]: true }));
    setTimeout(() => {
      setAddedLibraryMap((prev) => ({ ...prev, [id]: false }));
    }, 3000);
  };

  // 复制产品资料链接
  const handleCopyProfile = (item: AlibabaProductItem) => {
    const text = `【1688选品档案】${item.title}\n采购单价: ¥${item.wholesalePrice} | 建议零售: ¥${item.retailPrice} (利润率 ${item.profitMargin}%)\n供应商: ${item.supplier}\n货源链接: ${item.url}`;
    void navigator.clipboard.writeText(text);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="space-y-4">
      {/* 1. 二级Tab与授权工具条 (1:1 对齐小红书图2标杆规范：左侧猎捕/收藏 Tab 胶囊，右侧授权状态与胶囊按钮) */}
      <div className="xhs-workspace-toolbar">
        <div className="xhs-workspace-tabs" role="tablist" aria-label="1688工作区">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'current'}
            onClick={() => setActiveTab('current')}
            className={`xhs-subnav-btn ${activeTab === 'current' ? 'is-active' : ''}`}
          >
            <Compass size={17} />
            <span>当前猎捕页</span>
            <small>{filteredProducts.length}</small>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'favorites'}
            onClick={() => setActiveTab('favorites')}
            className={`xhs-subnav-btn ${activeTab === 'favorites' ? 'is-active' : ''}`}
          >
            <BookmarkCheck size={17} />
            <span>我的收藏页</span>
            <small>{favoriteList.length}</small>
          </button>
        </div>

        {/* 右侧：授权状态与图2同款胶囊操作按钮 */}
        <div className="xhs-workspace-auth">
          <div className="xhs-auth-divider" aria-hidden="true" />
          <span role="status" className="xhs-auth-label">
            授权状态：
            <strong
              className={`auth-status-tag ${
                browserState.status === 'logged-in'
                  ? 'is-logged-in'
                  : browserState.status === 'checking'
                  ? 'is-checking'
                  : 'is-not-logged-in'
              }`}
            >
              {browserState.status === 'logged-in'
                ? ((browserState as any).user ? `已登录 (${(browserState as any).user})` : '已登录')
                : browserState.status === 'checking'
                ? '正在检测…'
                : '未登录'}
            </strong>
          </span>

          {/* 授权登录胶囊按钮 */}
          <button
            type="button"
            disabled={busy}
            onClick={openBrowser}
            title="打开已保存登录状态的独立 1688 采购浏览器"
            className="xhs-auth-login-pill"
          >
            <span>{busy ? '正在打开…' : '授权登录'}</span>
            <ArrowUpRight size={14} className="shrink-0" />
          </button>

          {/* 重新检测胶囊按钮 */}
          <button
            type="button"
            onClick={refreshBrowserState}
            title="重新检测 1688 独立浏览器状态"
            className="xhs-auth-refresh-pill"
          >
            <RefreshCw size={13} className="shrink-0 text-[#080F35]/58" />
            <span>重新检测</span>
          </button>
        </div>
      </div>

      <div ref={listTopRef} />

      {/* 2. 商机选品维度过滤与抓取控制条 (对齐图2第二行控制条样式) */}
      <div className="rounded-2xl border border-[#C9C5FF]/90 bg-white p-3.5 sm:p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#080F35]/72 flex items-center gap-1">
            <ShoppingBag size={13} className="text-[#080F35]/58" /> 商机选品维度：
          </span>
          {[
            { key: 'all', label: '🔥 全部高潜货源' },
            { key: 'profit', label: '💰 暴利单品 (利润率≥75%)' },
            { key: 'dropship', label: '📦 一件代发严选' },
            { key: 'factory', label: '🏭 实力源头工厂' },
          ].map((p) => {
            const isSelected = categoryFilter === p.key;
            return (
              <button
                key={p.key}
                type="button"
                onClick={() => setCategoryFilter(p.key as any)}
                className={`px-3 py-1.5 text-xs rounded-xl font-medium transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-gradient-to-r from-[#0131CD] to-[#0131CD] text-white font-semibold shadow-xs'
                    : 'bg-[#E8EFFF] text-[#080F35]/58 border border-[#C9C5FF]/80 hover:bg-[#E8EFFF]'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <div className="ml-auto flex items-center gap-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] text-xs text-[#080F35]/58 shadow-2xs font-mono">
            <Clock size={13} className="text-[#080F35]/45 shrink-0" />
            <span className="text-[#080F35]/45 font-sans">上次抓取:</span>
            <strong className="text-[#080F35]/72 font-semibold">{lastFetchTime}</strong>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleRefreshRankings}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0131CD] to-[#0131CD] hover:from-[#0131CD] hover:to-[#0131CD] text-white text-xs font-semibold shadow-md shadow-[#C9C5FF] transition-all cursor-pointer disabled:opacity-50"
            title="手动重新扫描 1688 全网爆品与高利润货源"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            {loading ? '正在探测源头商机…' : '🎯 立即罗捕商机榜'}
          </button>
        </div>
      </div>

      {/* 核心双翼协同工作台：左小卡列表 (图3形式) + 右大卡深度预览 (图2形式) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* =========================================================================
            左侧：图3样式精选小卡列表 (占 5 列，采用绝对定位填充外壳，确保左侧高度与右侧下方严格同高齐平)
            ========================================================================= */}
        <div className="xl:col-span-5 relative w-full xl:h-full min-h-0">
          <div className="xl:absolute xl:inset-0 xl:w-full xl:h-full flex flex-col space-y-3">
            <div className="flex items-center justify-between px-1 shrink-0">
              <span className="text-sm font-bold text-[#080F35] flex items-center gap-1.5">
                <SlidersHorizontal size={15} className="text-[#080F35]" />
                <span>货源小卡列表 ({displayList.length})</span>
              </span>
              <span className="text-xs text-[#080F35]/45">点击任意小卡在右侧即时研判大卡</span>
            </div>

            {displayList.length === 0 ? (
              <div className="flex-1 rounded-2xl border border-dashed border-[#C9C5FF] bg-[#C9C5FF]/20 p-10 flex flex-col items-center justify-center text-center space-y-3">
                <BookmarkCheck size={28} className="text-[#080F35] mx-auto" />
                <h4 className="text-sm font-bold text-[#080F35]">暂无符合条件的货源</h4>
                <p className="text-xs text-[#080F35]/58">尝试切换上方的筛选条件或主视图 Tab。</p>
              </div>
            ) : (
              <div className="flex-1 min-h-0 max-xl:max-h-[600px] space-y-3.5 overflow-y-auto pr-1.5 pb-1 scrollbar-thin scrollbar-thumb-slate-200">
                {displayList.map((item) => {
                  const isSelected = item.id === currentProduct?.id;
                  const isCaptured = capturedIds.has(item.id);
                  const currentSku = selectedSkuMap[item.id] || item.skus[0] || '默认款式';

                  return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedProductId(item.id)}
                    className={`relative rounded-2xl bg-white border transition-all duration-200 cursor-pointer overflow-hidden p-4 shadow-sm hover:shadow-md ${
                      isSelected
                        ? 'border-[#C9C5FF] ring-2 ring-[#080F35]/20 bg-[#C9C5FF]/10'
                        : 'border-[#C9C5FF] hover:border-[#C9C5FF]'
                    }`}
                  >
                    {/* 小卡内部结构：左侧主图 + 右侧信息 (100% 对齐图3) */}
                    <div className="flex gap-3.5 items-start">
                      {/* 左侧方形主图展示 */}
                      <div className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-xl overflow-hidden shrink-0 bg-[#080F35] border border-slate-150 group">
                        <img
                          src={item.images[0]}
                          alt={item.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        {/* 气泡文字角标 (趣味标签) */}
                        <div className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-xs text-[10px] text-white font-semibold">
                          生气就摸他
                        </div>
                        {/* 序号标 */}
                        <div className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/70 text-[9px] text-white/90 font-mono">
                          01 / {item.images.length}
                        </div>
                      </div>

                      {/* 右侧核心详情内容 */}
                      <div className="flex-1 min-w-0 space-y-1.5">
                        {/* 标题行 + 右上角爱心收藏 */}
                        <div className="flex items-start justify-between gap-1.5">
                          <h3 className="text-sm sm:text-base font-bold text-[#080F35] truncate tracking-tight hover:text-[#080F35] transition-colors">
                            {item.title}
                          </h3>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleCapture(item);
                            }}
                            className={`p-1 rounded-full hover:bg-[#E8EFFF] transition-colors cursor-pointer shrink-0 ${
                              isCaptured ? 'text-[#080F35]' : 'text-[#080F35]/45 hover:text-[#080F35]/58'
                            }`}
                            title={isCaptured ? '已收藏' : '加入收藏'}
                          >
                            <Heart size={16} fill={isCaptured ? 'currentColor' : 'none'} />
                          </button>
                        </div>

                        {/* 副标题 */}
                        <p className="text-xs text-[#080F35]/58 truncate">{item.subTitle}</p>

                        {/* 1688 供应商名称行 */}
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="px-1.5 py-0.2 rounded bg-[#C9C5FF] text-[#080F35] font-bold text-[10px]">
                            1688
                          </span>
                          <span className="text-[#080F35]/58 font-medium truncate">{item.supplier}</span>
                          <ChevronRight size={13} className="text-[#080F35]/45 shrink-0" />
                        </div>

                        {/* 标签组 */}
                        <div className="flex flex-wrap items-center gap-1">
                          {item.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="px-2 py-0.5 rounded bg-[#E8EFFF] text-[#080F35]/58 text-[10.5px] font-medium"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>

                        {/* 价格与销售数据行 */}
                        <div className="flex items-baseline justify-between pt-0.5">
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-lg font-black text-[#080F35]">
                              <span className="text-xs">¥</span> {item.wholesalePrice}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-[#C9C5FF] text-[#080F35] text-[10.5px] font-semibold border border-[#C9C5FF]">
                              新人价 ¥{item.activityPrice}
                            </span>
                          </div>
                          <span className="text-xs text-[#080F35]/58 font-medium">已售 {item.salesTotal}</span>
                        </div>

                        {/* 规格与库存行 */}
                        <div className="flex items-center justify-between text-xs pt-0.5">
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-[#C9C5FF] bg-[#E8EFFF] text-[#080F35]/72 text-[11px] font-medium">
                            <Box size={11} className="text-[#080F35]/58" />
                            <span className="truncate max-w-[140px]">{currentSku}</span>
                            <ChevronDown size={11} className="text-[#080F35]/45" />
                          </div>
                          <div className="inline-flex items-center gap-1 text-[11px] text-[#080F35]/58">
                            <Layers size={11} className="text-[#080F35]/45" />
                            <span>库存 {item.stockTotal}</span>
                          </div>
                        </div>

                        {/* 履约保障小标签 */}
                        <div className="flex items-center gap-2 pt-1 text-[10.5px] text-[#080F35]/58">
                          <span className="inline-flex items-center gap-0.5 text-[#080F35]">
                            <ShieldCheck size={11} className="text-[#080F35]" /> 品质不符包赔
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-[#080F35]">
                            <Truck size={11} className="text-[#080F35]" /> 7天无理由退货
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-[#080F35]">
                            <Flame size={11} className="text-[#080F35]" /> 48h快速发货
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 底部双按钮：收藏 + 查看详情 (图3精髓) */}
                    <div className="mt-3.5 pt-3 border-t border-[#E8EFFF] flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleCapture(item);
                        }}
                        className={`flex-1 py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                          isCaptured
                            ? 'bg-[#E8EFFF] border-[#080F35] text-[#080F35]'
                            : 'bg-[#E8EFFF] border-[#C9C5FF] text-[#080F35]/72 hover:bg-[#E8EFFF]'
                        }`}
                      >
                        <Heart size={14} className={isCaptured ? 'fill-[#080F35] text-[#080F35]' : 'text-[#080F35]/58'} />
                        <span>{isCaptured ? '已收藏' : '收藏'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedProductId(item.id)}
                        className={`flex-2 py-2 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer shadow-sm ${
                          isSelected
                            ? 'bg-[#0131CD] text-white shadow-[#C9C5FF]'
                            : 'bg-gradient-to-r from-[#0131CD] to-[#0131CD] hover:from-[#0131CD] hover:to-[#0131CD] text-white'
                        }`}
                      >
                        <span>{isSelected ? '正在研判中' : '查看详情'}</span>
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          </div>
        </div>

        {/* =========================================================================
            右侧：图2样式高保真商品档案大卡 (占 7 列)
            ========================================================================= */}
        <div className="xl:col-span-7 space-y-3 sticky top-4">
          {/* 面包屑与大标题 (对齐图2顶部) */}
          <div className="px-1 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs text-[#080F35]/45 font-medium tracking-wide flex items-center gap-1.5">
                <span>工作空间</span>
                <span>/</span>
                <span>产品资料库</span>
                <span>/</span>
                <span className="text-[#080F35]/72 font-semibold">商品档案</span>
              </div>
              <h2 className="text-xl font-black text-[#080F35] mt-1">
                商品基本信息 <span className="text-[#080F35]/45 font-normal text-sm">/ Product profile</span>
              </h2>
              <p className="text-xs text-[#080F35]/58 mt-0.5">
                把分散在商品详情页的信息，整理成可研究、可收藏、可持续补充的产品档案。
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-[#E8EFFF] text-[#080F35]/58 text-xs font-mono font-semibold">
                DEMO / 1688
              </span>
              <span className="text-xs text-[#080F35]/45">信息采集示例</span>
            </div>
          </div>

          {/* 白色主卡容器 (图2主体) */}
          <div className="rounded-2xl border border-[#C9C5FF]/90 bg-white p-5 lg:p-6 shadow-sm space-y-6">
            {/* 上半部：左右双栏 (左大图视频展示 + 右核心属性履约) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* 左半区：多媒体商品轮播/大图/视频展示区 (占 5 列) */}
              <div className="lg:col-span-5 space-y-3">
                {/* 大展示框 */}
                <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-[#080F35] border border-[#C9C5FF] shadow-inner group">
                  <img
                    src={currentProduct.images[activeImageIndex] || currentProduct.images[0]}
                    alt={currentProduct.title}
                    className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
                  />

                  {/* 黑色毛玻璃胶囊：主题视频封面 */}
                  <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md text-white text-xs font-semibold flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#080F35] animate-pulse" />
                    <span>主题视频封面</span>
                  </div>

                  {/* 居中大播放按钮 (视频原型) */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-14 h-14 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center text-white border border-white/30 shadow-lg">
                      <Play size={24} className="ml-1 fill-white" />
                    </div>
                  </div>

                  {/* 右侧切换下一张按钮 */}
                  <button
                    type="button"
                    onClick={() =>
                      setActiveImageIndex((prev) => (prev + 1) % currentProduct.images.length)
                    }
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/40 hover:bg-black/60 text-white backdrop-blur-sm transition-colors cursor-pointer"
                    title="下一张素材"
                  >
                    <ChevronRight size={18} />
                  </button>

                  {/* 底部控制行：视频时间进度与序号 */}
                  <div className="absolute bottom-0 inset-x-0 p-3 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex items-center justify-between text-xs text-white/90">
                    <div className="flex items-center gap-2 font-mono">
                      <Volume2 size={14} className="text-white/80" />
                      <span>00:00 / 00:54</span>
                    </div>
                    <div className="font-mono text-xs font-semibold">
                      0{activeImageIndex + 1} / 0{currentProduct.images.length}
                    </div>
                  </div>
                </div>

                {/* 缩略图切换行 (对齐图2：4张素材 + 商品素材·4) */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {currentProduct.images.map((img, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActiveImageIndex(idx)}
                        className={`w-12 h-12 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                          activeImageIndex === idx
                            ? 'border-[#C9C5FF] ring-2 ring-[#080F35]/30'
                            : 'border-[#C9C5FF] hover:border-[#C9C5FF] opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img src={img} alt={`素材 ${idx + 1}`} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>

                  <div className="inline-flex items-center gap-1 text-xs text-[#080F35]/58 font-medium">
                    <Layers size={13} className="text-[#080F35]/45" />
                    <span>商品素材 · {currentProduct.images.length}</span>
                  </div>
                </div>
              </div>

              {/* 右半区：核心产品档案与履约属性区 (占 7 列) */}
              <div className="lg:col-span-7 space-y-4">
                {/* 编号标 */}
                <div className="text-[11px] font-bold text-[#080F35]/45 tracking-wider">
                  —— SELECTED PRODUCT / {currentProduct.id.replace('1688-', '')}
                </div>

                {/* 标题与副标题 */}
                <div>
                  <h1 className="text-xl sm:text-2xl font-black text-[#080F35] tracking-tight leading-snug">
                    {currentProduct.title}
                  </h1>
                  <p className="text-xs sm:text-sm text-[#080F35]/58 mt-1 leading-relaxed">
                    {currentProduct.subTitle}
                  </p>
                </div>

                {/* 标签组 */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {currentProduct.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-1 rounded-lg bg-[#E8EFFF] text-[#080F35]/58 text-xs font-semibold border border-[#C9C5FF]/60"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                {/* 1688 货源商家信息条 */}
                <div className="p-3 rounded-xl bg-[#C9C5FF]/50 border border-[#C9C5FF] flex items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="px-1.5 py-0.5 rounded bg-[#0131CD] text-white font-black text-xs shrink-0">
                      1688
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-[#080F35] truncate">
                        {currentProduct.supplier}
                      </div>
                      <div className="text-[11px] text-[#080F35]/58">
                        入驻 {currentProduct.supplierYears} 年 · 主营{currentProduct.supplierCategory}
                      </div>
                    </div>
                  </div>

                  <a
                    href={currentProduct.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-[#080F35] hover:text-[#080F35] font-semibold shrink-0 flex items-center gap-1 hover:underline"
                  >
                    <span>查看商家信息</span>
                    <ArrowUpRight size={13} />
                  </a>
                </div>

                {/* 参考采购单价盒 */}
                <div className="p-3.5 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF]/80 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-[#080F35]/58">
                    <span>参考采购单价 · 一件起批</span>
                    <span className="font-medium text-[#080F35]/58">{currentProduct.supplierOrigin}</span>
                  </div>

                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl sm:text-3xl font-black text-[#080F35]">
                      <span className="text-base font-bold">¥</span> {currentProduct.wholesalePrice}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#C9C5FF] text-[#080F35] font-bold text-xs">
                      新人价 ¥{currentProduct.activityPrice}
                    </span>
                  </div>

                  <div className="text-[11px] text-[#080F35]/45">
                    源自页面展示价格，实际成交以平台为准
                  </div>
                </div>

                {/* 三联指标框 (累计销量 / 当前库存 / 参考运费) */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="p-2.5 rounded-xl border border-[#C9C5FF] bg-white">
                    <div className="text-[11px] text-[#080F35]/45 font-medium">累计销量</div>
                    <div className="text-sm sm:text-base font-extrabold text-[#080F35] mt-0.5">
                      {currentProduct.salesTotal}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl border border-[#C9C5FF] bg-white">
                    <div className="text-[11px] text-[#080F35]/45 font-medium">当前库存</div>
                    <div className="text-sm sm:text-base font-extrabold text-[#080F35] mt-0.5">
                      {currentProduct.stockTotal}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl border border-[#C9C5FF] bg-white">
                    <div className="text-[11px] text-[#080F35]/45 font-medium">参考运费</div>
                    <div className="text-sm sm:text-base font-extrabold text-[#080F35] mt-0.5">
                      {currentProduct.shippingFee}
                    </div>
                  </div>
                </div>

                {/* 规格选择胶囊 */}
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-[#080F35]/58 font-medium shrink-0">规格</span>
                  <div className="flex-1 flex flex-wrap items-center gap-1.5">
                    {currentProduct.skus.map((sku) => {
                      const isSkuSelected = (selectedSkuMap[currentProduct.id] || currentProduct.selectedSku) === sku;
                      return (
                        <button
                          key={sku}
                          type="button"
                          onClick={() => setSelectedSkuMap((prev) => ({ ...prev, [currentProduct.id]: sku }))}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                            isSkuSelected
                              ? 'bg-[#080F35] text-white border-[#080F35] shadow-xs'
                              : 'bg-[#E8EFFF] text-[#080F35]/72 border-[#C9C5FF] hover:bg-[#E8EFFF]'
                          }`}
                        >
                          {isSkuSelected && <Check size={12} className="text-[#080F35]" />}
                          <span>{sku}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 履约保障行 */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#080F35]/58 pt-1">
                  {currentProduct.services.map((srv) => (
                    <span key={srv} className="inline-flex items-center gap-1 font-medium">
                      <CheckCircle2 size={13} className="text-[#080F35]" />
                      <span>{srv}</span>
                    </span>
                  ))}
                </div>

                {/* 核心操作栏 (加入我的产品库 + 收藏 + 复制) */}
                <div className="flex items-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => handleAddToLibrary(currentProduct.id)}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#080F35] hover:bg-[#080F35] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-md transition-colors cursor-pointer"
                  >
                    {addedLibraryMap[currentProduct.id] ? (
                      <>
                        <Check size={16} className="text-[#080F35]" />
                        <span>已加入我的产品库</span>
                      </>
                    ) : (
                      <>
                        <Sparkles size={15} />
                        <span>+ 加入我的产品库</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleCapture(currentProduct)}
                    className={`py-2.5 px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      capturedIds.has(currentProduct.id)
                        ? 'bg-[#E8EFFF] border-[#080F35] text-[#080F35]'
                        : 'bg-white border-[#C9C5FF] text-[#080F35]/72 hover:bg-[#E8EFFF]'
                    }`}
                  >
                    <Heart
                      size={15}
                      className={capturedIds.has(currentProduct.id) ? 'fill-[#080F35] text-[#080F35]' : 'text-[#080F35]/58'}
                    />
                    <span>{capturedIds.has(currentProduct.id) ? '已收藏' : '收藏'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyProfile(currentProduct)}
                    className="py-2.5 px-3.5 rounded-xl border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-[#080F35]/72 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="复制产品选品档案数据"
                  >
                    {copiedLink ? <Check size={14} className="text-[#080F35]" /> : <Copy size={14} />}
                    <span>{copiedLink ? '已复制' : '复制档案'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* 下半部：Tab 分组切换与详细档案 (对齐图2下方) */}
            <div className="pt-4 border-t border-[#E8EFFF] space-y-4">
              {/* Tab 导航头 */}
              <div className="flex items-center justify-between border-b border-[#E8EFFF] pb-2">
                <div className="flex items-center gap-6">
                  {[
                    { key: 'overview', label: '商品概览' },
                    { key: 'compliance', label: '交易与履约' },
                    { key: 'merchant', label: '商家能力' },
                    { key: 'notes', label: '资料补充' },
                  ].map((tab) => {
                    const isActive = activeTabDetail === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setActiveTabDetail(tab.key as any)}
                        className={`text-sm font-bold pb-2 transition-all cursor-pointer relative ${
                          isActive
                            ? 'text-[#080F35] border-b-2 border-[#080F35]'
                            : 'text-[#080F35]/45 hover:text-[#080F35]/58'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="text-[11px] font-mono text-[#080F35]/45">
                  SUPPLY RESEARCH · 01 / 04
                </div>
              </div>

              {/* Tab 1: 商品概览 (图2原型的三联信息卡) */}
              {activeTabDetail === 'overview' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  <div className="p-4 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF]/50 space-y-2">
                    <div className="text-xs font-semibold text-[#080F35]/45">
                      • 01 / 商品定位
                    </div>
                    <div className="text-sm font-bold text-[#080F35]">
                      {currentProduct.positioning.title}
                    </div>
                    <p className="text-xs text-[#080F35]/58 leading-relaxed">
                      {currentProduct.positioning.desc}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF]/50 space-y-2">
                    <div className="text-xs font-semibold text-[#080F35]/45">
                      • 02 / 已识别信息
                    </div>
                    <div className="text-sm font-bold text-[#080F35]">
                      {currentProduct.identifiedInfo.title}
                    </div>
                    <p className="text-xs text-[#080F35]/58 leading-relaxed">
                      {currentProduct.identifiedInfo.desc}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF]/50 space-y-2">
                    <div className="text-xs font-semibold text-[#080F35]/45">
                      • 03 / 待补充资料
                    </div>
                    <div className="text-sm font-bold text-[#080F35]">
                      {currentProduct.supplementInfo.title}
                    </div>
                    <p className="text-xs text-[#080F35]/58 leading-relaxed">
                      {currentProduct.supplementInfo.desc}
                    </p>
                  </div>
                </div>
              )}

              {/* Tab 2: 交易与履约 */}
              {activeTabDetail === 'compliance' && (
                <div className="p-4 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF]/50 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div>
                    <span className="font-semibold text-[#080F35]/72 block mb-1">发货时效</span>
                    <span className="text-[#080F35]/58">{currentProduct.tradeCompliance.dispatchTime}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-[#080F35]/72 block mb-1">售后承诺</span>
                    <span className="text-[#080F35]/58">{currentProduct.tradeCompliance.returnPolicy}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-[#080F35]/72 block mb-1">起批量与代发</span>
                    <span className="text-[#080F35]/58">{currentProduct.tradeCompliance.minOrder}</span>
                  </div>
                </div>
              )}

              {/* Tab 3: 商家能力 */}
              {activeTabDetail === 'merchant' && (
                <div className="p-4 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF]/50 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div>
                    <span className="font-semibold text-[#080F35]/72 block mb-1">厂房与规模</span>
                    <span className="text-[#080F35]/58">{currentProduct.merchantAbility.factoryScale}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-[#080F35]/72 block mb-1">客服响应时效</span>
                    <span className="text-[#080F35]/58">{currentProduct.merchantAbility.responseRate}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-[#080F35]/72 block mb-1">回头客复购率</span>
                    <span className="text-[#080F35]/58">{currentProduct.merchantAbility.repeatRate}</span>
                  </div>
                </div>
              )}

              {/* Tab 4: 资料补充 / 私有选品研报 */}
              {activeTabDetail === 'notes' && (
                <div className="p-4 rounded-xl border border-[#C9C5FF] bg-[#C9C5FF]/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#080F35] flex items-center gap-1.5">
                      <FileText size={14} className="text-[#080F35]" />
                      <span>我的专属选品档案研报 & 拿样议价笔记</span>
                    </span>
                    {productNotes[currentProduct.id] && !isEditingNote && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setIsEditingNote(true)}
                          className="text-xs text-[#080F35] hover:text-[#080F35] font-medium cursor-pointer"
                        >
                          编辑研报
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCurrentNote(currentProduct.id)}
                          className="text-xs text-[#080F35] hover:text-[#080F35] font-medium cursor-pointer"
                        >
                          删除
                        </button>
                      </div>
                    )}
                  </div>

                  {isEditingNote || !productNotes[currentProduct.id] ? (
                    <div className="space-y-2">
                      <textarea
                        rows={3}
                        value={noteInputText}
                        onChange={(e) => setNoteInputText(e.target.value)}
                        placeholder="记录选品理由、竞对标价、拿样沟通要点、目标毛利率备忘…"
                        className="w-full text-xs p-3 rounded-xl border border-[#C9C5FF] bg-white focus:outline-none focus:ring-2 focus:ring-[#080F35]/20 text-[#080F35] placeholder-slate-400 resize-none"
                      />
                      <div className="flex items-center justify-end gap-2">
                        {isEditingNote && (
                          <button
                            type="button"
                            onClick={() => setIsEditingNote(false)}
                            className="px-3 py-1 rounded-lg text-xs text-[#080F35]/58 hover:bg-[#E8EFFF] cursor-pointer"
                          >
                            取消
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleSaveCurrentNote(currentProduct.id)}
                          className="px-3.5 py-1.5 rounded-lg bg-[#0131CD] hover:bg-[#0131CD] text-white font-semibold text-xs cursor-pointer shadow-xs"
                        >
                          保存到本地档案
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-white border border-[#C9C5FF]/80 text-xs text-[#080F35] leading-relaxed whitespace-pre-wrap font-normal">
                      {productNotes[currentProduct.id]}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 底部数据来源说明行 (对齐图2底部) */}
            <div className="pt-2 flex flex-wrap items-center justify-between text-[11px] text-[#080F35]/45 border-t border-[#E8EFFF]">
              <span>• 数据来源：用户提供的 1688 商品截图。商品图片、交易信息仅供原型演示。</span>
              <span className="font-mono">PRODUCT ATLAS — CARD STUDY / V1.0</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
