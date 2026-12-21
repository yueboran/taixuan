import type { ScenePolicyMap } from '../../utils/modelCatalog';
export type SourceType = string;
export interface ModelChoice { id: string; name: string; variants: string[] }
export interface ProviderGroup { id: string; name: string }
export interface CatalogProvider { id: string; name: string; groupId?: string; groupName?: string; default?: string; models: ModelChoice[] }
export interface Catalog { groups?: ProviderGroup[]; providers: CatalogProvider[]; scenePolicies?: ScenePolicyMap; themes: { id: string; name: string }[] }
export interface GenerationJob { id: string; title: string; status: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled'; stage: string; error?: string; created_at: number; model_id: string; theme: string; editor?: 'native' | 'html'; editor_url?: string; project_updated_at?: number }
const base = ((import.meta as ImportMeta & { env?: { VITE_API_BASE_URL?: string } }).env?.VITE_API_BASE_URL ?? '/api') + '/html-generation';
export async function generationApi<T>(path: string, options: RequestInit = {}, html = false): Promise<T> {
  let clientId = localStorage.getItem('stars:html-client');
  if (!clientId) {
    clientId = crypto.randomUUID();
    localStorage.setItem('stars:html-client', clientId);
  }
  const response = await fetch(base + path, { ...options, headers: { 'Content-Type': 'application/json', 'X-HTML-Client': clientId, ...options.headers } });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    // 兼容 FastAPI 字符串错误与 422 字段校验数组错误
    let detail = '';
    if (typeof error.detail === 'string') {
      detail = error.detail;
    } else if (Array.isArray(error.detail) && error.detail.length > 0) {
      detail = error.detail
        .map((item: { loc?: unknown[]; msg?: string }) => {
          const fieldPath = Array.isArray(item.loc) ? item.loc.slice(1).join('.') : '';
          return fieldPath ? `${fieldPath}: ${item.msg || '参数无效'}` : item.msg || '参数无效';
        })
        .join('；');
    }
    throw new Error(detail || `请求失败（${response.status}）`);
  }
  return (html ? await response.text() : await response.json()) as T;
}
export function sourceSnapshot(source: unknown): string {
  const omitted = new Set(['attachments', 'thumbnail', 'url', 'avatar', 'avatarUrl', 'createdAt', 'updatedAt', 'aiReflection', 'aiSummary']);
  return JSON.stringify(source, (key, value) => omitted.has(key) || (typeof value === 'string' && value.startsWith('data:')) ? undefined : value, 2);
}
export const busyJob = (job: GenerationJob | null) => !!job && (job.status === 'queued' || job.status === 'running');
