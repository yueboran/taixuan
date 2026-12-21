/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 现代企业级前端应用核心中枢
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AppSidebar, NAV_ITEMS } from './components/layout/AppSidebar';
import { AppHeader } from './components/layout/AppHeader';
import { GlobalCommandModal } from './components/layout/GlobalCommandModal';
import { Toast } from './components/ui/Toast';
import { ErrorBoundary } from './components/common/ErrorBoundary';

import { MarketplaceView } from './components/MarketplaceView';
import { AgentChatView } from './components/views/AgentChatView';
import { EventFlowView } from './components/views/EventFlowView';
import { PromptSkillsView } from './components/views/PromptSkillsView';
import { PersonalKnowledgeBaseView, type KnowledgeTabKey } from './components/views/PersonalKnowledgeBaseView';
import { PersonalityTestView } from './components/views/PersonalityTestView';
import { FootprintMapView } from './components/views/FootprintMapView';
import { PageStudioView, type PageStudioTab } from './components/apps/pageStudio/PageStudioView';
import { SocialMediaView } from './components/apps/socialMedia/SocialMediaView';
import { RecruitmentAgentView } from './components/apps/recruitmentAgent/RecruitmentAgentView';
import { ModelStudioView } from './components/apps/modelStudio/ModelStudioView';
import { VideoStudioView } from './components/apps/videoStudio/VideoStudioView';
import { ImageStudioView } from './components/apps/imageStudio/ImageStudioView';
import { VoiceStudioView } from './components/apps/voiceStudio/VoiceStudioView';
import { MaterialLibraryView } from './components/apps/materialLibrary/MaterialLibraryView';
import { BusinessMvpView } from './components/apps/businessMvp/BusinessMvpView';
import { FreeCanvasView } from './components/views/FreeCanvasView';
import { FanSpeedDial } from './components/layout/FanSpeedDial';
import ProfileView from './components/ProfileView';
import AuthPage from './components/AuthPage';
import { DevChangelogView } from './components/views/DevChangelogView';
import { SettingsView } from './components/settings/SettingsView';

import { useAuth } from './hooks/useAuth';
import './marketplace.css';

export default function App() {
  const getInitialTab = () => {
    const rawHash = window.location.hash.replace('#', '');
    const hash = rawHash.split('?')[0];
    const validTabs = [
      'marketplace',
      'agent-chat',
      'free-canvas',
      'personal-knowledge',
      'todos',
      'prompt-skills',
      'journal',
      'knowledge-collector',
      'business-mvp',
      'footprint-map',
      'page-studio',
      'social-media',
      'media-publisher',
      'model-studio',
      'video-studio',
      'image-studio',
      'voice-studio',
      'material-library',
      'recruitment-agent',
      'biography',
      'business-analysis',
      'personality-test',
      'ai-navigation',
      'dev-changelog',
      'profile',
      'auth',
      'settings', 'settings-dashboard', 'settings-models', 'settings-search', 'settings-personalization', 'settings-profile', 'settings-account', 'settings-help',
    ];
    if (hash === 'practice') return 'journal';
    if (hash.startsWith('kb-')) return 'personal-knowledge';
    return validTabs.includes(hash) ? hash : 'marketplace';
  };

  const [activeTab, setActiveTab] = useState<string>(getInitialTab);
  const [isPureFrame, setIsPureFrame] = useState<boolean>(() => {
    return typeof window !== 'undefined' && window.location.hash.includes('view=frame');
  });
  const routeGuard=useRef<(()=>boolean)|null>(null);
  const acceptedHash=useRef(window.location.hash);
  const approvedHash=useRef<string|null>(null);
  const setRouteGuard=useCallback((guard:(()=>boolean)|null)=>{routeGuard.current=guard;},[]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [pageStudioTab, setPageStudioTab] = useState<PageStudioTab>('shelf');
  const [compactSocialNav, setCompactSocialNav] = useState(() => window.matchMedia('(max-width: 900px)').matches);
  const [socialNavExpanded, setSocialNavExpanded] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 900px)');
    const update = () => { setCompactSocialNav(media.matches); setSocialNavExpanded(false); };
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const scopedSocialNav = activeTab === 'social-media' && compactSocialNav;
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string>('');

  // 认证状态管理
  const { currentUser, logout, updateAvatar } = useAuth();

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 2600);
  }, []);

  const navigateTo = useCallback((tabName: string) => {
    if(window.location.hash.slice(1)===tabName)return;
    if(routeGuard.current && !routeGuard.current())return;
    const previous=window.location.hash.slice(1);
    if(tabName.startsWith('settings') && previous && !previous.startsWith('settings'))sessionStorage.setItem('starmap_settings_return',previous);
    setActiveTab(tabName);
    approvedHash.current='#'+tabName;
    acceptedHash.current='#'+tabName;
    window.location.hash = tabName;
  }, []);

  // 监听 Hash 变化
  useEffect(() => {
    const handleHashChange = () => {
      if(window.location.hash===approvedHash.current){approvedHash.current=null;return;}
      if(window.location.hash===acceptedHash.current)return;
      if(routeGuard.current && !routeGuard.current()){
        window.history.replaceState(null,'',acceptedHash.current || '#marketplace');return;
      }
      acceptedHash.current=window.location.hash;
      const rawHash = window.location.hash.replace('#', '');
      const hash = rawHash.split('?')[0];
      setIsPureFrame(window.location.hash.includes('view=frame'));
      if (hash) {
        if (hash.startsWith('kb-')) {
          setActiveTab('personal-knowledge');
        } else {
          setActiveTab(hash);
        }
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // 监听全局快捷键 ⌘K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const currentTabTitle = (() => {
    if (['personal-knowledge', 'journal', 'knowledge-collector', 'biography', 'business-analysis'].includes(activeTab) || activeTab.startsWith('kb-')) {
      return '太玄手记';
    }
    if (activeTab === 'todos') return '事件跟踪';
    if (activeTab === 'dev-changelog') return '开发日志';
    for (const item of NAV_ITEMS) {
      if (item.key === activeTab) return item.label;
      if (item.children) {
        const sub = item.children.find((c) => c.key === activeTab);
        if (sub) return sub.label;
      }
    }
    if (activeTab === 'profile') return '个人中心';
    if (activeTab === 'auth') return '登录注册';
    return '工作台';
  })();


  // 独立纯净 Frame 模式 (用于单独页面打开或外部 iframe 嵌入)
  if (isPureFrame && activeTab === 'personality-test') {
    return (
      <div className="w-full min-h-screen bg-[#E8EFFF]">
        <ErrorBoundary key="personality-test-frame">
          <PersonalityTestView />
        </ErrorBoundary>
      </div>
    );
  }

  if(activeTab==='settings'||activeTab.startsWith('settings-'))return <SettingsView section={activeTab==='settings'?'general':activeTab.slice('settings-'.length)} currentUser={currentUser} onNavigate={navigateTo} onBack={()=>navigateTo(sessionStorage.getItem('starmap_settings_return') || 'agent-chat')} onGuardChange={setRouteGuard}/>;

  return (
    <div className="app-shell flex min-h-screen relative overflow-hidden bg-[#E8EFFF]">
      {/* 1. 现代化生产级侧边栏 */}
      <AppSidebar
        activeTab={activeTab}
        onNavigate={navigateTo}
        collapsed={scopedSocialNav ? !socialNavExpanded : sidebarCollapsed}
        onToggleCollapse={() => scopedSocialNav ? setSocialNavExpanded(value => !value) : setSidebarCollapsed(value => !value)}
        currentUser={currentUser}
        onOpenSearch={() => setIsCommandOpen(true)}
        onLogout={()=>{logout();showToast('已退出登录');navigateTo('auth');}}
      />

      {/* 2. 主区域 */}
      <div className="app-main flex-1 flex flex-col min-w-0 bg-transparent relative z-10">
        {/* 顶部 Header */}
        <AppHeader
          activeTabTitle={currentTabTitle}
          currentUser={currentUser}
          onNavigate={navigateTo}
          onLogout={() => {
            logout();
            showToast('已安全退出登录');
          }}
          onOpenSearch={() => setIsCommandOpen(true)}
          pageStudioTab={pageStudioTab}
          onPageStudioCommand={(detail) => {
            window.dispatchEvent(new CustomEvent('starmap-page-studio-command', { detail }));
          }}
        />

        {/* 核心页面视图分发 */}
        <main className={`flex-1 ${
          activeTab === 'free-canvas' ||
          activeTab === 'agent-chat' ||
          activeTab === 'personal-knowledge' ||
          activeTab.startsWith('kb-') ||
          activeTab === 'journal' ||
          activeTab === 'knowledge-collector' ||
          activeTab === 'biography' ||
          activeTab === 'business-analysis' ||
          activeTab === 'page-studio'
            ? 'overflow-hidden flex flex-col h-[calc(100vh-60px)]'
            : ''
        }`}>
          <ErrorBoundary key={activeTab}>
          {/* 应用广场 */}
          {activeTab === 'marketplace' && (
            <MarketplaceView
              onNavigateToView={(target) => navigateTo(target)}
            />
          )}

          {/* 对话智能体 */}
          {activeTab === 'agent-chat' && <AgentChatView currentUser={currentUser} onNavigate={navigateTo} />}

          {/* 自由画布 */}
          {activeTab === 'free-canvas' && <FreeCanvasView onNavigate={navigateTo} />}


          {/* 藏知（自定义知识库体系 + 内部通用编辑管理器） */}
          {(activeTab === 'personal-knowledge' ||
            activeTab.startsWith('kb-') ||
            activeTab === 'journal' ||
            activeTab === 'knowledge-collector' ||
            activeTab === 'biography' ||
            activeTab === 'business-analysis') && (
            <PersonalKnowledgeBaseView />
          )}

          {/* 事件跟踪（以事件为单位，无限画布与平台资源联动） */}
          {activeTab === 'todos' && <EventFlowView onNavigate={navigateTo} />}

          {/* 提示词与 Skill 技能库 */}
          {activeTab === 'prompt-skills' && (
            <PromptSkillsView
              onNavigateToChat={(initialPrompt) => {
                navigateTo('agent-chat');
                if (initialPrompt) {
                  setTimeout(() => {
                    window.dispatchEvent(
                      new CustomEvent('starmap-fill-chat-input', {
                        detail: { prompt: initialPrompt },
                      })
                    );
                  }, 150);
                }
              }}
            />
          )}

          {/* 华夏足迹 */}
          {activeTab === 'footprint-map' && <FootprintMapView />}

          {/* 商业MVP实验室（轻量商业探索工作台） */}
          {activeTab === 'business-mvp' && <BusinessMvpView />}

          {/* 书页工坊（应用合集子应用） */}
          {activeTab === 'page-studio' && (
            <PageStudioView
              onTabChange={(tab) => {
                setPageStudioTab(tab);
                // 切换到阅读器或写作时自动收起左侧导航栏，最大化创作与阅读空间
                if (tab === 'reader' || tab === 'writer') setSidebarCollapsed(true);
              }}
              onFullscreenChange={(fullscreen) => {
                // 阅读器进入全屏后自动收起左侧栏
                if (fullscreen) setSidebarCollapsed(true);
              }}
            />
          )}
          {activeTab === 'social-media' && <SocialMediaView />}
          {activeTab === 'media-publisher' && <SocialMediaView initialTab="publish" />}
          {activeTab === 'model-studio' && <ModelStudioView />}
          {activeTab === 'video-studio' && <VideoStudioView />}
          {activeTab === 'image-studio' && <ImageStudioView />}
          {activeTab === 'voice-studio' && <VoiceStudioView />}
          {activeTab === 'material-library' && <MaterialLibraryView />}
          {activeTab === 'recruitment-agent' && <RecruitmentAgentView />}


          {/* 性格测试 */}
          {activeTab === 'personality-test' && <PersonalityTestView />}

          {/* AI 导航（已整合至万宝阁，兼容跳转） */}
          {activeTab === 'ai-navigation' && <MaterialLibraryView initialCategory="dev" />}

          {/* 个人中心 */}
          {activeTab === 'profile' && (
            <ProfileView
              currentUser={currentUser}
              onLogout={() => {
                logout();
                showToast('已安全退出登录');
              }}
              onAvatarUpload={(file) => {
                updateAvatar(file);
                showToast('头像已更新');
              }}
              onNavigateToAuth={() => navigateTo('auth')}
            />
          )}

          {/* 登录认证页面 */}
          {activeTab === 'auth' && <AuthPage onBack={() => navigateTo('marketplace')} />}

          {/* 开发日志与时光轴 */}
          {activeTab === 'dev-changelog' && <DevChangelogView />}
          </ErrorBoundary>
        </main>
      </div>

      {/* 3. 全局 Command Palette 快捷搜索浮层 */}
      <GlobalCommandModal
        isOpen={isCommandOpen}
        onClose={() => setIsCommandOpen(false)}
        projects={[]}
        onNavigate={navigateTo}
        onSelectProject={() => {}}
      />

      {/* 4. 全局 Toast 提示 */}
      <Toast message={toastMessage} onClose={() => setToastMessage('')} />

      {/* 5. 全局扇形开扇多功能快捷工具坞 (右上角精致动效开扇：随手白板、玄门问道、太玄手记草稿箱、指令中心) */}
      <FanSpeedDial
        activeTab={activeTab}
        onNavigate={navigateTo}
        onOpenSearch={() => setIsCommandOpen(true)}
        onSavedToKnowledgeBase={() => {
          showToast('草稿已成功归档至太玄手记！');
        }}
        onToast={showToast}
      />
    </div>
  );
}
