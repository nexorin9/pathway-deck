import { describe, it, expect } from 'vitest';
import {
  ComplianceChecker,
  sortViolations,
  deduplicateViolations,
} from '../../src/core/rule-engine/orchestrator';
import {
  Card,
  CardColor,
  ConstraintRule,
  ConstraintType,
  Deck,
  MedicalItemType,
  Severity,
  Template,
  Violation,
} from '../../src/types';

// ============================================================
// 规则引擎协调器 — 集成测试
// ============================================================

/** 辅助：创建测试卡牌 */
function makeCard(
  id: string,
  name: string,
  type: MedicalItemType = MedicalItemType.MEDICATION,
  price: number = 100,
  department: string = '药房',
  groupName?: string
): Card {
  return {
    id: `card-${id}`,
    itemId: id,
    name,
    type,
    price,
    tags: [],
    department,
    groupName: groupName || getGroupName(type),
    color: getCardColor(type),
    description: name,
  };
}

function getGroupName(type: MedicalItemType): string {
  const map: Record<MedicalItemType, string> = {
    [MedicalItemType.SURGERY]: '手术',
    [MedicalItemType.EXAMINATION]: '检查',
    [MedicalItemType.LAB_TEST]: '检验',
    [MedicalItemType.MEDICATION]: '药品',
    [MedicalItemType.CONSUMABLE]: '耗材',
    [MedicalItemType.TREATMENT]: '诊疗',
    [MedicalItemType.NURSING]: '护理',
    [MedicalItemType.CONSULTATION]: '会诊',
  };
  return map[type];
}

function getCardColor(type: MedicalItemType): string {
  const map: Record<MedicalItemType, string> = {
    [MedicalItemType.SURGERY]: CardColor.SURGERY,
    [MedicalItemType.EXAMINATION]: CardColor.EXAMINATION,
    [MedicalItemType.LAB_TEST]: CardColor.LAB_TEST,
    [MedicalItemType.MEDICATION]: CardColor.MEDICATION,
    [MedicalItemType.CONSUMABLE]: CardColor.CONSUMABLE,
    [MedicalItemType.TREATMENT]: CardColor.TREATMENT,
    [MedicalItemType.NURSING]: CardColor.NURSING,
    [MedicalItemType.CONSULTATION]: CardColor.CONSULTATION,
  };
  return map[type];
}

/** 辅助：创建测试卡组 */
function makeDeck(cards: Card[], diseaseName: string = '测试病种'): Deck {
  const now = new Date().toISOString();
  return {
    id: 'test-deck',
    name: '测试卡组',
    diseaseName,
    description: '用于集成测试的卡组',
    cards,
    createdAt: now,
    updatedAt: now,
  };
}

/** 辅助：创建互斥规则 */
function makeMutualRule(
  id: string,
  itemAId: string,
  itemBId: string,
  reason: string,
  severity: Severity = Severity.ERROR
): ConstraintRule {
  return {
    id,
    type: ConstraintType.MUTUAL_EXCLUSION,
    targetIds: [itemAId, itemBId],
    reason,
    severity,
    metadata: { itemAId, itemBId },
  };
}

/** 辅助：创建必选规则 */
function makeMandatoryRule(
  id: string,
  targetIds: string[],
  reason: string,
  severity: Severity = Severity.ERROR,
  minCount?: number
): ConstraintRule {
  return {
    id,
    type: ConstraintType.MANDATORY,
    targetIds,
    reason,
    severity,
    metadata: minCount !== undefined ? { minCount } : undefined,
  };
}

/** 辅助：创建限价规则 */
function makePriceLimitRule(
  id: string,
  limit: number,
  scope: 'total' | 'category' = 'total',
  severity: Severity = Severity.ERROR,
  category?: string,
  insuranceRatio?: number
): ConstraintRule {
  return {
    id,
    type: ConstraintType.PRICE_LIMIT,
    targetIds: [],
    reason: `${scope === 'total' ? '总价' : category}限价为 ¥${limit}`,
    severity,
    metadata: {
      scope,
      limit,
      ...(category ? { category } : {}),
      ...(insuranceRatio !== undefined ? { insuranceRatio } : {}),
    },
  };
}

/** 辅助：创建测试模板 */
function makeTemplate(
  id: string,
  name: string,
  diseaseName: string,
  rules: ConstraintRule[]
): Template {
  return {
    id,
    name,
    diseaseName,
    description: `${name}模板`,
    requiredItemIds: [],
    optionalItemIds: [],
    forbiddenCombos: [],
    priceLimit: 99999,
    department: '综合',
    rules,
  };
}

// ============================================================
// 排序测试
// ============================================================

describe('sortViolations', () => {
  function makeViolation(
    severity: Severity,
    code: string = 'TEST'
  ): Violation {
    return {
      rule: {
        id: 'rule-1',
        type: ConstraintType.MUTUAL_EXCLUSION,
        targetIds: [],
        reason: '',
        severity,
      },
      cards: [],
      message: `test ${severity}`,
      severity,
      code,
    };
  }

  it('应按 error → warning → info 排序', () => {
    const violations = [
      makeViolation(Severity.INFO),
      makeViolation(Severity.ERROR),
      makeViolation(Severity.WARNING),
    ];

    const sorted = sortViolations(violations);

    expect(sorted[0].severity).toBe(Severity.ERROR);
    expect(sorted[1].severity).toBe(Severity.WARNING);
    expect(sorted[2].severity).toBe(Severity.INFO);
  });

  it('同级 violation 应保持相对顺序', () => {
    const violations = [
      makeViolation(Severity.ERROR, 'AAA'),
      makeViolation(Severity.ERROR, 'BBB'),
    ];

    const sorted = sortViolations(violations);

    expect(sorted[0].code).toBe('AAA');
    expect(sorted[1].code).toBe('BBB');
  });

  it('同级同 code 的 violation 应保持插入顺序（稳定性）', () => {
    const violations = [
      makeViolation(Severity.ERROR, 'SAME'),
      makeViolation(Severity.ERROR, 'SAME'),
      makeViolation(Severity.ERROR, 'SAME'),
    ];

    const sorted = sortViolations(violations);

    expect(sorted).toHaveLength(3);
    expect(sorted[0]).toBe(violations[0]);
    expect(sorted[1]).toBe(violations[1]);
    expect(sorted[2]).toBe(violations[2]);
  });

  it('空数组应返回空数组', () => {
    expect(sortViolations([])).toEqual([]);
  });
});

// ============================================================
// 去重测试
// ============================================================

describe('deduplicateViolations', () => {
  it('相同 rule.id + code + cards 应去重', () => {
    const card = makeCard('item-1', '项目A');
    const rule: ConstraintRule = {
      id: 'rule-1',
      type: ConstraintType.MUTUAL_EXCLUSION,
      targetIds: [],
      reason: '',
      severity: Severity.ERROR,
    };

    const v1: Violation = {
      rule,
      cards: [card],
      message: '重复违规',
      severity: Severity.ERROR,
      code: 'MUTUAL_EXCLUSION',
    };

    const v2: Violation = {
      rule,
      cards: [card],
      message: '重复违规',
      severity: Severity.ERROR,
      code: 'MUTUAL_EXCLUSION',
    };

    const result = deduplicateViolations([v1, v2]);
    expect(result).toHaveLength(1);
  });

  it('不同 rule.id 不应去重', () => {
    const card = makeCard('item-1', '项目A');
    const rule1: ConstraintRule = {
      id: 'rule-1',
      type: ConstraintType.MUTUAL_EXCLUSION,
      targetIds: [],
      reason: '',
      severity: Severity.ERROR,
    };
    const rule2: ConstraintRule = {
      id: 'rule-2',
      type: ConstraintType.MUTUAL_EXCLUSION,
      targetIds: [],
      reason: '',
      severity: Severity.ERROR,
    };

    const result = deduplicateViolations([
      { rule: rule1, cards: [card], message: '', severity: Severity.ERROR, code: 'ME' },
      { rule: rule2, cards: [card], message: '', severity: Severity.ERROR, code: 'ME' },
    ]);

    expect(result).toHaveLength(2);
  });

  it('不同 code 不应去重', () => {
    const card = makeCard('item-1', '项目A');
    const rule: ConstraintRule = {
      id: 'rule-1',
      type: ConstraintType.MUTUAL_EXCLUSION,
      targetIds: [],
      reason: '',
      severity: Severity.ERROR,
    };

    const result = deduplicateViolations([
      { rule, cards: [card], message: '', severity: Severity.ERROR, code: 'ME' },
      { rule, cards: [card], message: '', severity: Severity.ERROR, code: 'MANDATORY' },
    ]);

    expect(result).toHaveLength(2);
  });

  it('空数组返回空数组', () => {
    expect(deduplicateViolations([])).toEqual([]);
  });
});

// ============================================================
// ComplianceChecker 集成测试
// ============================================================

describe('ComplianceChecker', () => {
  const checker = new ComplianceChecker();

  describe('check — 全检查流程', () => {
    it('无违规时 passed 应为 true', () => {
      const card = makeCard('item-1', '普通药品', MedicalItemType.MEDICATION, 50);
      const deck = makeDeck([card]);
      const template = makeTemplate('tpl-1', '简单模板', '感冒', []);

      const result = checker.check(deck, template);

      expect(result.passed).toBe(true);
      expect(result.violations).toHaveLength(0);
      expect(result.summary.totalViolations).toBe(0);
      expect(result.summary.errors).toBe(0);
      expect(result.summary.passedChecks).toBe(0);
      expect(result.summary.totalChecks).toBe(0);
    });

    it('应检测互斥违规', () => {
      const cardA = makeCard('drug-a', '头孢曲松钠', MedicalItemType.MEDICATION);
      const cardB = makeCard('drug-b', '阿莫西林', MedicalItemType.MEDICATION);
      const deck = makeDeck([cardA, cardB]);
      const rule = makeMutualRule('me-1', 'drug-a', 'drug-b', '同类抗生素重复使用');
      const template = makeTemplate('tpl-1', '抗感染路径', '肺炎', [rule]);

      const result = checker.check(deck, template);

      expect(result.passed).toBe(false);
      expect(result.violations).toHaveLength(1);
      expect(result.violations[0].code).toBe('MUTUAL_EXCLUSION');
      expect(result.summary.errors).toBe(1);
    });

    it('应检测必选违规', () => {
      const card = makeCard('drug-a', '头孢曲松钠', MedicalItemType.MEDICATION);
      const deck = makeDeck([card]);
      const rule = makeMandatoryRule(
        'mand-1',
        ['item-x', 'item-y'],
        '缺少必要检查项目'
      );
      const template = makeTemplate('tpl-1', '检查路径', '肺炎', [rule]);

      const result = checker.check(deck, template);

      expect(result.passed).toBe(false);
      expect(result.violations).toHaveLength(1);
      expect(result.violations[0].code).toBe('MANDATORY_REQUIRED');
    });

    it('应检测限价违规', () => {
      const card = makeCard('exp-item', '昂贵药品', MedicalItemType.MEDICATION, 5000);
      const deck = makeDeck([card]);
      const rule = makePriceLimitRule('pl-1', 1000, 'total');
      const template = makeTemplate('tpl-1', '限价模板', '一般病种', [rule]);

      const result = checker.check(deck, template);

      expect(result.passed).toBe(false);
      expect(result.violations).toHaveLength(1);
      expect(result.violations[0].code).toBe('PRICE_LIMIT_TOTAL');
    });

    it('应同时检测多种违规类型', () => {
      const cardA = makeCard('drug-a', '头孢曲松钠', MedicalItemType.MEDICATION, 100);
      const cardB = makeCard('drug-b', '阿莫西林', MedicalItemType.MEDICATION, 80);
      const deck = makeDeck([cardA, cardB]);

      const rules: ConstraintRule[] = [
        makeMutualRule('me-1', 'drug-a', 'drug-b', '同类抗生素重复使用'),
        makeMandatoryRule('mand-1', ['item-miss'], '缺少必选项'),
        makePriceLimitRule('pl-1', 50, 'total'),
      ];
      const template = makeTemplate('tpl-1', '综合模板', '肺炎', rules);

      const result = checker.check(deck, template);

      expect(result.passed).toBe(false);
      // 三种违规：互斥 + 必选 + 限价
      expect(result.violations.length).toBeGreaterThanOrEqual(3);
      expect(result.summary.errors).toBeGreaterThanOrEqual(3);
      expect(result.summary.totalChecks).toBe(3);
    });

    it('违规应按 severity 排序', () => {
      const cardA = makeCard('drug-a', '头孢曲松钠', MedicalItemType.MEDICATION, 100);
      const cardB = makeCard('drug-b', '阿莫西林', MedicalItemType.MEDICATION, 80);
      const cardC = makeCard('item-c', 'CT检查', MedicalItemType.EXAMINATION, 300);
      const deck = makeDeck([cardA, cardB, cardC]);

      const rules: ConstraintRule[] = [
        makeMutualRule('me-1', 'drug-a', 'drug-b', '同类抗生素重复使用', Severity.ERROR),
        makeMandatoryRule('mand-1', ['item-miss'], '缺少必选项', Severity.WARNING),
        makePriceLimitRule('pl-1', 50, 'total', Severity.INFO),
      ];
      const template = makeTemplate('tpl-1', '排序测试', '肺炎', rules);

      const result = checker.check(deck, template);

      expect(result.violations.length).toBeGreaterThanOrEqual(3);
      expect(result.violations[0].severity).toBe(Severity.ERROR);
      expect(result.violations[1].severity).toBe(Severity.WARNING);
      expect(result.violations[2].severity).toBe(Severity.INFO);
    });

    it('summary 应正确计算统计数据', () => {
      const cardA = makeCard('drug-a', '头孢曲松钠', MedicalItemType.MEDICATION, 100);
      const cardB = makeCard('drug-b', '阿莫西林', MedicalItemType.MEDICATION, 200);
      const deck = makeDeck([cardA, cardB]);

      const rules: ConstraintRule[] = [
        makeMutualRule('me-1', 'drug-a', 'drug-b', '重复用药', Severity.ERROR),
        makePriceLimitRule('pl-1', 1000, 'total', Severity.WARNING),
      ];
      const template = makeTemplate('tpl-1', '摘要测试', '肺炎', rules);

      const result = checker.check(deck, template);

      expect(result.summary.totalViolations).toBe(1); // 只有限价没超，所以只有互斥违规
      expect(result.summary.errors).toBe(1);
      expect(result.summary.warnings).toBe(0);
      expect(result.summary.infos).toBe(0);
      expect(result.summary.totalPrice).toBe(300);
      expect(result.summary.cardCount).toBe(2);
      expect(result.summary.totalChecks).toBe(2);  // 2 条规则
      expect(result.summary.passedChecks).toBe(1); // 限价规则通过
    });

    it('只有 warning/info 违规时 passed 应为 true', () => {
      const card = makeCard('item-1', '普通检查', MedicalItemType.EXAMINATION, 100);
      const deck = makeDeck([card]);

      const rules: ConstraintRule[] = [
        makeMandatoryRule('mand-1', ['item-miss'], '缺少可选项目', Severity.WARNING),
        makePriceLimitRule('pl-1', 1000, 'total', Severity.INFO),
      ];
      const template = makeTemplate('tpl-1', '仅警告', '感冒', rules);

      const result = checker.check(deck, template);

      expect(result.passed).toBe(true); // 没有 error 级别
      expect(result.summary.warnings).toBe(1);
      expect(result.summary.infos).toBe(0); // 总价 100 < 1000，info 级限价通过
    });

    it('空卡组应正常处理', () => {
      const deck = makeDeck([]);
      const rule = makeMandatoryRule('mand-1', ['item-a'], '缺少必选项目');
      const template = makeTemplate('tpl-1', '空卡组', '感冒', [rule]);

      const result = checker.check(deck, template);

      expect(result.passed).toBe(false);
      expect(result.violations).toHaveLength(1);
      expect(result.summary.cardCount).toBe(0);
      expect(result.summary.totalPrice).toBe(0);
    });

    it('空规则列表应返回无违规', () => {
      const card = makeCard('item-1', '普通药品', MedicalItemType.MEDICATION, 50);
      const deck = makeDeck([card]);
      const template = makeTemplate('tpl-1', '无规则', '感冒', []);

      const result = checker.check(deck, template);

      expect(result.passed).toBe(true);
      expect(result.violations).toHaveLength(0);
      expect(result.summary.totalChecks).toBe(0);
      expect(result.summary.passedChecks).toBe(0);
    });

    it('不触发互斥但触发必选+限价时应有正确计数', () => {
      const card = makeCard('item-1', '普通CT', MedicalItemType.EXAMINATION, 300);
      const deck = makeDeck([card]);

      const rules: ConstraintRule[] = [
        makeMutualRule('me-1', 'drug-a', 'drug-b', '抗生素互斥', Severity.ERROR),
        makeMandatoryRule('mand-1', ['item-miss'], '缺少必选项', Severity.ERROR),
        makePriceLimitRule('pl-1', 200, 'total', Severity.ERROR),
      ];
      const template = makeTemplate('tpl-1', '混合测试', '肺炎', rules);

      const result = checker.check(deck, template);

      // 互斥未触发（卡组不含 drug-a 或 drug-b）
      // 必选触发（缺少 item-miss）
      // 限价触发（300 > 200）
      expect(result.violations).toHaveLength(2);
      expect(result.summary.totalViolations).toBe(2);
      expect(result.summary.totalChecks).toBe(3);
      // 互斥规则通过 → passedChecks 计 1
      expect(result.summary.passedChecks).toBe(1);
    });

    it('重复调用应返回独立结果', () => {
      const card = makeCard('item-1', '药品', MedicalItemType.MEDICATION, 50);
      const deck = makeDeck([card]);
      const rule = makePriceLimitRule('pl-1', 10, 'total');
      const template = makeTemplate('tpl-1', '重复测试', '感冒', [rule]);

      const result1 = checker.check(deck, template);
      const result2 = checker.check(deck, template);

      expect(result1).toEqual(result2);
    });

    it('应集成诊断匹配检查器（allow 模式 — 卡组含路径外项目）', () => {
      const cardA = makeCard('item-a', '胸部CT', MedicalItemType.EXAMINATION, 200);
      const cardB = makeCard('item-z', '路径外项目', MedicalItemType.MEDICATION, 300);
      const deck = makeDeck([cardA, cardB]);

      const dmRule: ConstraintRule = {
        id: 'dm-integration',
        type: ConstraintType.DIAGNOSIS_MATCH,
        targetIds: ['item-a', 'item-b'],
        reason: '肺炎路径推荐项目',
        severity: Severity.INFO,
        metadata: { mode: 'allow' },
      };
      const template = makeTemplate('tpl-dm', '诊断匹配', '肺炎', [dmRule]);

      const result = checker.check(deck, template);

      expect(result.passed).toBe(true); // INFO 级别不导致不通过
      expect(result.summary.totalChecks).toBe(1);
      expect(result.summary.passedChecks).toBe(0); // 规则有违规
      expect(result.violations).toHaveLength(1);
      expect(result.violations[0].code).toBe('DIAGNOSIS_MATCH_EXTERNAL');
      expect(result.violations[0].cards.map((c) => c.itemId)).toContain('item-z');
    });

    it('应集成诊断匹配检查器（disallow 模式 — 卡组含禁用项目）', () => {
      const cardA = makeCard('item-a', '常规药品', MedicalItemType.MEDICATION, 50);
      const cardB = makeCard('item-x', '禁用药', MedicalItemType.MEDICATION, 100);
      const deck = makeDeck([cardA, cardB]);

      const dmRule: ConstraintRule = {
        id: 'dm-integration-dis',
        type: ConstraintType.DIAGNOSIS_MATCH,
        targetIds: ['item-x'],
        reason: '肾功能不全禁用',
        severity: Severity.ERROR,
        metadata: { mode: 'disallow' },
      };
      const template = makeTemplate('tpl-dm-dis', '诊断匹配禁用', '肺炎', [dmRule]);

      const result = checker.check(deck, template);

      expect(result.passed).toBe(false); // ERROR 级别导致不通过
      expect(result.violations).toHaveLength(1);
      expect(result.violations[0].code).toBe('DIAGNOSIS_MATCH_DISALLOW');
    });

    it('应正确统计诊断匹配规则在总检查项中', () => {
      const card = makeCard('item-a', '常规药品', MedicalItemType.MEDICATION, 50);
      const deck = makeDeck([card]);

      const rules: ConstraintRule[] = [
        makePriceLimitRule('pl-1', 1000, 'total', Severity.WARNING),
        {
          id: 'dm-1',
          type: ConstraintType.DIAGNOSIS_MATCH,
          targetIds: ['item-a'],
          reason: '允许项目',
          severity: Severity.INFO,
          metadata: { mode: 'allow' },
        },
      ];
      const template = makeTemplate('tpl-dm-stats', '统计测试', '肺炎', rules);

      const result = checker.check(deck, template);

      // 限价通过 + 诊断匹配通过 = 2 passed
      expect(result.summary.totalChecks).toBe(2);
      expect(result.summary.passedChecks).toBe(2);
      expect(result.summary.totalViolations).toBe(0);
      expect(result.passed).toBe(true);
    });
  });
});
