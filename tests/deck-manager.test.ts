import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';
import {
  createDeck,
  addCardToDeck,
  removeCardFromDeck,
  saveDeck,
  loadDeck,
  listDecks,
  cloneDeck,
  setDecksDir,
  getDecksDir,
  deleteDeck,
} from '../src/core/deck-manager';
import { Card, MedicalItemType } from '../src/types';

// ============================================================
// DeckManager 单元测试
// ============================================================

/** 创建一个测试用卡牌 */
function makeCard(overrides: Partial<Card> = {}): Card {
  return {
    id: 'card-test-001',
    itemId: 'test-001',
    name: '测试项目',
    type: MedicalItemType.EXAMINATION,
    price: 100,
    tags: ['测试'],
    department: '检验科',
    groupName: '测试',
    color: 'card-blue',
    description: '测试用项目',
    ...overrides,
  };
}

/** 创建多个测试卡牌 */
function makeCards(count: number): Card[] {
  return Array.from({ length: count }, (_, i) =>
    makeCard({
      id: `card-test-${String(i + 1).padStart(3, '0')}`,
      itemId: `test-${String(i + 1).padStart(3, '0')}`,
      name: `测试项目 ${i + 1}`,
      price: (i + 1) * 100,
    })
  );
}

let tmpDir: string;

beforeEach(() => {
  // 每个测试用例使用独立的临时目录
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'deck-test-'));
  setDecksDir(tmpDir);
});

afterEach(() => {
  // 清理临时目录
  if (fs.existsSync(tmpDir)) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

describe('createDeck', () => {
  it('应创建包含正确字段的空卡组', () => {
    const deck = createDeck('测试卡组', '2型糖尿病', '测试用卡组');

    expect(deck.id).toMatch(/^deck-/);
    expect(deck.name).toBe('测试卡组');
    expect(deck.diseaseName).toBe('2型糖尿病');
    expect(deck.description).toBe('测试用卡组');
    expect(deck.cards).toEqual([]);
  });

  it('应生成唯一的卡组 ID', () => {
    const deck1 = createDeck('A', '病种A', '');
    const deck2 = createDeck('B', '病种B', '');
    expect(deck1.id).not.toBe(deck2.id);
  });

  it('应正确设置时间戳', () => {
    const deck = createDeck('测试', '病种', '');
    expect(deck.createdAt).toBeTruthy();
    expect(deck.updatedAt).toBe(deck.createdAt);
    // 验证是 ISO 格式
    expect(new Date(deck.createdAt).toISOString()).toBe(deck.createdAt);
  });

  it('空名称应正常处理', () => {
    const deck = createDeck('', '', '');
    expect(deck.name).toBe('');
    expect(deck.diseaseName).toBe('');
    expect(deck.description).toBe('');
  });
});

describe('addCardToDeck', () => {
  it('应向空卡组添加一张卡牌', () => {
    const deck = createDeck('测试', '病种', '');
    const card = makeCard();
    const result = addCardToDeck(deck, card);

    expect(result.cards).toHaveLength(1);
    expect(result.cards[0]).toEqual(card);
  });

  it('不应修改原卡组对象', () => {
    const deck = createDeck('测试', '病种', '');
    const card = makeCard();
    addCardToDeck(deck, card);

    expect(deck.cards).toHaveLength(0);
  });

  it('重复添加同一卡牌应被忽略', () => {
    const deck = createDeck('测试', '病种', '');
    const card = makeCard();
    const withOne = addCardToDeck(deck, card);
    const withTwo = addCardToDeck(withOne, card);

    expect(withTwo.cards).toHaveLength(1);
  });

  it('应保持卡牌添加顺序', () => {
    const deck = createDeck('测试', '病种', '');
    const cards = makeCards(5);
    let result = deck;
    for (const card of cards) {
      result = addCardToDeck(result, card);
    }

    expect(result.cards).toHaveLength(5);
    expect(result.cards[0].id).toBe('card-test-001');
    expect(result.cards[4].id).toBe('card-test-005');
  });

  it('添加卡牌后 updatedAt 应为合法 ISO 时间', () => {
    const deck = createDeck('测试', '病种', '');
    const card = makeCard();
    const result = addCardToDeck(deck, card);

    // updatedAt 应为新生成的时间戳（不等于创建时的 updatedAt）
    expect(result.updatedAt).toBeTruthy();
    expect(() => new Date(result.updatedAt)).not.toThrow();
    // 新时间戳应 >= 创建时间
    const resultTime = new Date(result.updatedAt).getTime();
    const createTime = new Date(deck.updatedAt).getTime();
    expect(resultTime).toBeGreaterThanOrEqual(createTime);
  });
});

describe('removeCardFromDeck', () => {
  it('应从卡组中移除指定卡牌', () => {
    const deck = createDeck('测试', '病种', '');
    const cards = makeCards(3);
    let result = deck;
    for (const card of cards) {
      result = addCardToDeck(result, card);
    }

    const removed = removeCardFromDeck(result, 'card-test-002');
    expect(removed.cards).toHaveLength(2);
    expect(removed.cards.find((c) => c.id === 'card-test-002')).toBeUndefined();
  });

  it('移除不存在的卡牌应返回原卡组', () => {
    const deck = createDeck('测试', '病种', '');
    const card = makeCard();
    const withCard = addCardToDeck(deck, card);
    const result = removeCardFromDeck(withCard, 'non-existent');

    expect(result.cards).toHaveLength(1);
    expect(result).toBe(withCard);
  });

  it('空卡组移除卡牌应返回原卡组', () => {
    const deck = createDeck('测试', '病种', '');
    const result = removeCardFromDeck(deck, 'anything');

    expect(result).toBe(deck);
  });

  it('移除卡牌后 updatedAt 应为合法 ISO 时间', () => {
    const deck = createDeck('测试', '病种', '');
    const card = makeCard();
    const withCard = addCardToDeck(deck, card);

    const result = removeCardFromDeck(withCard, card.id);
    expect(result.updatedAt).toBeTruthy();
    expect(() => new Date(result.updatedAt)).not.toThrow();
    const resultTime = new Date(result.updatedAt).getTime();
    const addCardTime = new Date(withCard.updatedAt).getTime();
    expect(resultTime).toBeGreaterThanOrEqual(addCardTime);
  });
});

describe('saveDeck / loadDeck', () => {
  it('应保存卡组到文件并可重新加载', () => {
    const deck = createDeck('保存测试', '高血压', '保存测试卡组');
    const card = makeCard();
    const withCard = addCardToDeck(deck, card);
    saveDeck(withCard);

    const loaded = loadDeck(withCard.id);
    expect(loaded).toBeDefined();
    expect(loaded!.id).toBe(withCard.id);
    expect(loaded!.name).toBe('保存测试');
    expect(loaded!.diseaseName).toBe('高血压');
    expect(loaded!.cards).toHaveLength(1);
    expect(loaded!.cards[0].id).toBe('card-test-001');
  });

  it('不存在的 ID 加载应返回 undefined', () => {
    const result = loadDeck('non-existent-deck');
    expect(result).toBeUndefined();
  });

  it('保存目录不存在时应自动创建', () => {
    const newDir = path.join(tmpDir, 'nested', 'subdir');
    setDecksDir(newDir);
    const deck = createDeck('自动目录测试', '', '');
    expect(() => saveDeck(deck)).not.toThrow();
    expect(fs.existsSync(path.join(newDir, `${deck.id}.json`))).toBe(true);
  });

  it('加载的文件内容应与保存时一致（含卡牌数据）', () => {
    const deck = createDeck('完整保存测试', '冠心病', '含多张卡牌');
    const cards = makeCards(5);
    let result = deck;
    for (const card of cards) {
      result = addCardToDeck(result, card);
    }
    saveDeck(result);

    const loaded = loadDeck(result.id);
    expect(loaded!.cards).toHaveLength(5);
    expect(loaded!.cards).toEqual(cards);
  });
});

describe('listDecks', () => {
  it('无保存卡组时应返回空数组', () => {
    const decks = listDecks();
    expect(decks).toEqual([]);
  });

  it('应列出所有已保存卡组', () => {
    const deck1 = createDeck('卡组1', '病种1', '');
    const deck2 = createDeck('卡组2', '病种2', '');
    saveDeck(deck1);
    saveDeck(deck2);

    const decks = listDecks();
    expect(decks).toHaveLength(2);
    const names = decks.map((d) => d.name).sort();
    expect(names).toEqual(['卡组1', '卡组2']);
  });

  it('非 JSON 文件不应影响列出结果', () => {
    // 在 decks 目录放置一个非 JSON 文件
    setDecksDir(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'not-a-deck.txt'), 'hello', 'utf-8');

    // 再保存一个正常卡组
    const deck = createDeck('正常卡组', '', '');
    saveDeck(deck);

    const decks = listDecks();
    expect(decks).toHaveLength(1);
    expect(decks[0].name).toBe('正常卡组');
  });
});

describe('cloneDeck', () => {
  it('应克隆卡组并赋予新 ID 和新名称', () => {
    const deck = createDeck('源卡组', '糖尿病', '原始描述');
    const card = makeCard();
    const withCard = addCardToDeck(deck, card);
    saveDeck(withCard);

    const cloned = cloneDeck(withCard.id, '克隆卡组');
    expect(cloned).toBeDefined();
    expect(cloned!.id).not.toBe(withCard.id);
    expect(cloned!.id).toMatch(/^deck-/);
    expect(cloned!.name).toBe('克隆卡组');
    expect(cloned!.diseaseName).toBe('糖尿病');
    expect(cloned!.description).toBe('原始描述');
  });

  it('克隆的卡组应包含相同的卡牌列表', () => {
    const deck = createDeck('源卡组', '', '');
    const cards = makeCards(4);
    let result = deck;
    for (const card of cards) {
      result = addCardToDeck(result, card);
    }
    saveDeck(result);

    const cloned = cloneDeck(result.id, '克隆');
    expect(cloned!.cards).toHaveLength(4);
    expect(cloned!.cards).toEqual(cards);
  });

  it('克隆应重置时间戳', () => {
    const deck = createDeck('源卡组', '', '');
    saveDeck(deck);

    const cloned = cloneDeck(deck.id, '克隆');
    expect(cloned!.createdAt).not.toBe(deck.createdAt);
    expect(cloned!.updatedAt).not.toBe(deck.updatedAt);
    expect(cloned!.createdAt).toBe(cloned!.updatedAt);
  });

  it('源卡组不存在时应返回 undefined', () => {
    const result = cloneDeck('non-existent', '克隆');
    expect(result).toBeUndefined();
  });
});

describe('deleteDeck', () => {
  it('应删除已保存的卡组并返回 true', () => {
    const deck = createDeck('待删除', '', '');
    saveDeck(deck);

    expect(deleteDeck(deck.id)).toBe(true);
    expect(loadDeck(deck.id)).toBeUndefined();
  });

  it('不存在的卡组应返回 false', () => {
    expect(deleteDeck('non-existent')).toBe(false);
  });
});

describe('getDecksDir / setDecksDir', () => {
  it('setDecksDir 应改变存储目录', () => {
    const newDir = path.join(tmpDir, 'custom-decks');
    setDecksDir(newDir);
    expect(getDecksDir()).toBe(newDir);
  });
});

describe('综合场景：完整的卡组生命周期', () => {
  it('创建→添加卡牌→保存→加载→克隆→列出的完整流程', () => {
    // 1. 创建卡组
    const original = createDeck('肺炎路径', '社区获得性肺炎', '标准肺炎诊疗路径卡组');
    expect(original.cards).toHaveLength(0);

    // 2. 添加卡牌
    const cards = makeCards(6);
    let working = original;
    for (const card of cards) {
      working = addCardToDeck(working, card);
    }
    expect(working.cards).toHaveLength(6);

    // 3. 重复添加被忽略
    working = addCardToDeck(working, cards[0]);
    expect(working.cards).toHaveLength(6);

    // 4. 移除一张卡牌
    working = removeCardFromDeck(working, 'card-test-003');
    expect(working.cards).toHaveLength(5);

    // 5. 保存
    saveDeck(working);

    // 6. 加载验证
    const loaded = loadDeck(working.id);
    expect(loaded).toBeDefined();
    expect(loaded!.cards).toHaveLength(5);
    expect(loaded!.name).toBe('肺炎路径');

    // 7. 克隆
    const cloned = cloneDeck(working.id, '肺炎路径（副本）');
    expect(cloned).toBeDefined();
    expect(cloned!.id).not.toBe(working.id);
    expect(cloned!.cards).toHaveLength(5);
    saveDeck(cloned!);

    // 8. 列出
    const all = listDecks();
    expect(all).toHaveLength(2);
    const names = all.map((d) => d.name).sort();
    expect(names).toEqual(['肺炎路径', '肺炎路径（副本）']);
  });
});
