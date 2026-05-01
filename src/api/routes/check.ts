import { Router, Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { loadDeck } from '@/core/deck-manager';
import { ComplianceChecker } from '@/core/rule-engine/orchestrator';
import { Template, ConstraintRule, ComplianceResult } from '@/types';

const router = Router();
const TEMPLATES_DIR = path.resolve(process.cwd(), 'data/templates');

/**
 * 根据模板 ID 从 data/templates/ 目录加载模板 JSON 文件。
 */
function loadTemplateById(id: string): Template | null {
  const filePath = path.join(TEMPLATES_DIR, `${id}.json`);
  if (!fs.existsSync(filePath)) return null;
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as Template;
  } catch {
    return null;
  }
}

/**
 * POST /api/check
 *
 * 对指定卡组运行完整合规检查。
 * Body: { deckId: string, templateId: string } 或 { cards: Card[], diseaseName?: string, templateId: string }
 * 可选 modifiedRules: ConstraintRule[] — 用于假设分析，替换模板默认规则。
 * 返回 ComplianceResult（passed、violations、summary）及 hypothetical 标记。
 */
router.post('/', (req: Request, res: Response, next: NextFunction) => {
  try {
    const { deckId, templateId, cards, diseaseName, modifiedRules } = req.body || {};

    if (!templateId) {
      res.status(400).json({ error: 'templateId is required' });
      return;
    }

    let deck;

    if (cards && Array.isArray(cards)) {
      // 支持 inline 卡牌数据（前端实时检查，无需先保存卡组）
      deck = {
        id: 'temp-check',
        name: '临时检查',
        diseaseName: diseaseName || '',
        description: '',
        cards: cards,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    } else if (deckId) {
      deck = loadDeck(deckId);
      if (!deck) {
        res.status(404).json({ error: `Deck '${deckId}' not found` });
        return;
      }
    } else {
      res.status(400).json({ error: 'deckId or cards array is required' });
      return;
    }

    const template = loadTemplateById(templateId);
    if (!template) {
      res.status(404).json({ error: `Template '${templateId}' not found` });
      return;
    }

    const checker = new ComplianceChecker();
    const usingModified = modifiedRules && Array.isArray(modifiedRules) && modifiedRules.length > 0;
    const templateToUse = usingModified
      ? { ...template, rules: modifiedRules as ConstraintRule[] }
      : template;
    const result = checker.check(deck, templateToUse);

    res.json({ ...result, hypothetical: usingModified });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/check/preview
 *
 * 预览规则修改对卡组的影响（假设分析）。
 * Body: { deckId?, templateId, modifiedRules, cards?, diseaseName? }
 * 支持 deckId（已保存卡组）或 cards（内联卡牌）两种模式。
 * 返回 original（基准结果）、modified（修改后的结果）、diff（差异列表）。
 */
router.post('/preview', (req: Request, res: Response, next: NextFunction) => {
  try {
    const { deckId, templateId, modifiedRules, cards, diseaseName } = req.body || {};

    if (!templateId) {
      res.status(400).json({ error: 'templateId is required' });
      return;
    }

    let deck;
    if (cards && Array.isArray(cards)) {
      deck = {
        id: 'temp-preview',
        name: '临时预览',
        diseaseName: diseaseName || '',
        description: '',
        cards: cards,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    } else if (deckId) {
      deck = loadDeck(deckId);
      if (!deck) {
        res.status(404).json({ error: `Deck '${deckId}' not found` });
        return;
      }
    } else {
      res.status(400).json({ error: 'deckId or cards array is required' });
      return;
    }

    const template = loadTemplateById(templateId);
    if (!template) {
      res.status(404).json({ error: `Template '${templateId}' not found` });
      return;
    }

    const checker = new ComplianceChecker();
    const original = checker.check(deck, template);

    // 差异比较结果
    let modified: ComplianceResult | null = null;
    const diff: Array<{ type: 'added' | 'removed'; ruleId: string; code: string; message: string }> = [];

    if (modifiedRules && Array.isArray(modifiedRules) && modifiedRules.length > 0) {
      const modifiedTemplate: Template = {
        ...template,
        rules: modifiedRules as ConstraintRule[],
      };
      modified = checker.check(deck, modifiedTemplate);

      // 计算差异：modified 中有而 original 中没有的为「新增违规」
      const origKeys = new Set(original.violations.map((v) => `${v.rule.id}:${v.code}`));
      for (const v of modified.violations) {
        const key = `${v.rule.id}:${v.code}`;
        if (!origKeys.has(key)) {
          diff.push({ type: 'added', ruleId: v.rule.id, code: v.code, message: v.message });
        }
      }

      // original 中有而 modified 中没有的为「已消除违规」
      const modKeys = new Set(modified.violations.map((v) => `${v.rule.id}:${v.code}`));
      for (const v of original.violations) {
        const key = `${v.rule.id}:${v.code}`;
        if (!modKeys.has(key)) {
          diff.push({ type: 'removed', ruleId: v.rule.id, code: v.code, message: v.message });
        }
      }
    }

    res.json({ original, modified, diff });
  } catch (err) {
    next(err);
  }
});

export default router;
