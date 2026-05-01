import { Router, Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import {
  createDeck,
  saveDeck,
  loadDeck,
  listDecks,
  deleteDeck,
  addCardToDeck,
  removeCardFromDeck,
} from '@/core/deck-manager';
import { getItemById } from '@/core/medical-item-store';
import { createCard } from '@/core/card-factory';
import { ComplianceChecker } from '@/core/rule-engine/orchestrator';
import { Card, ComplianceResult, Template } from '@/types';

/**
 * Deck 导出格式版本号。
 */
const EXPORT_FORMAT_VERSION = 1;

/**
 * 导出的 JSON 文件结构。
 */
interface DeckExport {
  format: string;
  version: number;
  exportedAt: string;
  deck: {
    id: string;
    name: string;
    diseaseName: string;
    description: string;
    cards: Card[];
    createdAt: string;
    updatedAt: string;
  };
  checkResult?: ComplianceResult;
  templateInfo?: {
    id: string;
    name: string;
  };
}

/**
 * 合规检查摘要的 CSV 标题行。
 */
const CSV_HEADERS = ['项目名称', '类别', '类型', '价格', '科室', '违规数', '违规详情'];

const TEMPLATES_DIR = path.resolve(process.cwd(), 'data/templates');

/**
 * 加载指定 ID 的模板（用于检查场景）。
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

const router = Router();

// POST /api/decks — 创建卡组
router.post('/', (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, diseaseName, description } = req.body;
    if (!name || typeof name !== 'string') {
      res.status(400).json({ error: 'name is required (string)' });
      return;
    }
    const deck = createDeck(name, diseaseName || '', description || '');
    saveDeck(deck);
    res.status(201).json({ deck });
  } catch (err) {
    next(err);
  }
});

// GET /api/decks — 列出所有卡组（只返回摘要信息，不含卡牌列表）
router.get('/', (_req: Request, res: Response, next: NextFunction) => {
  try {
    const decks = listDecks();
    res.json({ decks, total: decks.length });
  } catch (err) {
    next(err);
  }
});

// GET /api/decks/:id — 获取单个卡组
router.get('/:id', (req: Request, res: Response, next: NextFunction) => {
  try {
    const deck = loadDeck(req.params.id);
    if (!deck) {
      res.status(404).json({ error: `Deck ${req.params.id} not found` });
      return;
    }
    res.json({ deck });
  } catch (err) {
    next(err);
  }
});

// PUT /api/decks/:id — 更新卡组信息（名称、病种、描述）
router.put('/:id', (req: Request, res: Response, next: NextFunction) => {
  try {
    const deck = loadDeck(req.params.id);
    if (!deck) {
      res.status(404).json({ error: `Deck ${req.params.id} not found` });
      return;
    }

    const { name, diseaseName, description } = req.body;
    const updated = {
      ...deck,
      ...(name !== undefined ? { name } : {}),
      ...(diseaseName !== undefined ? { diseaseName } : {}),
      ...(description !== undefined ? { description } : {}),
      updatedAt: new Date().toISOString(),
    };

    saveDeck(updated);
    res.json({ deck: updated });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/decks/:id — 删除卡组
router.delete('/:id', (req: Request, res: Response, next: NextFunction) => {
  try {
    const deleted = deleteDeck(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: `Deck ${req.params.id} not found` });
      return;
    }
    res.json({ message: `Deck ${req.params.id} deleted` });
  } catch (err) {
    next(err);
  }
});

// POST /api/decks/:id/cards — 添加卡牌到卡组
// body: { itemId: "surg-001" } 或 { itemId: "card-surg-001" }
router.post('/:id/cards', (req: Request, res: Response, next: NextFunction) => {
  try {
    const deck = loadDeck(req.params.id);
    if (!deck) {
      res.status(404).json({ error: `Deck ${req.params.id} not found` });
      return;
    }

    const { itemId } = req.body;
    if (!itemId || typeof itemId !== 'string') {
      res.status(400).json({ error: 'itemId is required (string)' });
      return;
    }

    // 解析实际项目 ID（兼容 card- 前缀和原始 ID）
    const rawId = itemId.startsWith('card-') ? itemId.slice(5) : itemId;
    const medicalItem = getItemById(rawId);
    if (!medicalItem) {
      res.status(404).json({ error: `Medical item ${rawId} not found` });
      return;
    }

    const card = createCard(medicalItem);
    const updatedDeck = addCardToDeck(deck, card);

    if (updatedDeck === deck) {
      res.json({ deck: updatedDeck, message: 'Card already in deck' });
      return;
    }

    saveDeck(updatedDeck);
    res.status(201).json({ deck: updatedDeck });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/decks/:id/cards/:cardId — 从卡组移除卡牌
router.delete('/:id/cards/:cardId', (req: Request, res: Response, next: NextFunction) => {
  try {
    const deck = loadDeck(req.params.id);
    if (!deck) {
      res.status(404).json({ error: `Deck ${req.params.id} not found` });
      return;
    }

    const { cardId } = req.params;
    const updatedDeck = removeCardFromDeck(deck, cardId);

    if (updatedDeck === deck) {
      res.status(404).json({ error: `Card ${cardId} not found in deck ${req.params.id}` });
      return;
    }

    saveDeck(updatedDeck);
    res.json({ deck: updatedDeck });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 导出 / 导入端点
// ============================================================

/**
 * GET /api/decks/:id/export
 *
 * 导出卡组为 JSON 文件。
 * 可选查询参数 ?templateId=xxx 可将合规检查结果一并导出。
 * 返回 DeckExport 结构（含格式标记、版本号、时间戳）。
 */
router.get('/:id/export', (req: Request, res: Response, next: NextFunction) => {
  try {
    const deck = loadDeck(req.params.id);
    if (!deck) {
      res.status(404).json({ error: `Deck ${req.params.id} not found` });
      return;
    }

    const exportData: DeckExport = {
      format: 'pathway-deck-export',
      version: EXPORT_FORMAT_VERSION,
      exportedAt: new Date().toISOString(),
      deck: {
        id: deck.id,
        name: deck.name,
        diseaseName: deck.diseaseName,
        description: deck.description,
        cards: deck.cards,
        createdAt: deck.createdAt,
        updatedAt: deck.updatedAt,
      },
    };

    // 可选：附上合规检查结果
    const templateId = req.query.templateId as string | undefined;
    if (templateId) {
      const template = loadTemplateById(templateId);
      if (template) {
        const checker = new ComplianceChecker();
        const result = checker.check(deck, template);
        exportData.checkResult = result;
        exportData.templateInfo = { id: template.id, name: template.name };
      }
    }

    // 设置下载响应头，触发浏览器下载
    const filename = encodeURIComponent(`pathway-deck-${deck.name}-${Date.now()}.json`);
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${filename}`);
    res.json(exportData);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/decks/:id/export/csv
 *
 * 导出卡组合规检查报告摘要为 CSV 格式。
 * 需要查询参数 ?templateId=xxx。
 * 返回 text/csv 格式，可用 Excel 或 WPS 打开。
 */
router.get('/:id/export/csv', (req: Request, res: Response, next: NextFunction) => {
  try {
    const deck = loadDeck(req.params.id);
    if (!deck) {
      res.status(404).json({ error: `Deck ${req.params.id} not found` });
      return;
    }

    const templateId = req.query.templateId as string | undefined;
    if (!templateId) {
      res.status(400).json({ error: 'templateId query parameter is required for CSV export' });
      return;
    }

    const template = loadTemplateById(templateId);
    if (!template) {
      res.status(404).json({ error: `Template '${templateId}' not found` });
      return;
    }

    const checker = new ComplianceChecker();
    const result = checker.check(deck, template);

    // 构建卡牌违规索引
    const cardViolations = new Map<string, Array<{ severity: string; message: string }>>();
    for (const v of result.violations) {
      for (const c of v.cards) {
        const existing = cardViolations.get(c.id) || [];
        existing.push({ severity: v.severity, message: v.message });
        cardViolations.set(c.id, existing);
      }
    }

    // 生成 CSV 行
    const rows: string[] = [CSV_HEADERS.map(escapeCsvField).join(',')];

    // 卡组概览信息（作为前导注释行，以 # 开头）
    rows.push(`# 卡组名称,${escapeCsvField(deck.name)}`);
    rows.push(`# 关联病种,${escapeCsvField(deck.diseaseName || '未指定')}`);
    rows.push(`# 卡牌总数,${deck.cards.length}`);
    rows.push(`# 总金额,¥${deck.cards.reduce((s, c) => s + c.price, 0).toLocaleString()}`);
    rows.push(`# 参考模板,${escapeCsvField(template.name)}`);
    rows.push(`# 合规状态,${result.passed ? '通过' : '未通过'}`);
    rows.push(`# 违规总数,${result.summary.totalViolations}`);
    rows.push(''); // 空行分隔

    // 数据行
    for (const card of deck.cards) {
      const vios = cardViolations.get(card.id) || [];
      const vioCount = vios.length;
      const vioDetail = vios.map((v) => `[${v.severity}] ${v.message}`).join('; ');
      rows.push([
        escapeCsvField(card.name),
        escapeCsvField(card.groupName || ''),
        escapeCsvField(card.type),
        String(card.price),
        escapeCsvField(card.department),
        String(vioCount),
        escapeCsvField(vioDetail),
      ].join(','));
    }

    // 尾部空行 + 违规统计
    rows.push('');
    rows.push(`# 违规分类汇总,错误=${result.summary.errors},警告=${result.summary.warnings},提示=${result.summary.infos}`);

    const csvContent = '﻿' + rows.join('\n'); // BOM 确保 Excel 正确识别 UTF-8

    const filename = encodeURIComponent(`pathway-deck-report-${deck.name}-${Date.now()}.csv`);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${filename}`);
    res.send(csvContent);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/decks/import
 *
 * 从 JSON 数据导入卡组。
 * Body: { exportData: DeckExport } 或完整的 DeckExport JSON。
 * 验证格式标记、版本号、卡组结构完整性。
 * 返回导入后的卡组（已保存到存储）。
 */
router.post('/import', (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body;

    // 兼容两种格式：直接传 exportData 对象，或传整个 exportData
    const exportData: DeckExport = body.exportData || body;

    // ---- 格式验证 ----
    if (!exportData || typeof exportData !== 'object') {
      res.status(400).json({ error: '无效的导入数据：必须是 JSON 对象' });
      return;
    }

    if (exportData.format !== 'pathway-deck-export') {
      res.status(400).json({
        error: `无效的格式标记：预期 "pathway-deck-export"，收到 "${exportData.format}"`,
      });
      return;
    }

    if (typeof exportData.version !== 'number' || exportData.version < 1) {
      res.status(400).json({
        error: `无效的版本号：${exportData.version}，预期 >= 1`,
      });
      return;
    }

    if (!exportData.deck || typeof exportData.deck !== 'object') {
      res.status(400).json({ error: '导入数据缺少 deck 字段' });
      return;
    }

    const importedDeck = exportData.deck;

    if (typeof importedDeck.name !== 'string' || importedDeck.name.trim() === '') {
      res.status(400).json({ error: '卡组名称不能为空' });
      return;
    }

    if (!Array.isArray(importedDeck.cards)) {
      res.status(400).json({ error: '卡组 cards 字段必须为数组' });
      return;
    }

    // ---- 验证每张卡牌的必要字段 ----
    for (let i = 0; i < importedDeck.cards.length; i++) {
      const c = importedDeck.cards[i];
      if (!c.id || !c.name || c.price === undefined) {
        res.status(400).json({
          error: `卡牌 #${i + 1} 缺少必要字段（id, name, price）`,
        });
        return;
      }
    }

    // ---- 创建新卡组，保留导入数据的名称和病种信息 ----
    const newDeck = createDeck(
      importedDeck.name,
      importedDeck.diseaseName || '',
      importedDeck.description || ''
    );

    // 替换 cards: 利用 addCardToDeck 的纯函数特性，逐张添加
    let deckWithCards = { ...newDeck, cards: [] } as typeof newDeck;
    for (const card of importedDeck.cards) {
      // 检查该卡牌对应的医疗项目是否存在
      const itemId = card.itemId || card.id.replace('card-', '');
      const medicalItem = getItemById(itemId);
      if (medicalItem) {
        // 用工厂重新创建卡牌，保证数据的内部一致性
        const freshCard = createCard(medicalItem);
        deckWithCards = addCardToDeck(deckWithCards, freshCard);
      } else {
        // 医疗项目不存在时，保留原始卡牌数据
        deckWithCards = addCardToDeck(deckWithCards, card);
      }
    }

    saveDeck(deckWithCards);

    res.status(201).json({
      message: '卡组已成功导入',
      deck: deckWithCards,
      importedCards: importedDeck.cards.length,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * 转义 CSV 字段（含逗号、引号、换行时包裹双引号）。
 */
function escapeCsvField(value: string | number | boolean): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default router;
