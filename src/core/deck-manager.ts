import fs from 'fs';
import path from 'path';
import { Deck, Card } from '@/types';

// ============================================================
// DeckManager — 卡组管理器
// 职责：创建、保存、加载、克隆、修改卡组
// 存储格式：data/decks/<id>.json
// ============================================================

let decksDir = path.resolve(process.cwd(), 'data/decks');

/**
 * 设置卡组存储目录（主要用于测试隔离）。
 */
export function setDecksDir(dir: string): void {
  decksDir = dir;
}

/**
 * 获取当前卡组存储目录。
 */
export function getDecksDir(): string {
  return decksDir;
}

/**
 * 生成唯一 ID（时间戳 + 随机数）。
 */
function generateId(): string {
  return `deck-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * 确保存储目录存在。
 */
function ensureDecksDir(): void {
  if (!fs.existsSync(decksDir)) {
    fs.mkdirSync(decksDir, { recursive: true });
  }
}

/**
 * 获取指定卡组的文件路径。
 */
function getDeckFilePath(id: string): string {
  return path.join(decksDir, `${id}.json`);
}

/**
 * 创建新卡组（不含卡牌）。
 *
 * @param name 卡组名称
 * @param diseaseName 关联病种
 * @param description 卡组描述
 * @returns 新创建的 Deck 对象（cards 为空数组）
 */
export function createDeck(
  name: string,
  diseaseName: string,
  description: string
): Deck {
  const now = new Date().toISOString();
  return {
    id: generateId(),
    name,
    diseaseName,
    description,
    cards: [],
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * 向卡组中添加卡牌。
 *
 * 若卡牌（按 id 比较）已在卡组中，跳过添加并返回原卡组。
 * 返回新对象，不修改输入。
 *
 * @param deck 原卡组
 * @param card 待添加卡牌
 * @returns 更新后的新卡组
 */
export function addCardToDeck(deck: Deck, card: Card): Deck {
  const exists = deck.cards.some((c) => c.id === card.id);
  if (exists) {
    return deck;
  }
  return {
    ...deck,
    cards: [...deck.cards, card],
    updatedAt: new Date().toISOString(),
  };
}

/**
 * 从卡组中移除卡牌。
 *
 * 若卡牌不在卡组中，返回原卡组。
 * 返回新对象，不修改输入。
 *
 * @param deck 原卡组
 * @param cardId 待移除卡牌的 ID（Card.id）
 * @returns 更新后的新卡组
 */
export function removeCardFromDeck(deck: Deck, cardId: string): Deck {
  const before = deck.cards.length;
  const remaining = deck.cards.filter((c) => c.id !== cardId);
  if (remaining.length === before) {
    return deck;
  }
  return {
    ...deck,
    cards: remaining,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * 保存卡组到 JSON 文件。
 *
 * 若存储目录不存在，自动创建。
 *
 * @param deck 待保存的卡组
 */
export function saveDeck(deck: Deck): void {
  ensureDecksDir();
  const filePath = getDeckFilePath(deck.id);
  fs.writeFileSync(filePath, JSON.stringify(deck, null, 2), 'utf-8');
}

/**
 * 根据 ID 加载卡组。
 *
 * @param id 卡组 ID（不含 .json 后缀）
 * @returns Deck 对象，文件不存在时返回 undefined
 */
export function loadDeck(id: string): Deck | undefined {
  const filePath = getDeckFilePath(id);
  if (!fs.existsSync(filePath)) {
    return undefined;
  }
  const raw = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(raw) as Deck;
}

/**
 * 列出所有已保存的卡组（含完整卡牌列表）。
 *
 * @returns 所有已持久化卡组的数组，无卡组时返回空数组
 */
export function listDecks(): Deck[] {
  ensureDecksDir();
  const files = fs.readdirSync(decksDir).filter((f) => f.endsWith('.json'));
  return files.map((file) => {
    const filePath = path.join(decksDir, file);
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as Deck;
  });
}

/**
 * 克隆卡组（生成新 ID、新名称、重置时间戳）。
 *
 * @param id    源卡组 ID
 * @param newName 新卡组名称
 * @returns 克隆后的新卡组；源卡组不存在时返回 undefined
 */
export function cloneDeck(id: string, newName: string): Deck | undefined {
  const source = loadDeck(id);
  if (!source) {
    return undefined;
  }
  const now = new Date().toISOString();
  return {
    ...source,
    id: generateId(),
    name: newName,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * 删除卡组文件。
 *
 * @param id 卡组 ID
 * @returns 是否成功删除（false 表示文件不存在）
 */
export function deleteDeck(id: string): boolean {
  const filePath = getDeckFilePath(id);
  if (!fs.existsSync(filePath)) {
    return false;
  }
  fs.unlinkSync(filePath);
  return true;
}
