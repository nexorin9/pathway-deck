import { Router, Request, Response } from 'express';
import path from 'path';
import {
  loadItems,
  getAllItems,
  getItemById,
  queryItems,
  getDistinctCategories,
  getDistinctDepartments,
} from '@/core/medical-item-store';
import { createCard } from '@/core/card-factory';

const router = Router();

/**
 * 惰性初始化：确保医疗项目数据已加载。
 * 首次请求时自动从 JSON 文件加载，后续直接使用缓存。
 */
function ensureLoaded(): void {
  if (getAllItems().length === 0) {
    const dataPath = path.resolve(process.cwd(), 'data/medical-items.json');
    loadItems(dataPath);
  }
}

/**
 * GET /api/cards
 *
 * 分页 + 过滤 查询卡牌列表。
 * 过滤参数（AND 关系）：category, department, type, keyword, tags（逗号分隔）
 * 分页参数：page（从 1 开始）, pageSize（1-100）
 */
router.get('/', (req: Request, res: Response) => {
  ensureLoaded();

  const {
    category, department, type, keyword, tags,
    page = '1', pageSize = '20',
  } = req.query as Record<string, string>;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const size = Math.min(100, Math.max(1, parseInt(pageSize, 10) || 20));

  // 构建过滤条件
  const filters: Record<string, string | string[]> = {};
  if (category) filters.category = category;
  if (department) filters.department = department;
  if (type) filters.type = type;
  if (keyword) filters.keyword = keyword;
  if (tags) filters.tags = tags.split(',').map((t) => t.trim()).filter(Boolean);

  const filteredItems = queryItems(filters);
  const total = filteredItems.length;
  const offset = (pageNum - 1) * size;
  const pageItems = filteredItems.slice(offset, offset + size);
  const cards = pageItems.map((item) => createCard(item));

  res.json({
    items: cards,
    total,
    page: pageNum,
    pageSize: size,
    totalPages: Math.ceil(total / size),
  });
});

/**
 * GET /api/cards/categories
 *
 * 获取所有类别及其对应项目计数（前端分类选项卡使用）。
 */
router.get('/categories', (_req: Request, res: Response) => {
  ensureLoaded();

  const categories = getDistinctCategories();
  const items = getAllItems();
  const categoryCounts = categories
    .map((name) => ({
      name,
      count: items.filter((i) => i.category === name).length,
    }))
    .sort((a, b) => b.count - a.count);

  res.json({ categories: categoryCounts });
});

/**
 * GET /api/cards/stats
 *
 * 获取全局统计数据：卡牌总数、类型分布、价格范围。
 */
router.get('/stats', (_req: Request, res: Response) => {
  ensureLoaded();

  const items = getAllItems();

  // 按 MedicalItemType 统计分布
  const typeDistribution: Record<string, number> = {};
  for (const item of items) {
    typeDistribution[item.type] = (typeDistribution[item.type] || 0) + 1;
  }

  // 价格范围
  const prices = items.map((i) => i.price);
  const priceRange = {
    min: prices.length > 0 ? Math.min(...prices) : 0,
    max: prices.length > 0 ? Math.max(...prices) : 0,
  };

  // 科室列表
  const departments = getDistinctDepartments().sort();

  res.json({
    totalCards: items.length,
    typeDistribution,
    priceRange,
    departments,
  });
});

/**
 * GET /api/cards/:id
 *
 * 按 ID 获取单张卡牌。同时支持原始项目 ID（如 surg-001）和卡牌 ID（如 card-surg-001）。
 * 不存在时返回 404。
 */
router.get('/:id', (req: Request, res: Response) => {
  ensureLoaded();

  const paramId = req.params.id;
  // 兼容 card- 前缀 — 自动剥离
  const itemId = paramId.startsWith('card-') ? paramId.slice(5) : paramId;
  const item = getItemById(itemId);

  if (!item) {
    res.status(404).json({ error: `Card with id '${paramId}' not found` });
    return;
  }

  const card = createCard(item);
  res.json({ card });
});

export default router;
