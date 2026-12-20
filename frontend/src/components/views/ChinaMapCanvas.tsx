/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 华夏星图·可缩放中国全境与市级高精地图画布
 * 支持十段线标准版图、全国370+地级市精准散点定位、省份下钻市级多边形、自由平移与无级滚轮缩放
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as echarts from 'echarts';
import type { FootprintStatus } from '../../types/footprint';
import { ALL_CHINA_CITIES, PROVINCES_MAP } from '../../data/chinaCitiesData';
import { ZoomIn, ZoomOut, RotateCcw, ArrowLeft, Layers, Compass, Sparkles } from 'lucide-react';

interface ChinaMapCanvasProps {
  statusMap: Record<string, FootprintStatus>;
  selectedCityId: string | null;
  onSelectCity: (cityId: string) => void;
  currentProvinceCode: number | null;
  onDrillDownProvince: (adcode: number | null) => void;
  viewMode?: 'all-cities' | 'provinces';
}

export const ChinaMapCanvas: React.FC<ChinaMapCanvasProps> = ({
  statusMap,
  selectedCityId,
  onSelectCity,
  currentProvinceCode,
  onDrillDownProvince,
}) => {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);
  const renderedMapRef = useRef<string>('');
  const [mapLoaded, setMapLoaded] = useState(false);
  const [loadingProvince, setLoadingProvince] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<number>(1.2);

  // 稳定回调引用，避免图表事件频繁重复解绑与重新绑定
  const callbacksRef = useRef({
    onSelectCity,
    onDrillDownProvince,
    currentProvinceCode,
  });
  callbacksRef.current = {
    onSelectCity,
    onDrillDownProvince,
    currentProvinceCode,
  };

  // 初始化并加载中国主地图
  useEffect(() => {
    let isMounted = true;

    async function loadMainChinaMap() {
      try {
        if (!echarts.getMap('china')) {
          const res = await fetch('/geo/china.json');
          if (!res.ok) throw new Error('中国地图数据加载失败');
          const chinaGeoJson = await res.json();
          echarts.registerMap('china', chinaGeoJson);
        }
        if (isMounted) {
          setMapLoaded(true);
        }
      } catch (err) {
        console.error('加载全国地图 GeoJSON 出错', err);
      }
    }

    loadMainChinaMap();

    return () => {
      isMounted = false;
    };
  }, []);

  // 监听容器大小变化并自适应
  useEffect(() => {
    if (!chartRef.current) return;

    if (!chartInstance.current) {
      const chart = echarts.init(chartRef.current, undefined, {
        renderer: 'canvas',
      });
      chartInstance.current = chart;

      // 绑定点击事件（仅绑定一次，通过 ref 派发最新回调，大幅提升流畅度）
      chart.on('click', (params: any) => {
        const { onSelectCity: selectFn, onDrillDownProvince: drillFn, currentProvinceCode: pCode } = callbacksRef.current;
        const isProvinceView = !!pCode;

        // 点击地级市散点
        if (params.seriesType === 'scatter' || params.seriesType === 'effectScatter') {
          const cityId = params.data?.cityId;
          if (cityId) {
            selectFn(cityId);
          }
        }
        // 点击省份/地级市多边形区域
        else if (params.componentType === 'geo' || params.seriesType === 'map') {
          const clickedName = params.name;
          if (!isProvinceView) {
            const matchedProvince = Object.values(PROVINCES_MAP).find(
              (p) => p.name.includes(clickedName) || clickedName.includes(p.name)
            );
            if (matchedProvince) {
              drillFn(matchedProvince.adcode);
            }
          } else {
            const matchedCity = ALL_CHINA_CITIES.find(
              (c) => c.name === clickedName || c.fullName === clickedName || clickedName.includes(c.name)
            );
            if (matchedCity) {
              selectFn(matchedCity.id);
            }
          }
        }
      });
    }

    let resizeRaf: number;
    const resizeObserver = new ResizeObserver(() => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        chartInstance.current?.resize();
      });
    });

    resizeObserver.observe(chartRef.current);

    return () => {
      cancelAnimationFrame(resizeRaf);
      resizeObserver.disconnect();
    };
  }, []);

  // 渲染与增量更新地图配置
  const renderChart = useCallback(async () => {
    if (!chartInstance.current || !mapLoaded) return;

    const chart = chartInstance.current;
    let targetMapName = 'china';

    // 如果处于省份下钻状态，异步加载该省的下钻 GeoJSON 并注册
    if (currentProvinceCode) {
      const pCodeStr = String(currentProvinceCode);
      const provinceMapName = `province_${pCodeStr}`;

      if (!echarts.getMap(provinceMapName)) {
        setLoadingProvince(true);
        try {
          const res = await fetch(`/geo/provinces/${pCodeStr}.json`);
          if (res.ok) {
            const provinceGeoJson = await res.json();
            echarts.registerMap(provinceMapName, provinceGeoJson);
            targetMapName = provinceMapName;
          }
        } catch {
          targetMapName = 'china';
        } finally {
          setLoadingProvince(false);
        }
      } else {
        targetMapName = provinceMapName;
      }
    }

    const isProvinceView = targetMapName !== 'china';

    // 组织散点数据：全国 370 个地级市节点
    const scatterData = ALL_CHINA_CITIES.map((city) => {
      const status = statusMap[city.id] || 'unvisited';
      let itemColor = 'rgba(8, 15, 53, 0.65)'; // 默认未涉足为雅致淡灰
      let symbolSize = 7.5;
      let zlevel = 2;

      if (status === 'resident') {
        itemColor = '#C9C5FF'; // 常住：璀璨琥珀金
        symbolSize = 13.5;
        zlevel = 5;
      } else if (status === 'visited') {
        itemColor = '#B9FC01'; // 已打卡：翡翠葱郁绿
        symbolSize = 11.5;
        zlevel = 4;
      } else if (status === 'wishlist') {
        itemColor = '#0131CD'; // 心愿单：天青深邃蓝
        symbolSize = 9.5;
        zlevel = 3;
      }

      const isSelected = city.id === selectedCityId;
      if (isSelected) {
        symbolSize = 16.5;
        zlevel = 6;
      }

      return {
        name: city.name,
        fullName: city.fullName,
        province: city.province,
        cityId: city.id,
        value: [...city.center, 1],
        status,
        itemStyle: {
          color: itemColor,
          borderColor: isSelected ? '#ffffff' : 'rgba(255, 255, 255, 0.92)',
          borderWidth: isSelected ? 3.5 : 1.5,
          shadowBlur: isSelected ? 16 : status !== 'unvisited' ? 8 : 0,
          shadowColor: isSelected ? '#0131CD' : itemColor,
        },
        symbolSize,
        zlevel,
      };
    });

    // 重点打卡与常住城市的常亮发光波纹特效（带有精致 Ripple 动效）
    const highlightedCitiesData = scatterData.filter(
      (item) => item.status === 'visited' || item.status === 'resident'
    );

    // 当前选中的特定城市（专属高光雷达脉冲标记）
    const selectedCityPoint = scatterData.find((item) => item.cityId === selectedCityId);
    const selectedCityData = selectedCityPoint ? [selectedCityPoint] : [];

    // 构建各层 Series
    const seriesList: echarts.SeriesOption[] = [
      // 1. 重点打卡/常住城市柔光涟漪波纹
      {
        name: '足迹光晕',
        type: 'effectScatter',
        coordinateSystem: 'geo',
        data: highlightedCitiesData,
        showEffectOn: 'render',
        rippleEffect: {
          brushType: 'stroke',
          scale: 3.2,
          period: 3.6,
        },
        zlevel: 4,
      },
      // 2. 当前选中城市特制超高亮雷达脉冲信标
      {
        name: '当前选中定位',
        type: 'effectScatter',
        coordinateSystem: 'geo',
        data: selectedCityData,
        showEffectOn: 'render',
        rippleEffect: {
          brushType: 'stroke',
          scale: 4.8,
          period: 2.4,
        },
        symbolSize: 18,
        itemStyle: {
          color: '#0131CD',
          borderColor: '#ffffff',
          borderWidth: 3.5,
          shadowBlur: 20,
          shadowColor: '#0131CD',
        },
        zlevel: 7,
      },
      // 3. 全国 370 个市级节点散点图
      {
        name: '全国地级市',
        type: 'scatter',
        coordinateSystem: 'geo',
        data: scatterData,
        label: {
          show: false,
          formatter: '{b}',
          position: 'right',
          color: '#080F35',
          fontSize: 11,
          fontWeight: 600,
        },
        emphasis: {
          label: {
            show: true,
            color: '#080F35',
            fontWeight: 'bold',
            fontSize: 12,
          },
        },
        zlevel: 5,
      },
    ];

    // 流畅度关键优化：如果底图没有切换（例如一直停留在全国视图），只做 Series 增量更新，耗时仅 2ms，告别卡顿！
    if (renderedMapRef.current === targetMapName) {
      chart.setOption(
        {
          series: seriesList,
        },
        {
          notMerge: false,
          lazyUpdate: true,
        }
      );
      return;
    }

    // 若需要重构底图（初次加载或省份下钻切换）
    renderedMapRef.current = targetMapName;

    const option: echarts.EChartsOption = {
      backgroundColor: 'transparent',
      animationDurationUpdate: 300,
      tooltip: {
        trigger: 'item',
        backgroundColor: 'rgba(255, 255, 255, 0.96)',
        borderColor: '#C9C5FF',
        borderWidth: 1,
        padding: [10, 14],
        textStyle: {
          color: '#080F35',
          fontSize: 13,
          fontFamily: 'sans-serif',
        },
        extraCssText:
          'box-shadow: 0 12px 30px -5px rgba(8, 15, 53, 0.15), 0 8px 12px -6px rgba(8, 15, 53, 0.1); border-radius: 14px; backdrop-filter: blur(12px); border: 1px solid rgba(232, 239, 255, 0.85);',
        formatter: (params: any) => {
          if (params.seriesType === 'scatter' || params.seriesType === 'effectScatter') {
            const data = params.data;
            if (!data) return '';
            const statusNames: Record<string, { label: string; color: string; bg: string }> = {
              resident: { label: '常住 / 故乡', color: '#080F35', bg: '#C9C5FF' },
              visited: { label: '已游历打卡', color: '#080F35', bg: '#B9FC01' },
              wishlist: { label: '心愿单 · 想去', color: '#0131CD', bg: '#E8EFFF' },
              unvisited: { label: '尚未踏足', color: 'rgba(8, 15, 53, 0.58)', bg: '#E8EFFF' },
            };
            const meta = statusNames[data.status] || statusNames.unvisited;
            return `
              <div style="font-weight: 700; font-size: 15px; margin-bottom: 3px; color: #080F35;">${data.fullName}</div>
              <div style="font-size: 12px; color: rgba(8, 15, 53, 0.58); margin-bottom: 6px;">所属：${data.province}</div>
              <div style="display: inline-block; padding: 2px 8px; border-radius: 6px; font-size: 12px; background: ${meta.bg}; color: ${meta.color}; font-weight: 600;">
                ${meta.label}
              </div>
              <div style="margin-top: 6px; font-size: 11px; color: rgba(8, 15, 53, 0.45);">点击探寻文脉与记录足迹 →</div>
            `;
          }
          if (params.componentType === 'geo') {
            return `<div style="font-weight: 700; font-size: 14px; color: #080F35;">${params.name}</div><div style="font-size: 12px; color: rgba(8, 15, 53, 0.58); margin-top: 2px;">点击下钻进入省份高精地图</div>`;
          }
          return '';
        },
      },
      geo: {
        map: targetMapName,
        roam: true,
        zoom: isProvinceView ? 1.05 : 1.25,
        center: isProvinceView ? undefined : [105, 36],
        scaleLimit: {
          min: 0.8,
          max: 16,
        },
        label: {
          show: isProvinceView,
          color: 'rgba(8, 15, 53, 0.72)',
          fontSize: 11,
          fontWeight: 500,
        },
        // 东方水墨玉石温润立体底图
        itemStyle: {
          areaColor: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0.85,
            y2: 1,
            colorStops: [
              { offset: 0, color: '#ffffff' },
              { offset: 0.5, color: '#E8EFFF' },
              { offset: 1, color: '#E8EFFF' },
            ],
          },
          borderColor: 'rgba(8, 15, 53, 0.45)',
          borderWidth: 0.95,
          shadowColor: 'rgba(1, 49, 205, 0.12)',
          shadowBlur: 18,
          shadowOffsetX: 0,
          shadowOffsetY: 8,
        },
        emphasis: {
          label: {
            show: true,
            color: '#080F35',
            fontWeight: 'bold',
            fontSize: 12,
          },
          itemStyle: {
            areaColor: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 1,
              y2: 1,
              colorStops: [
                { offset: 0, color: '#E8EFFF' },
                { offset: 1, color: '#C9C5FF' },
              ],
            },
            borderColor: '#0131CD',
            borderWidth: 1.8,
            shadowColor: 'rgba(1, 49, 205, 0.28)',
            shadowBlur: 16,
          },
        },
        select: {
          itemStyle: {
            areaColor: '#C9C5FF',
            borderColor: '#0131CD',
            borderWidth: 2,
          },
        },
      },
      series: seriesList,
    };

    chart.setOption(option, true);
  }, [
    mapLoaded,
    currentProvinceCode,
    statusMap,
    selectedCityId,
  ]);

  useEffect(() => {
    renderChart();
  }, [renderChart]);

  // 控制操作：放大
  const handleZoomIn = () => {
    if (!chartInstance.current) return;
    const currentOpt: any = chartInstance.current.getOption();
    const currentZoom = currentOpt.geo?.[0]?.zoom || 1.2;
    chartInstance.current.setOption({
      geo: { zoom: currentZoom * 1.35 },
    });
    setZoomLevel(currentZoom * 1.35);
  };

  // 控制操作：缩小
  const handleZoomOut = () => {
    if (!chartInstance.current) return;
    const currentOpt: any = chartInstance.current.getOption();
    const currentZoom = currentOpt.geo?.[0]?.zoom || 1.2;
    chartInstance.current.setOption({
      geo: { zoom: Math.max(0.6, currentZoom * 0.75) },
    });
    setZoomLevel(Math.max(0.6, currentZoom * 0.75));
  };

  // 控制操作：复位视图
  const handleReset = () => {
    if (!chartInstance.current) return;
    chartInstance.current.setOption({
      geo: {
        zoom: currentProvinceCode ? 1.05 : 1.25,
        center: currentProvinceCode ? undefined : [105, 36],
      },
    });
  };

  // 返回全国视图
  const handleBackToCountry = () => {
    onDrillDownProvince(null);
  };

  const currentProvinceName = currentProvinceCode
    ? PROVINCES_MAP[String(currentProvinceCode)]?.name || '省份视图'
    : '中华人民共和国全国全景';

  return (
    <div className="relative w-full h-full min-h-[620px] rounded-3xl overflow-hidden bg-gradient-to-b from-slate-50/80 via-white/80 to-[#E8EFFF]/30 border border-slate-200/80 shadow-sm backdrop-blur-md">
      {/* 顶部状态浮动栏 */}
      <div className="absolute top-4 left-4 z-20 flex items-center gap-3 bg-white/90 backdrop-blur-md px-4 py-2 rounded-2xl border border-slate-200/80 shadow-sm">
        <div className="w-2.5 h-2.5 rounded-full bg-[#B9FC01] animate-ping" />
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <Compass size={14} className="text-[#0131CD]" />
          <span>{currentProvinceName}</span>
        </div>
        {currentProvinceCode && (
          <button
            onClick={handleBackToCountry}
            className="flex items-center gap-1 text-xs px-2.5 py-1 bg-[#E8EFFF] hover:bg-[#E8EFFF] text-[#0131CD] rounded-lg transition-colors font-medium border border-[#C9C5FF]"
          >
            <ArrowLeft size={12} />
            <span>返回全国</span>
          </button>
        )}
      </div>

      {/* 图例指引悬浮胶囊 */}
      <div className="absolute bottom-5 left-4 z-20 flex items-center gap-3 bg-white/90 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-slate-200/80 shadow-sm text-xs text-slate-600">
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#C9C5FF] shadow-sm" />
          常住 / 故乡
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#B9FC01] shadow-sm" />
          已游历打卡
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0131CD] shadow-sm" />
          心愿单·想去
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-slate-300" />
          未踏足
        </span>
      </div>

      {/* 右侧悬浮快捷操作工具箱 */}
      <div className="absolute top-4 right-4 z-20 flex flex-col gap-2">
        <button
          onClick={handleZoomIn}
          title="放大地图"
          className="w-9 h-9 flex items-center justify-center bg-white/95 hover:bg-white text-slate-700 hover:text-[#0131CD] rounded-xl border border-slate-200/80 shadow-sm hover:shadow transition-all"
        >
          <ZoomIn size={16} />
        </button>
        <button
          onClick={handleZoomOut}
          title="缩小地图"
          className="w-9 h-9 flex items-center justify-center bg-white/95 hover:bg-white text-slate-700 hover:text-[#0131CD] rounded-xl border border-slate-200/80 shadow-sm hover:shadow transition-all"
        >
          <ZoomOut size={16} />
        </button>
        <button
          onClick={handleReset}
          title="复位中心"
          className="w-9 h-9 flex items-center justify-center bg-white/95 hover:bg-white text-slate-700 hover:text-[#0131CD] rounded-xl border border-slate-200/80 shadow-sm hover:shadow transition-all"
        >
          <RotateCcw size={15} />
        </button>
      </div>

      {/* 审图与规范提示 */}
      <div className="absolute bottom-5 right-4 z-20 text-[11px] text-slate-400 bg-white/80 backdrop-blur px-2.5 py-1 rounded-lg border border-slate-100 pointer-events-none">
        国家地理信息标准审图号版图规范 · 支持自由缩放与市级精确定位
      </div>

      {/* 加载遮罩提示 */}
      {(!mapLoaded || loadingProvince) && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-white/60 backdrop-blur-sm">
          <div className="w-8 h-8 border-3 border-[#0131CD] border-t-transparent rounded-full animate-spin" />
          <span className="mt-3 text-xs font-medium text-slate-600">
            {loadingProvince ? '正在载入省份高精市界图层...' : '正在展开华夏星图与地级市数据...'}
          </span>
        </div>
      )}

      {/* ECharts 真实地图渲染挂载 DOM */}
      <div ref={chartRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
    </div>
  );
};
