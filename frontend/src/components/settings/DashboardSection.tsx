import React, { useEffect, useState, useRef } from 'react';
import {
  Activity,
  Cpu,
  HardDrive,
  RefreshCw,
  Server,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
  Layers,
  Zap,
  Plus,
  Trash2,
  ExternalLink,
  LoaderCircle,
  Check
} from 'lucide-react';

/**
 * 仪表盘与关联服务监控数据结构
 */
interface ProcessResource {
  name: string;
  processCount: number;
  memoryMB: number;
  pids: number[];
}

interface ServiceItem {
  id: string;
  name: string;
  type: string;
  category: string;
  port: number;
  url: string;
  description: string;
  status: 'online' | 'offline';
  statusCode: number;
  latencyMs: number;
  error?: string | null;
  process?: ProcessResource | null;
  isCustom?: boolean;
}

interface DashboardData {
  timestamp: number;
  system: {
    cpu: {
      usagePercent: number;
      cores: number;
      model: string;
      speed: number;
    };
    memory: {
      totalGB: number;
      usedGB: number;
      freeGB: number;
      usagePercent: number;
      totalBytes: number;
      usedBytes: number;
      freeBytes: number;
    };
    uptime: string;
    platform: string;
    hostname: string;
  };
  summary: {
    totalServices: number;
    onlineServices: number;
    offlineServices: number;
    serviceHealthRate: number;
  };
  processResources: Record<string, ProcessResource>;
  services: ServiceItem[];
}

interface CustomServiceDraft {
  name: string;
  url: string;
  port: string;
  category: string;
  description: string;
}

const EMPTY_CUSTOM_SERVICE: CustomServiceDraft = {
  name: '',
  url: '',
  port: '8000',
  category: '模型服务',
  description: ''
};

export function DashboardSection() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState(3000); // 3秒刷新一次
  const [showAddModal, setShowAddModal] = useState(false);
  const [customDraft, setCustomDraft] = useState<CustomServiceDraft>(EMPTY_CUSTOM_SERVICE);
  const [savingService, setSavingService] = useState(false);
  const [actionNotice, setActionNotice] = useState('');

  // 轮询定时器
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  /**
   * 获取看板数据
   */
  async function fetchDashboard(silent = false) {
    if (!silent) setRefreshing(true);
    try {
      const res = await fetch('/opencode-api/system-dashboard');
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || '获取服务看板数据失败');
      }
      const json: DashboardData = await res.json();
      setData(json);
      setError('');
    } catch (err) {
      if (!silent) {
        setError((err as Error).message);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  // 初始加载及自动轮询
  useEffect(() => {
    void fetchDashboard(false);
  }, []);

  useEffect(() => {
    if (!autoRefresh) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(() => {
      void fetchDashboard(true);
    }, refreshInterval);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [autoRefresh, refreshInterval]);

  /**
   * 保存自定义服务
   */
  async function handleAddCustomService(e: React.FormEvent) {
    e.preventDefault();
    if (!customDraft.name.trim() || !customDraft.url.trim()) return;

    setSavingService(true);
    try {
      // 1. 获取当前自定义服务
      const curRes = await fetch('/opencode-api/system-dashboard/services');
      const currentServices: any[] = curRes.ok ? await curRes.json() : [];

      // 2. 追加新服务
      const newService = {
        id: `custom-${Date.now()}`,
        name: customDraft.name.trim(),
        url: customDraft.url.trim(),
        port: Number(customDraft.port) || 0,
        category: customDraft.category || '模型服务',
        description: customDraft.description.trim() || '用户自定义监控服务'
      };

      const updated = [...currentServices, newService];
      const saveRes = await fetch('/opencode-api/system-dashboard/services', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ services: updated })
      });

      if (!saveRes.ok) throw new Error('保存自定义服务失败');

      setShowAddModal(false);
      setCustomDraft(EMPTY_CUSTOM_SERVICE);
      setActionNotice(`已成功添加服务「${newService.name}」并纳入监控`);
      setTimeout(() => setActionNotice(''), 3000);
      await fetchDashboard(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingService(false);
    }
  }

  /**
   * 删除自定义服务
   */
  async function handleDeleteCustomService(serviceId: string, serviceName: string) {
    if (!window.confirm(`确定移除自定义监控服务「${serviceName}」吗？`)) return;

    try {
      const curRes = await fetch('/opencode-api/system-dashboard/services');
      const currentServices: any[] = curRes.ok ? await curRes.json() : [];
      const updated = currentServices.filter((s) => s.id !== serviceId);

      await fetch('/opencode-api/system-dashboard/services', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ services: updated })
      });

      setActionNotice(`已移除服务「${serviceName}」`);
      setTimeout(() => setActionNotice(''), 3000);
      await fetchDashboard(false);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="dashboard-container">
      {/* 顶部状态与控制栏 */}
      <div className="dashboard-header-bar">
        <div>
          <p className="settings-intro">
            实时查看本机整体硬件资源负荷，以及 OpenCode 核心代理、本地部署的混元模型服务与各类关联组件的在线健康状态。
          </p>
        </div>
        <div className="dashboard-controls">
          <label className="dashboard-auto-refresh">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
            />
            <span>自动刷新 (3s)</span>
          </label>
          <button
            type="button"
            className="settings-secondary dashboard-refresh-btn"
            onClick={() => void fetchDashboard(false)}
            disabled={refreshing}
          >
            <RefreshCw size={14} className={refreshing ? 'settings-spin' : ''} />
            <span>{refreshing ? '正在刷新' : '立即刷新'}</span>
          </button>
          <button
            type="button"
            className="settings-primary dashboard-add-btn"
            onClick={() => setShowAddModal(true)}
          >
            <Plus size={14} />
            <span>添加监控服务</span>
          </button>
        </div>
      </div>

      {actionNotice && (
        <div role="status" className="settings-message success">
          <Check size={16} />
          {actionNotice}
        </div>
      )}

      {error && (
        <div role="alert" className="settings-message error">
          <AlertCircle size={16} />
          {error}
          <button onClick={() => void fetchDashboard(false)}>重试</button>
        </div>
      )}

      {loading && !data ? (
        <div className="settings-loading" role="status">
          <LoaderCircle size={20} className="settings-spin" />
          正在探测关联服务并采集硬件性能指标…
        </div>
      ) : data ? (
        <>
          {/* 1. 硬件资源核心指标大卡片 */}
          <div className="dashboard-metrics-grid">
            {/* CPU 占用卡片 */}
            <div className="dashboard-metric-card">
              <div className="metric-header">
                <div className="metric-title-group">
                  <Cpu size={18} className="metric-icon cpu" />
                  <h3>整体 CPU 负荷</h3>
                </div>
                <span className="metric-badge">
                  {data.system.cpu.cores} 核处理器
                </span>
              </div>
              <div className="metric-value-row">
                <span
                  className={`metric-large-num ${
                    data.system.cpu.usagePercent > 80
                      ? 'danger'
                      : data.system.cpu.usagePercent > 50
                      ? 'warning'
                      : 'normal'
                  }`}
                >
                  {data.system.cpu.usagePercent}%
                </span>
                <span className="metric-subtext">实时算力占用</span>
              </div>
              <div className="metric-progress-track">
                <div
                  className={`metric-progress-bar ${
                    data.system.cpu.usagePercent > 80
                      ? 'danger'
                      : data.system.cpu.usagePercent > 50
                      ? 'warning'
                      : 'normal'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(3, data.system.cpu.usagePercent))}%` }}
                />
              </div>
              <p className="metric-footer-text" title={data.system.cpu.model}>
                {data.system.cpu.model}
              </p>
            </div>

            {/* 物理内存占用卡片 */}
            <div className="dashboard-metric-card">
              <div className="metric-header">
                <div className="metric-title-group">
                  <HardDrive size={18} className="metric-icon memory" />
                  <h3>系统物理内存</h3>
                </div>
                <span className="metric-badge">
                  总计 {data.system.memory.totalGB} GB
                </span>
              </div>
              <div className="metric-value-row">
                <span
                  className={`metric-large-num ${
                    data.system.memory.usagePercent > 85
                      ? 'danger'
                      : data.system.memory.usagePercent > 70
                      ? 'warning'
                      : 'normal'
                  }`}
                >
                  {data.system.memory.usagePercent}%
                </span>
                <span className="metric-subtext">
                  已用 {data.system.memory.usedGB} GB / 空闲 {data.system.memory.freeGB} GB
                </span>
              </div>
              <div className="metric-progress-track">
                <div
                  className={`metric-progress-bar ${
                    data.system.memory.usagePercent > 85
                      ? 'danger'
                      : data.system.memory.usagePercent > 70
                      ? 'warning'
                      : 'normal'
                  }`}
                  style={{ width: `${data.system.memory.usagePercent}%` }}
                />
              </div>
              <p className="metric-footer-text">
                包含系统缓存、AI 推理引擎及工作区所有应用
              </p>
            </div>

            {/* 系统环境与服务概览 */}
            <div className="dashboard-metric-card">
              <div className="metric-header">
                <div className="metric-title-group">
                  <Activity size={18} className="metric-icon health" />
                  <h3>服务运行状态</h3>
                </div>
                <span className="metric-badge green">
                  {data.summary.onlineServices} / {data.summary.totalServices} 在线
                </span>
              </div>
              <div className="metric-value-row">
                <span className="metric-large-num success">
                  {data.summary.serviceHealthRate}%
                </span>
                <span className="metric-subtext">关联组件健康率</span>
              </div>
              <div className="metric-status-pills">
                <span className="status-pill online">
                  <CheckCircle2 size={12} /> {data.summary.onlineServices} 在线活跃
                </span>
                {data.summary.offlineServices > 0 && (
                  <span className="status-pill offline">
                    <XCircle size={12} /> {data.summary.offlineServices} 离线休眠
                  </span>
                )}
              </div>
              <p className="metric-footer-text">
                <Clock size={12} className="inline-icon" /> 连续运行：{data.system.uptime}
              </p>
            </div>
          </div>

          {/* 2. 关键进程资源占用速览 */}
          {Object.keys(data.processResources).length > 0 && (
            <div className="dashboard-process-strip">
              <div className="process-strip-label">
                <Zap size={14} />
                <span>关联核心进程内存占用：</span>
              </div>
              <div className="process-badges">
                {Object.entries(data.processResources).map(([key, item]) => (
                  <div key={key} className="process-badge-item">
                    <span className="proc-name">{item.name}</span>
                    <span className="proc-mem">{item.memoryMB} MB</span>
                    <span className="proc-count">({item.processCount} 个实例)</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. 关联服务列表网格 */}
          <div className="dashboard-services-section">
            <div className="services-section-title">
              <div className="title-with-desc">
                <h2>当前关联服务列表</h2>
                <p>实时监测 OpenCode 服务、本地部署混元模型端点及各子系统网络延迟与响应</p>
              </div>
            </div>

            <div className="dashboard-services-grid">
              {data.services.map((service) => {
                const isHunyuan = service.id === 'hunyuan-local' || service.name.includes('混元');
                const isOpencode = service.id === 'opencode-core' || service.name.includes('OpenCode');

                return (
                  <div
                    key={service.id}
                    className={`service-card ${service.status} ${
                      isHunyuan ? 'highlight-hunyuan' : ''
                    } ${isOpencode ? 'highlight-opencode' : ''}`}
                  >
                    <div className="service-card-top">
                      <div className="service-info-left">
                        <div className="service-name-row">
                          <span className={`status-indicator ${service.status}`} />
                          <h4 className="service-name">{service.name}</h4>
                          {isHunyuan && <span className="service-tag hunyuan-tag">混元模型</span>}
                          {isOpencode && <span className="service-tag opencode-tag">AI 核心</span>}
                          {service.isCustom && <span className="service-tag custom-tag">自定义</span>}
                        </div>
                        <p className="service-description">{service.description}</p>
                      </div>
                      <div className="service-status-badge-wrap">
                        <span className={`service-status-badge ${service.status}`}>
                          {service.status === 'online' ? (
                            <>
                              <CheckCircle2 size={13} />
                              <span>在线 ({service.latencyMs}ms)</span>
                            </>
                          ) : (
                            <>
                              <XCircle size={13} />
                              <span>离线未响应</span>
                            </>
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="service-details-row">
                      <div className="service-detail-item">
                        <span className="detail-label">端口</span>
                        <span className="detail-value font-mono">
                          {service.port ? `:${service.port}` : '动态/无'}
                        </span>
                      </div>
                      <div className="service-detail-item url-item" title={service.url}>
                        <span className="detail-label">探测端点</span>
                        <span className="detail-value url-text">{service.url}</span>
                      </div>
                      {service.process && (
                        <div className="service-detail-item">
                          <span className="detail-label">进程内存</span>
                          <span className="detail-value memory-highlight">
                            {service.process.memoryMB} MB
                          </span>
                        </div>
                      )}
                    </div>

                    {service.error && (
                      <div className="service-error-tip">
                        <AlertCircle size={12} />
                        <span>{service.error}</span>
                        {isHunyuan && (
                          <span className="hunyuan-hint">
                            （如混元模型部署在其他端口，可在上方点击「添加监控服务」配置具体端点）
                          </span>
                        )}
                      </div>
                    )}

                    <div className="service-card-bottom-actions">
                      <button
                        type="button"
                        className="service-action-btn"
                        onClick={() => void fetchDashboard(false)}
                      >
                        <RefreshCw size={12} />
                        <span>重新检测</span>
                      </button>
                      <a
                        href={service.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="service-action-btn"
                      >
                        <ExternalLink size={12} />
                        <span>访问端点</span>
                      </a>
                      {service.isCustom && (
                        <button
                          type="button"
                          className="service-action-btn danger"
                          onClick={() => void handleDeleteCustomService(service.id, service.name)}
                        >
                          <Trash2 size={12} />
                          <span>移除</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      ) : null}

      {/* 4. 添加自定义服务弹窗 */}
      {showAddModal && (
        <div className="settings-modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div
            className="settings-modal-content"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="settings-modal-header">
              <h3>添加自定义监控服务</h3>
              <p>监控本地自建的混元模型端点、Ollama、vLLM 或微服务组件</p>
            </div>
            <form onSubmit={handleAddCustomService}>
              <div className="settings-field">
                <label>服务名称</label>
                <input
                  type="text"
                  required
                  placeholder="例如：本地混元 8000 端口服务、Ollama 本地大模型"
                  value={customDraft.name}
                  onChange={(e) => setCustomDraft({ ...customDraft, name: e.target.value })}
                />
              </div>
              <div className="settings-field">
                <label>探测访问地址 (URL)</label>
                <input
                  type="url"
                  required
                  placeholder="http://127.0.0.1:8000/v1/models 或 http://127.0.0.1:11434"
                  value={customDraft.url}
                  onChange={(e) => {
                    const u = e.target.value;
                    let port = customDraft.port;
                    try {
                      const parsed = new URL(u);
                      if (parsed.port) port = parsed.port;
                    } catch {}
                    setCustomDraft({ ...customDraft, url: u, port });
                  }}
                />
                <p>系统将定时向此 HTTP(S) 地址发送探测请求并测量响应延迟。</p>
              </div>
              <div className="settings-modal-row">
                <div className="settings-field flex-1">
                  <label>服务端口</label>
                  <input
                    type="number"
                    placeholder="8000"
                    value={customDraft.port}
                    onChange={(e) => setCustomDraft({ ...customDraft, port: e.target.value })}
                  />
                </div>
                <div className="settings-field flex-1">
                  <label>服务类别</label>
                  <select
                    value={customDraft.category}
                    onChange={(e) => setCustomDraft({ ...customDraft, category: e.target.value })}
                  >
                    <option value="混元模型">混元模型</option>
                    <option value="开源模型">开源模型</option>
                    <option value="后端服务">后端服务</option>
                    <option value="微服务/数据库">微服务/数据库</option>
                  </select>
                </div>
              </div>
              <div className="settings-field">
                <label>功能简述（可选）</label>
                <input
                  type="text"
                  placeholder="例如：本地部署的 Hunyuan-Dense 推理节点"
                  value={customDraft.description}
                  onChange={(e) =>
                    setCustomDraft({ ...customDraft, description: e.target.value })
                  }
                />
              </div>

              <div className="settings-modal-actions">
                <button
                  type="button"
                  className="settings-secondary"
                  onClick={() => setShowAddModal(false)}
                  disabled={savingService}
                >
                  取消
                </button>
                <button type="submit" className="settings-primary" disabled={savingService}>
                  {savingService && <LoaderCircle size={14} className="settings-spin" />}
                  {savingService ? '正在保存…' : '确认添加'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
