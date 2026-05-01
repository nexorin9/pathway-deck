import { Router, Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { createDeck, saveDeck } from '@/core/deck-manager';
import { getItemById } from '@/core/medical-item-store';
import { createCard } from '@/core/card-factory';
import { Template } from '@/types';

const router = Router();
const TEMPLATES_DIR = path.resolve(process.cwd(), 'data/templates');

/**
 * 从 data/templates/ 目录收集所有模板文件路径。
 */
function collectTemplateFiles(): string[] {
  if (!fs.existsSync(TEMPLATES_DIR)) return [];
  return fs
    .readdirSync(TEMPLATES_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => path.join(TEMPLATES_DIR, f));
}

/**
 * 加载并解析单个模板 JSON 文件。
 */
function loadTemplateFile(filePath: string): Template | null {
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as Template;
  } catch {
    return null;
  }
}

/**
 * 根据模板 ID 加载模板。
 */
function loadTemplateById(id: string): Template | null {
  const filePath = path.join(TEMPLATES_DIR, `${id}.json`);
  if (!fs.existsSync(filePath)) return null;
  return loadTemplateFile(filePath);
}

/**
 * 获取模板摘要信息（不含完整规则列表，用于列表展示）。
 */
function templateSummary(tpl: Template): Record<string, unknown> {
  return {
    id: tpl.id,
    name: tpl.name,
    diseaseName: tpl.diseaseName,
    description: tpl.description,
    department: tpl.department,
    requiredCount: tpl.requiredItemIds.length,
    optionalCount: tpl.optionalItemIds.length,
    ruleCount: tpl.rules.length,
    priceLimit: tpl.priceLimit,
    forbiddenCombos: tpl.forbiddenCombos.length,
  };
}

/**
 * GET /api/templates
 *
 * 列出所有预置临床路径模板（摘要信息）。
 */
router.get('/', (_req: Request, res: Response, next: NextFunction) => {
  try {
    const files = collectTemplateFiles();
    const templates = files
      .map((f) => loadTemplateFile(f))
      .filter((t): t is Template => t !== null)
      .map((t) => templateSummary(t));

    res.json({ templates });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/templates/:id
 *
 * 获取单个模板的完整信息（含规则列表）。
 */
router.get('/:id', (req: Request, res: Response, next: NextFunction) => {
  try {
    const template = loadTemplateById(req.params.id);
    if (!template) {
      res.status(404).json({ error: `Template '${req.params.id}' not found` });
      return;
    }
    res.json({ template });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/templates/:id/apply
 *
 * 应用模板：创建一个新卡组，自动添加模板的必选项目作为初始卡牌。
 * Body（可选）: { name?: string, description?: string }
 */
router.post('/:id/apply', (req: Request, res: Response, next: NextFunction) => {
  try {
    const template = loadTemplateById(req.params.id);
    if (!template) {
      res.status(404).json({ error: `Template '${req.params.id}' not found` });
      return;
    }

    const userId = req.body?.name || `${template.diseaseName} 卡组`;
    const userDesc = req.body?.description || `从模板「${template.name}」自动创建的卡组`;

    // 创建新卡组
    const deck = createDeck(userId, template.diseaseName, userDesc);

    // 添加所有必选项目的卡牌
    for (const itemId of template.requiredItemIds) {
      // 兼容带 card- 前缀和不带的情况
      const rawId = itemId.startsWith('card-') ? itemId.slice(5) : itemId;
      const item = getItemById(rawId);
      if (item) {
        const card = createCard(item);
        // 跳过已存在的卡牌
        if (!deck.cards.some((c) => c.itemId === rawId)) {
          deck.cards.push(card);
        }
      }
    }

    // 保存更新后的卡组
    deck.updatedAt = new Date().toISOString();
    saveDeck(deck);

    // 附加模板信息便于前端展示
    const optionalCards = template.optionalItemIds
      .map((id) => {
        const rawId = id.startsWith('card-') ? id.slice(5) : id;
        const item = getItemById(rawId);
        return item ? createCard(item) : null;
      })
      .filter(Boolean);

    res.status(201).json({
      deck,
      templateId: template.id,
      templateName: template.name,
      optionalItems: optionalCards,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
