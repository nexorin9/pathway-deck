import { describe, it, expect } from 'vitest';
import {
  checkMutualExclusion,
  createMutualExclusionRules,
  loadMutualExclusionRules,
  MutualExclusionPair,
} from '../../src/core/rule-engine/mutual-exclusion';
import { Card, ConstraintRule, ConstraintType, Deck, MedicalItemType, Severity, CardColor } from '../../src/types';

// ============================================================
// 互斥检查器单元测试
// ============================================================

/** 辅助：创建用于测试的卡牌 */
function makeCard(id: string, name: string, itemId?: string): Card {
  return {
    id: `card-${id}`,
    itemId: itemId || id,
    name,
    type: MedicalItemType.MEDICATION,
    price: 100,
    tags: [],
    department: '药房',
    groupName: '药品',
    color: CardColor.MEDICATION,
    description: name,
  };
}

/** 辅助：创建用于测试的卡组 */
function makeDeck(cards: Card[]): Deck {
  const now = new Date().toISOString();
  return {
    id: 'test-deck-1',
    name: '测试卡组',
    diseaseName: '测试病种',
    description: '用于单元测试的卡组',
    cards,
    createdAt: now,
    updatedAt: now,
  };
}

function makeRule(itemAId: string, itemBId: string, reason: string, severity: Severity = Severity.ERROR): ConstraintRule {
  return {
    id: 'me-rule-test',
    type: ConstraintType.MUTUAL_EXCLUSION,
    targetIds: [itemAId, itemBId],
    reason,
    severity,
    metadata: { itemAId, itemBId },
  };
}

describe('checkMutualExclusion', () => {
  it('应检测出同时包含互斥项的违规', () => {
    const cardA = makeCard('med-001', '头孢曲松钠', 'med-001');
    const cardB = makeCard('med-002', '阿莫西林', 'med-002');
    const deck = makeDeck([cardA, cardB]);
    const rules = [makeRule('med-001', 'med-002', '同类抗生素重复使用')];

    const violations = checkMutualExclusion(deck, rules);

    expect(violations).toHaveLength(1);
    expect(violations[0].code).toBe('MUTUAL_EXCLUSION');
    expect(violations[0].severity).toBe(Severity.ERROR);
    expect(violations[0].cards).toHaveLength(2);
    expect(violations[0].cards[0].itemId).toBe('med-001');
    expect(violations[0].cards[1].itemId).toBe('med-002');
    expect(violations[0].message).toContain('同类抗生素重复使用');
  });

  it('卡组仅含互斥对中的一项时不应报违规', () => {
    const cardA = makeCard('med-001', '头孢曲松钠', 'med-001');
    const deck = makeDeck([cardA]);
    const rules = [makeRule('med-001', 'med-002', '同类抗生素重复使用')];

    const violations = checkMutualExclusion(deck, rules);

    expect(violations).toHaveLength(0);
  });

  it('卡组不含互斥对中的任何一项时不应报违规', () => {
    const cardC = makeCard('med-003', '二甲双胍', 'med-003');
    const deck = makeDeck([cardC]);
    const rules = [makeRule('med-001', 'med-002', '同类抗生素重复使用')];

    const violations = checkMutualExclusion(deck, rules);

    expect(violations).toHaveLength(0);
  });

  it('多条互斥规则可同时触发违规', () => {
    const cardA = makeCard('med-001', '头孢曲松钠', 'med-001');
    const cardB = makeCard('med-002', '阿莫西林', 'med-002');
    const cardC = makeCard('cons-001', '国产支架', 'cons-001');
    const cardD = makeCard('cons-002', '进口支架', 'cons-002');
    const deck = makeDeck([cardA, cardB, cardC, cardD]);
    const rules = [
      makeRule('med-001', 'med-002', '同类抗生素重复使用'),
      makeRule('cons-001', 'cons-002', '不同品牌支架不可混用', Severity.WARNING),
    ];

    const violations = checkMutualExclusion(deck, rules);

    expect(violations).toHaveLength(2);
    expect(violations[0].severity).toBe(Severity.ERROR);
    expect(violations[1].severity).toBe(Severity.WARNING);
  });

  it('空规则列表应返回空违规', () => {
    const cardA = makeCard('med-001', '头孢曲松钠', 'med-001');
    const cardB = makeCard('med-002', '阿莫西林', 'med-002');
    const deck = makeDeck([cardA, cardB]);

    const violations = checkMutualExclusion(deck, []);

    expect(violations).toHaveLength(0);
  });

  it('空卡组应返回空违规', () => {
    const deck = makeDeck([]);
    const rules = [makeRule('med-001', 'med-002', '同类抗生素重复使用')];

    const violations = checkMutualExclusion(deck, rules);

    expect(violations).toHaveLength(0);
  });

  it('非互斥类型的规则应被跳过', () => {
    const cardA = makeCard('med-001', '头孢曲松钠', 'med-001');
    const cardB = makeCard('med-002', '阿莫西林', 'med-002');
    const deck = makeDeck([cardA, cardB]);
    const rules: ConstraintRule[] = [
      {
        id: 'not-me',
        type: ConstraintType.MANDATORY,
        targetIds: [],
        reason: '这不是互斥规则',
        severity: Severity.INFO,
      },
    ];

    const violations = checkMutualExclusion(deck, rules);

    expect(violations).toHaveLength(0);
  });

  it('应支持按 Card.id（card-xxx 格式）匹配', () => {
    const cardA = makeCard('med-001', '头孢曲松钠');
    const cardB = makeCard('med-002', '阿莫西林');
    const deck = makeDeck([cardA, cardB]);
    // 使用 card- 前缀的 ID
    const rules = [makeRule('card-med-001', 'card-med-002', '互斥测试')];

    const violations = checkMutualExclusion(deck, rules);

    expect(violations).toHaveLength(1);
  });

  it('违规记录的 message 应包含具体项目名称', () => {
    const cardA = makeCard('med-001', '头孢曲松钠', 'med-001');
    const cardB = makeCard('med-002', '阿莫西林', 'med-002');
    const deck = makeDeck([cardA, cardB]);
    const rules = [makeRule('med-001', 'med-002', '同类抗生素重复使用')];

    const violations = checkMutualExclusion(deck, rules);

    expect(violations[0].message).toContain('头孢曲松钠');
    expect(violations[0].message).toContain('阿莫西林');
  });

  it('空规则原因时使用默认消息', () => {
    const cardA = makeCard('med-001', '头孢曲松钠', 'med-001');
    const cardB = makeCard('med-002', '阿莫西林', 'med-002');
    const deck = makeDeck([cardA, cardB]);
    const rules: ConstraintRule[] = [{
      id: 'no-reason',
      type: ConstraintType.MUTUAL_EXCLUSION,
      targetIds: ['med-001', 'med-002'],
      reason: '',
      severity: Severity.ERROR,
      metadata: { itemAId: 'med-001', itemBId: 'med-002' },
    }];

    const violations = checkMutualExclusion(deck, rules);

    expect(violations[0].message).toContain('不能同时使用');
  });

  it('metadata 缺失 itemAId/itemBId 时应从 targetIds 推断', () => {
    const cardA = makeCard('med-001', '头孢曲松钠', 'med-001');
    const cardB = makeCard('med-002', '阿莫西林', 'med-002');
    const deck = makeDeck([cardA, cardB]);
    const rules: ConstraintRule[] = [{
      id: 'no-meta',
      type: ConstraintType.MUTUAL_EXCLUSION,
      targetIds: ['med-001', 'med-002'],
      reason: '从 targetIds 推断',
      severity: Severity.ERROR,
      metadata: {},
    }];

    const violations = checkMutualExclusion(deck, rules);

    expect(violations).toHaveLength(1);
  });

  it('metadata 和 targetIds 均不足以确定互斥对时应跳过', () => {
    const cardA = makeCard('med-001', '测试项目', 'med-001');
    const deck = makeDeck([cardA]);
    const rules: ConstraintRule[] = [{
      id: 'incomplete',
      type: ConstraintType.MUTUAL_EXCLUSION,
      targetIds: ['med-001'],
      reason: '不完整互斥规则',
      severity: Severity.ERROR,
      metadata: {},
    }];

    const violations = checkMutualExclusion(deck, rules);

    expect(violations).toHaveLength(0);
  });
});

describe('createMutualExclusionRules', () => {
  it('应将简化对格式正确转换为 ConstraintRule 数组', () => {
    const pairs: MutualExclusionPair[] = [
      ['med-001', 'med-002', '同类抗生素重复使用'],
      ['cons-001', 'cons-002', '不同品牌支架不可混用', Severity.WARNING],
    ];

    const rules = createMutualExclusionRules(pairs);

    expect(rules).toHaveLength(2);
    expect(rules[0].type).toBe(ConstraintType.MUTUAL_EXCLUSION);
    expect(rules[0].targetIds).toEqual(['med-001', 'med-002']);
    expect(rules[0].reason).toBe('同类抗生素重复使用');
    expect(rules[0].severity).toBe(Severity.ERROR);

    expect(rules[1].severity).toBe(Severity.WARNING);
  });

  it('空数组应返回空数组', () => {
    const rules = createMutualExclusionRules([]);
    expect(rules).toEqual([]);
  });
});

describe('loadMutualExclusionRules', () => {
  it('应加载简化对格式的 JSON 文件', () => {
    // 利用 createMutualExclusionRules 先创建规则，再验证加载函数行为
    // 使用临时文件测试加载
    const fs = require('fs');
    const path = require('path');
    const tmpDir = fs.mkdtempSync('me-test-');
    const filePath = path.join(tmpDir, 'rules.json');

    const pairs: MutualExclusionPair[] = [
      ['med-001', 'med-002', '规则1'],
      ['surg-001', 'surg-002', '规则2'],
    ];
    fs.writeFileSync(filePath, JSON.stringify(pairs), 'utf-8');

    const rules = loadMutualExclusionRules(filePath);

    expect(rules).toHaveLength(2);
    expect(rules[0].type).toBe(ConstraintType.MUTUAL_EXCLUSION);

    // 清理
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('非数组格式应抛出错误', () => {
    expect(() => loadMutualExclusionRules('nonexistent.json')).toThrow();
  });

  it('空数组应返回空规则列表', () => {
    const fs = require('fs');
    const path = require('path');
    const tmpDir = fs.mkdtempSync('me-empty-');
    const filePath = path.join(tmpDir, 'empty-rules.json');
    fs.writeFileSync(filePath, '[]', 'utf-8');

    const rules = loadMutualExclusionRules(filePath);

    expect(rules).toEqual([]);

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('JSON 顶层为非数组时应抛特定错误', () => {
    const fs = require('fs');
    const path = require('path');
    const tmpDir = fs.mkdtempSync('me-obj-');
    const filePath = path.join(tmpDir, 'obj-rules.json');
    fs.writeFileSync(filePath, JSON.stringify({ type: 'rules', items: [] }), 'utf-8');

    expect(() => loadMutualExclusionRules(filePath)).toThrow('互斥规则文件格式错误');

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('应加载完整 ConstraintRule 对象格式', () => {
    const fs = require('fs');
    const path = require('path');
    const tmpDir = fs.mkdtempSync('me-full-');
    const filePath = path.join(tmpDir, 'full-rules.json');
    const rulesData = [
      {
        id: 'me-full-1',
        type: ConstraintType.MUTUAL_EXCLUSION,
        targetIds: ['item-a', 'item-b'],
        reason: '完整格式规则',
        severity: Severity.WARNING,
        metadata: { itemAId: 'item-a', itemBId: 'item-b' },
      },
    ];
    fs.writeFileSync(filePath, JSON.stringify(rulesData), 'utf-8');

    const rules = loadMutualExclusionRules(filePath);

    expect(rules).toHaveLength(1);
    expect(rules[0].id).toBe('me-full-1');
    expect(rules[0].type).toBe(ConstraintType.MUTUAL_EXCLUSION);
    expect(rules[0].severity).toBe(Severity.WARNING);

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });
});
