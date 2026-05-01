/**
 * Pathway-Deck: 前端 API 客户端
 *
 * 通过 fetch 调用后端 REST API，封装卡牌、卡组、模板、合规检查等接口。
 */
import type { Card } from '../types';

const BASE_URL = '/api';

// ----- 响应类型 -----

export interface CardsResponse {
  items: Card[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface CategoryInfo {
  name: string;
  count: number;
}

export interface CardsStats {
  totalCards: number;
  typeDistribution: Record<string, number>;
  priceRange: { min: number; max: number };
  departments: string[];
}

// ----- 卡牌 API -----

/**
 * 查询卡牌列表（分页 + 多条件过滤）。
 * 所有过滤参数均为可选，未传则不限制。
 */
export async function fetchCards(params: {
  category?: string;
  department?: string;
  type?: string;
  keyword?: string;
  tags?: string[];
  page?: number;
  pageSize?: number;
} = {}): Promise<CardsResponse> {
  const searchParams = new URLSearchParams();
  if (params.category) searchParams.set('category', params.category);
  if (params.department) searchParams.set('department', params.department);
  if (params.type) searchParams.set('type', params.type);
  if (params.keyword) searchParams.set('keyword', params.keyword);
  if (params.tags && params.tags.length > 0) searchParams.set('tags', params.tags.join(','));
  if (params.page) searchParams.set('page', String(params.page));
  if (params.pageSize) searchParams.set('pageSize', String(params.pageSize));

  const res = await fetch(`${BASE_URL}/cards?${searchParams}`);
  if (!res.ok) throw new Error(`获取卡牌失败: ${res.status} ${res.statusText}`);
  return res.json();
}

/**
 * 按 ID 获取单张卡牌。
 * 同时支持原始项目 ID 和 card- 前缀 ID。
 */
export async function fetchCardById(id: string): Promise<{ card: Card }> {
  const res = await fetch(`${BASE_URL}/cards/${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error(`获取卡牌失败: ${res.status} ${res.statusText}`);
  return res.json();
}

/**
 * 获取所有类别及对应数量（用于分类选项卡）。
 */
export async function fetchCategories(): Promise<{ categories: CategoryInfo[] }> {
  const res = await fetch(`${BASE_URL}/cards/categories`);
  if (!res.ok) throw new Error(`获取类别失败: ${res.status} ${res.statusText}`);
  return res.json();
}

/**
 * 获取全局统计数据。
 */
export async function fetchStats(): Promise<CardsStats> {
  const res = await fetch(`${BASE_URL}/cards/stats`);
  if (!res.ok) throw new Error(`获取统计数据失败: ${res.status} ${res.statusText}`);
  return res.json();
}

// ----- 卡组 API -----

export interface DeckResponse {
  deck: import('../types').Deck;
}

export interface DecksResponse {
  decks: import('../types').Deck[];
  total: number;
}

/**
 * 创建新卡组。
 */
export async function createDeckAPI(
  name: string,
  diseaseName?: string,
  description?: string
): Promise<DeckResponse> {
  const res = await fetch(`${BASE_URL}/decks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, diseaseName: diseaseName || '', description: description || '' }),
  });
  if (!res.ok) throw new Error(`创建卡组失败: ${res.status} ${res.statusText}`);
  return res.json();
}

/**
 * 获取所有卡组。
 */
export async function fetchDecks(): Promise<DecksResponse> {
  const res = await fetch(`${BASE_URL}/decks`);
  if (!res.ok) throw new Error(`获取卡组列表失败: ${res.status} ${res.statusText}`);
  return res.json();
}

/**
 * 按 ID 获取单份卡组。
 */
export async function fetchDeckById(id: string): Promise<DeckResponse> {
  const res = await fetch(`${BASE_URL}/decks/${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error(`获取卡组失败: ${res.status} ${res.statusText}`);
  return res.json();
}

/**
 * 更新卡组信息。
 */
export async function updateDeckAPI(
  id: string,
  data: { name?: string; diseaseName?: string; description?: string }
): Promise<DeckResponse> {
  const res = await fetch(`${BASE_URL}/decks/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`更新卡组失败: ${res.status} ${res.statusText}`);
  return res.json();
}

/**
 * 删除卡组。
 */
export async function deleteDeckAPI(id: string): Promise<{ success: boolean }> {
  const res = await fetch(`${BASE_URL}/decks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(`删除卡组失败: ${res.status} ${res.statusText}`);
  return res.json();
}

/**
 * 添加卡牌到卡组。
 */
export async function addCardToDeckAPI(deckId: string, itemId: string): Promise<DeckResponse> {
  const res = await fetch(`${BASE_URL}/decks/${encodeURIComponent(deckId)}/cards`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ itemId }),
  });
  if (!res.ok) throw new Error(`添加卡牌失败: ${res.status} ${res.statusText}`);
  return res.json();
}

/**
 * 从卡组移除卡牌。
 */
export async function removeCardFromDeckAPI(deckId: string, cardId: string): Promise<DeckResponse> {
  const res = await fetch(`${BASE_URL}/decks/${encodeURIComponent(deckId)}/cards/${encodeURIComponent(cardId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(`移除卡牌失败: ${res.status} ${res.statusText}`);
  return res.json();
}

// ----- 模板 API -----

export interface TemplateInfo {
  id: string;
  name: string;
  diseaseName: string;
  department: string;
  requiredCount: number;
  ruleCount: number;
  priceLimit: number;
}

export interface TemplatesResponse {
  templates: TemplateInfo[];
}

export interface TemplateDetailResponse {
  template: import('../types').Template;
}

export interface ApplyTemplateResponse {
  deck: import('../types').Deck;
  templateId: string;
  templateName: string;
  optionalItems: import('../types').Card[];
}

// ----- 合规检查 API -----

export interface CheckRequest {
  /** 已保存卡组 ID（与 cards 二选一） */
  deckId?: string;
  /** 模板 ID */
  templateId: string;
  /** 内联卡牌数据（与 deckId 二选一） */
  cards?: import('../types').Card[];
  /** 关联病种名称 */
  diseaseName?: string;
  /** 替代模板默认规则的假设规则列表（可选） */
  modifiedRules?: import('../types').ConstraintRule[];
}

/**
 * 对卡组运行完整合规检查。
 * 支持 deckId（已保存卡组）或 cards（内联卡牌数据）两种模式。
 * 支持 modifiedRules（假设分析规则替换）。
 */
export async function checkDeck(
  params: CheckRequest
): Promise<import('../types').ComplianceResult> {
  const res = await fetch(`${BASE_URL}/check`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error(`合规检查失败: ${res.status} ${res.statusText}`);
  return res.json();
}

/**
 * 预览规则修改对卡组的影响（假设分析）。
 */
export async function checkDeckPreview(params: {
  deckId?: string;
  templateId: string;
  cards?: import('../types').Card[];
  diseaseName?: string;
  modifiedRules: import('../types').ConstraintRule[];
}): Promise<{
  original: import('../types').ComplianceResult;
  modified: import('../types').ComplianceResult | null;
  diff: Array<{ type: 'added' | 'removed'; ruleId: string; code: string; message: string }>;
}> {
  const res = await fetch(`${BASE_URL}/check/preview`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error(`预览检查失败: ${res.status} ${res.statusText}`);
  return res.json();
}

/**
 * 获取所有预置模板。
 */
export async function fetchTemplates(): Promise<TemplatesResponse> {
  const res = await fetch(`${BASE_URL}/templates`);
  if (!res.ok) throw new Error(`获取模板列表失败: ${res.status} ${res.statusText}`);
  return res.json();
}

/**
 * 获取模板详情。
 */
export async function fetchTemplateById(id: string): Promise<TemplateDetailResponse> {
  const res = await fetch(`${BASE_URL}/templates/${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error(`获取模板详情失败: ${res.status} ${res.statusText}`);
  return res.json();
}

/**
 * 应用模板（创建新卡组）。
 */
export async function applyTemplate(
  templateId: string,
  name?: string,
  description?: string
): Promise<ApplyTemplateResponse> {
  const res = await fetch(`${BASE_URL}/templates/${encodeURIComponent(templateId)}/apply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, description }),
  });
  if (!res.ok) throw new Error(`应用模板失败: ${res.status} ${res.statusText}`);
  return res.json();
}

// ----- 导入 / 导出 API -----

/**
 * 导出卡组为 JSON 文件（触发浏览器下载）。
 */
export async function exportDeckAsJSON(deckId: string, templateId?: string): Promise<void> {
  const params = new URLSearchParams();
  if (templateId) params.set('templateId', templateId);
  const url = `${BASE_URL}/decks/${encodeURIComponent(deckId)}/export${params.toString() ? '?' + params.toString() : ''}`;

  // 使用 fetch + blob 实现文件下载
  const res = await fetch(url);
  if (!res.ok) throw new Error(`导出卡组失败: ${res.status} ${res.statusText}`);

  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const filenameMatch = disposition.match(/filename\*=UTF-8''(.+?)(?:;|$)/);
  const filename = filenameMatch
    ? decodeURIComponent(filenameMatch[1])
    : `pathway-deck-export-${Date.now()}.json`;

  downloadBlob(blob, filename);
}

/**
 * 导出卡组合规报告为 CSV 文件（触发浏览器下载）。
 */
export async function exportDeckAsCSV(deckId: string, templateId: string): Promise<void> {
  const url = `${BASE_URL}/decks/${encodeURIComponent(deckId)}/export/csv?templateId=${encodeURIComponent(templateId)}`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`导出 CSV 失败: ${res.status} ${res.statusText}`);

  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const filenameMatch = disposition.match(/filename\*=UTF-8''(.+?)(?:;|$)/);
  const filename = filenameMatch
    ? decodeURIComponent(filenameMatch[1])
    : `pathway-deck-report-${Date.now()}.csv`;

  downloadBlob(blob, filename);
}

/**
 * 从 JSON 文件导入卡组。
 */
export async function importDeckFromJSON(file: File): Promise<{ message: string; deck: import('../types').Deck; importedCards: number }> {
  const text = await file.text();

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('文件不是有效的 JSON 格式');
  }

  const res = await fetch(`${BASE_URL}/decks/import`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(parsed),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error((errData as { error?: string }).error || `导入卡组失败: ${res.status}`);
  }

  return res.json();
}

/**
 * 下载 Blob 到本地文件（创建临时 <a> 标签触发下载）。
 */
function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
