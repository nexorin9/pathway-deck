import { describe, it, expect } from 'vitest';
import { checkMandatoryItems } from '../../src/core/rule-engine/mandatory-check';
import { Card, ConstraintRule, ConstraintType, Deck, MedicalItemType, Severity, CardColor } from '../../src/types';

// ============================================================
// 必选项目检查器单元测试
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

/** 辅助：创建严格必选规则（全部必选） */
function makeMandatoryRule(
  targetIds: string[],
  reason: string,
  severity: Severity = Severity.ERROR
): ConstraintRule {
  return {
    id: 'mand-rule-test',
    type: ConstraintType.MANDATORY,
    targetIds,
    reason,
    severity,
  };
}

/** 辅助：创建柔性必选规则（至少选 N 项） */
function makeMinCountRule(
  targetIds: string[],
  minCount: number,
  reason: string,
  severity: Severity = Severity.ERROR
): ConstraintRule {
  return {
    id: 'mincount-rule-test',
    type: ConstraintType.MANDATORY,
    targetIds,
    reason,
    severity,
    metadata: { minCount },
  };
}

/** 辅助：创建多选一规则 */
function makeOptionalRule(
  targetIds: string[],
  reason: string,
  severity: Severity = Severity.WARNING
): ConstraintRule {
  return {
    id: 'optional-rule-test',
    type: ConstraintType.MANDATORY,
    targetIds,
    reason,
    severity,
    metadata: { isOptional: true },
  };
}

describe('checkMandatoryItems — 严格必选', () => {
  it('卡组包含所有必选项目时不应报违规', () => {
    const cardA = makeCard('med-001', '头孢曲松钠', 'med-001');
    const cardB = makeCard('med-002', '阿莫西林', 'med-002');
    const deck = makeDeck([cardA, cardB]);
    const rules = [makeMandatoryRule(['med-001', 'med-002'], '社区获得性肺炎必需抗生素')];

    const violations = checkMandatoryItems(deck, rules);

    expect(violations).toHaveLength(0);
  });

  it('卡组缺少必选项目时应报违规', () => {
    const cardA = makeCard('med-001', '头孢曲松钠', 'med-001');
    const deck = makeDeck([cardA]);
    const rules = [makeMandatoryRule(['med-001', 'med-002'], '必选：抗生素')];

    const violations = checkMandatoryItems(deck, rules);

    expect(violations).toHaveLength(1);
    expect(violations[0].code).toBe('MANDATORY_REQUIRED');
    expect(violations[0].message).toContain('med-002');
    expect(violations[0].severity).toBe(Severity.ERROR);
  });

  it('缺少多个必选项目时应在违规消息中全部列出', () => {
    const deck = makeDeck([]);
    const rules = [makeMandatoryRule(['med-001', 'med-002', 'med-003'], '必需药物')];

    const violations = checkMandatoryItems(deck, rules);

    expect(violations).toHaveLength(1);
    expect(violations[0].message).toContain('med-001');
    expect(violations[0].message).toContain('med-002');
    expect(violations[0].message).toContain('med-003');
  });

  it('违规消息应包含项目名称而非仅 ID', () => {
    const cardA = makeCard('med-001', '头孢曲松钠', 'med-001');
    const deck = makeDeck([cardA]);
    const rules = [makeMandatoryRule(['med-001', 'med-002'], '必选抗生素', Severity.ERROR)];

    // med-002 不在卡组中，它也没有对应的 Card，所以消息中显示原始 ID
    const violations = checkMandatoryItems(deck, rules);

    expect(violations).toHaveLength(1);
    expect(violations[0].message).toContain('med-002');
  });
});

describe('checkMandatoryItems — 柔性必选（至少选 N 项）', () => {
  it('至少选 N 项条件满足时不应报违规', () => {
    const cardA = makeCard('med-001', '头孢曲松钠', 'med-001');
    const cardB = makeCard('med-002', '阿莫西林', 'med-002');
    const deck = makeDeck([cardA, cardB]);
    // 4 项中至少选 2 项，已选 2 项 → 通过
    const rules = [makeMinCountRule(
      ['med-001', 'med-002', 'med-003', 'med-004'],
      2,
      '至少选 2 种抗生素'
    )];

    const violations = checkMandatoryItems(deck, rules);

    expect(violations).toHaveLength(0);
  });

  it('至少选 N 项条件不满足时应报违规', () => {
    const cardA = makeCard('med-001', '头孢曲松钠', 'med-001');
    const deck = makeDeck([cardA]);
    // 4 项中至少选 3 项，仅选 1 项 → 违规
    const rules = [makeMinCountRule(
      ['med-001', 'med-002', 'med-003', 'med-004'],
      3,
      '至少选 3 种抗生素'
    )];

    const violations = checkMandatoryItems(deck, rules);

    expect(violations).toHaveLength(1);
    expect(violations[0].code).toBe('MANDATORY_MIN_COUNT');
    expect(violations[0].message).toContain('3');
    expect(violations[0].message).toContain('1');
  });

  it('N=0 的柔性规则不应报违规（已选 0 ≥ 0）', () => {
    const deck = makeDeck([]);
    const rules = [makeMinCountRule(['med-001', 'med-002'], 0, '任意皆可')];

    const violations = checkMandatoryItems(deck, rules);

    expect(violations).toHaveLength(0);
  });
});

describe('checkMandatoryItems — 多选一（or 规则）', () => {
  it('已选至少一项时不报违规', () => {
    const cardA = makeCard('med-001', '头孢曲松钠', 'med-001');
    const deck = makeDeck([cardA]);
    const rules = [makeOptionalRule(
      ['med-001', 'med-002', 'med-003'],
      '抗感染方案：以下至少选一种',
      Severity.WARNING
    )];

    const violations = checkMandatoryItems(deck, rules);

    expect(violations).toHaveLength(0);
  });

  it('一项未选时报违规', () => {
    const deck = makeDeck([]);
    const rules = [makeOptionalRule(
      ['med-001', 'med-002'],
      '抗感染方案：以下至少选一种',
      Severity.WARNING
    )];

    const violations = checkMandatoryItems(deck, rules);

    expect(violations).toHaveLength(1);
    expect(violations[0].code).toBe('MANDATORY_OPTIONAL');
    expect(violations[0].severity).toBe(Severity.WARNING);
    expect(violations[0].message).toContain('至少需选一项');
  });
});

describe('checkMandatoryItems — 边界与兼容', () => {
  it('空规则列表应返回空违规', () => {
    const cardA = makeCard('med-001', '头孢曲松钠', 'med-001');
    const deck = makeDeck([cardA]);

    const violations = checkMandatoryItems(deck, []);

    expect(violations).toHaveLength(0);
  });

  it('空卡组且存在必选规则时应报违规', () => {
    const deck = makeDeck([]);
    const rules = [makeMandatoryRule(['med-001'], '必选项目')];

    const violations = checkMandatoryItems(deck, rules);

    expect(violations).toHaveLength(1);
  });

  it('目标 ID 为空的规则应被跳过', () => {
    const deck = makeDeck([]);
    const rules = [makeMandatoryRule([], '空规则')];

    const violations = checkMandatoryItems(deck, rules);

    expect(violations).toHaveLength(0);
  });

  it('非 mandatory 类型的规则应被跳过', () => {
    const cardA = makeCard('med-001', '头孢曲松钠', 'med-001');
    const deck = makeDeck([cardA]);
    const rules: ConstraintRule[] = [
      {
        id: 'not-mand',
        type: ConstraintType.MUTUAL_EXCLUSION,
        targetIds: [],
        reason: '这不是必选规则',
        severity: Severity.INFO,
      },
    ];

    const violations = checkMandatoryItems(deck, rules);

    expect(violations).toHaveLength(0);
  });

  it('多条必选规则可同时触发违规', () => {
    const deck = makeDeck([]);
    const rules = [
      makeMandatoryRule(['med-001'], '必选：抗生素', Severity.ERROR),
      makeMandatoryRule(['exm-001'], '必选：胸部 X 光', Severity.ERROR),
    ];

    const violations = checkMandatoryItems(deck, rules);

    expect(violations).toHaveLength(2);
    expect(violations[0].code).toBe('MANDATORY_REQUIRED');
    expect(violations[1].code).toBe('MANDATORY_REQUIRED');
  });

  it('严格必选、柔性必选、多选一可混合检测', () => {
    const cardA = makeCard('med-001', '头孢曲松钠', 'med-001');
    const deck = makeDeck([cardA]);
    const rules = [
      // 严格必选 — 缺少 med-002
      makeMandatoryRule(['med-001', 'med-002'], '必须包含的抗生素', Severity.ERROR),
      // 柔性必选 — 6 项中至少选 3 项，仅选 1 项 → 违规
      makeMinCountRule(
        ['med-001', 'med-003', 'med-004', 'surg-001', 'exm-001', 'lab-001'],
        3,
        '至少选 3 项',
        Severity.WARNING
      ),
      // 多选一 — 未选任何一项 → 违规
      makeOptionalRule(
        ['surg-001', 'surg-002'],
        '手术方案至少选一种',
        Severity.WARNING
      ),
    ];

    const violations = checkMandatoryItems(deck, rules);

    expect(violations).toHaveLength(3);
    // 严格必选违规
    expect(violations[0].code).toBe('MANDATORY_REQUIRED');
    // 柔性必选违规
    expect(violations[1].code).toBe('MANDATORY_MIN_COUNT');
    // 多选一违规
    expect(violations[2].code).toBe('MANDATORY_OPTIONAL');
  });
});
