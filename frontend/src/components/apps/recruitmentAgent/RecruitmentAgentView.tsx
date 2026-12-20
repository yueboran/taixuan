import React from 'react';
import { BossWorkspace } from '../socialMedia/BossWorkspace';
import { ArrowRight, Sparkles } from 'lucide-react';

/** 原招聘浏览器代理入口：已升级更名为 BOSS直聘 并入驻 百猎罗捕 工作台 */
export function RecruitmentAgentView() {
  return (
    <div className="mx-auto max-w-7xl space-y-4 p-3 sm:p-6">
      {/* 迁移入驻提示条 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C9C5FF] bg-gradient-to-r from-[#B9FC01] via-[#B9FC01] to-[#E8EFFF] px-4 py-3 text-sm text-[#080F35] shadow-2xs">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="text-[#0131CD]" />
          <span>
            原<strong>「招聘浏览器页面」</strong>已正式更名为<strong>「BOSS直聘」</strong>并入驻<strong>「万象归枢」</strong>全网情报矩阵！
          </span>
        </div>
        <a
          href="#social-media"
          className="inline-flex items-center gap-1 text-xs font-bold text-[#080F35] hover:text-[#080F35] hover:underline"
        >
          <span>前往万象归枢多平台工作台</span>
          <ArrowRight size={13} />
        </a>
      </div>

      {/* 渲染升级后的 BOSS直聘 招聘浏览器工作台 */}
      <BossWorkspace active={true} />
    </div>
  );
}
