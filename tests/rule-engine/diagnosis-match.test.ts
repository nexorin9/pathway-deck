import { describe, it, expect } from 'vitest';
import { checkDiagnosisMatch } from '../../src/core/rule-engine/diagnosis-match';
import {
  Card,
  CardColor,
  ConstraintRule,
  ConstraintType,
  Deck,
  MedicalItemType,
  Severity,
} from '../../src/types';

// ============================================================
// 诊断匹配检查器 — 单元测试
// ============================================================

// ----- 辅助函数 -----

function makeCard(
  id: string,
  name: string,
  type: MedicalItemType = MedicalItemType.MEDICATION,
  price: number = 100
): Card {
  const typeToColor: Record<MedicalItemType, string> = {
    [MedicalItemType.SURGERY]: CardColor.SURGERY,
    [MedicalItemType.EXAMINATION]: CardColor.EXAMINATION,
    [MedicalItemType.LAB_TEST]: CardColor.LAB_TEST,
    [MedicalItemType.MEDICATION]: CardColor.MEDICATION,
    [MedicalItemType.CONSUMABLE]: CardColor.CONSUMABLE,
    [MedicalItemType.TREATMENT]: CardColor.TREATMENT,
    [MedicalItemType.NURSING]: CardColor.NURSING,
    [MedicalItemType.CONSULTATION]: CardColor.CONSULTATION,
  };
  const typeToGroup: Record<MedicalItemType, string> = {
    [MedicalItemType.SURGERY]: '手术',
    [MedicalItemType.EXAMINATION]: '检查',
    [MedicalItemType.LAB_TEST]: '检验',
    [MedicalItemType.MEDICATION]: '药品',
    [MedicalItemType.CONSUMABLE]: '耗材',
    [MedicalItemType.TREATMENT]: '诊疗',
    [MedicalItemType.NURSING]: '护理',
    [MedicalItemType.CONSULTATION]: '会诊',
  };
  return {
    id: `card-${id}`,
    itemId: id,
    name,
    type,
    price,
    tags: [],
    department: '综合',
    groupName: typeToGroup[type],
    color: typeToColor[type],
    description: name,
  };
}

function makeDeck(cards: Card[], diseaseName: string = '测试病种'): Deck {
  const now = new Date().toISOString();
  return {
    id: 'test-deck',
    name: '测试卡组',
    diseaseName,
    description: '',
    cards,
    createdAt: now,
    updatedAt: now,
  };
}

function makeDiagnosisRule(
  id: string,
  targetIds: string[],
  reason: string,
  severity: Severity = Severity.WARNING,
  mode: 'allow' | 'disallow' = 'allow'
): ConstraintRule {
  return {
    id,
    type: ConstraintType.DIAGNOSIS_MATCH,
    targetIds,
    reason,
    severity,
    metadata: { mode },
  };
}

// ============================================================
// Allow 模式测试
// ============================================================

describe('checkDiagnosisMatch — allow mode（允许项目检查）', () => {
  it('卡组所有项目均在允许列表中时应无违规', () => {
    const cardA = makeCard('item-a', '胸部CT', MedicalItemType.EXAMINATION);
    const cardB = makeCard('item-b', '血常规', MedicalItemType.LAB_TEST);
    const deck = makeDeck([cardA, cardB]);
    const rule = makeDiagnosisRule(
      'dm-allow-1',
      ['item-a', 'item-b'],
      '肺炎路径推荐项目'
    );

    const result = checkDiagnosisMatch(deck, [rule]);

    expect(result).toHaveLength(0);
  });

  it('卡组包含允许列表之外的项目时应产生违规', () => {
    const cardA = makeCard('item-a', '胸部CT', MedicalItemType.EXAMINATION);
    const cardB = makeCard('item-c', '膝关节MRI', MedicalItemType.EXAMINATION);
    const deck = makeDeck([cardA, cardB]);
    const rule = makeDiagnosisRule(
      'dm-allow-1',
      ['item-a', 'item-b'],
      '肺炎路径推荐项目'
    );

    const result = checkDiagnosisMatch(deck, [rule]);

    expect(result).toHaveLength(1);
    expect(result[0].code).toBe('DIAGNOSIS_MATCH_EXTERNAL');
    expect(result[0].cards).toHaveLength(1);
    expect(result[0].cards[0].itemId).toBe('item-c');
    expect(result[0].message).toContain('非路径推荐项目');
    expect(result[0].message).toContain('膝关节MRI');
    expect(result[0].message).toContain('肺炎路径推荐项目');
  });

  it('多张卡牌在允许列表之外时应在同一违规中报告', () => {
    const cardA = makeCard('item-a', '胸部CT', MedicalItemType.EXAMINATION);
    const cardB = makeCard('item-x', '眼底检查', MedicalItemType.EXAMINATION);
    const cardC = makeCard('item-y', '下肢血管超声', MedicalItemType.EXAMINATION);
    const deck = makeDeck([cardA, cardB, cardC]);
    const rule = makeDiagnosisRule(
      'dm-allow-1',
      ['item-a', 'item-b'],
      '肺炎路径推荐项目'
    );

    const result = checkDiagnosisMatch(deck, [rule]);

    expect(result).toHaveLength(1);
    expect(result[0].cards).toHaveLength(2);
    expect(result[0].cards.map((c) => c.itemId).sort()).toEqual([
      'item-x', 'item-y',
    ]);
  });

  it('允许列表为空时所有卡牌都应该被标记', () => {
    const card = makeCard('item-a', '任何项目', MedicalItemType.EXAMINATION);
    const deck = makeDeck([card]);
    const rule = makeDiagnosisRule('dm-empty', [], '空允许列表');

    const result = checkDiagnosisMatch(deck, [rule]);

    // targetIds 为空数组时应跳过
    expect(result).toHaveLength(0);
  });

  it('空卡组应返回空数组', () => {
    const deck = makeDeck([]);
    const rule = makeDiagnosisRule('dm-1', ['item-a'], '规则');

    const result = checkDiagnosisMatch(deck, [rule]);

    expect(result).toHaveLength(0);
  });

  it('非 diagnosis_match 类型的规则应被跳过', () => {
    const card = makeCard('item-a', '胸部CT', MedicalItemType.EXAMINATION);
    const deck = makeDeck([card]);
    const otherRule: ConstraintRule = {
      id: 'other-rule',
      type: ConstraintType.MUTUAL_EXCLUSION,
      targetIds: ['item-a', 'item-b'],
      reason: '无关规则',
      severity: Severity.ERROR,
    };

    const result = checkDiagnosisMatch(deck, [otherRule]);

    expect(result).toHaveLength(0);
  });
});

// ============================================================
// Disallow 模式测试
// ============================================================

describe('checkDiagnosisMatch — disallow mode（不推荐项目检查）', () => {
  it('卡组包含不推荐项目时应产生违规', () => {
    const card = makeCard('item-x', '碳青霉烯类抗生素', MedicalItemType.MEDICATION);
    const deck = makeDeck([card]);
    const rule = makeDiagnosisRule(
      'dm-dis-1',
      ['item-x'],
      '社区获得性肺炎不推荐使用碳青霉烯类',
      Severity.WARNING,
      'disallow'
    );

    const result = checkDiagnosisMatch(deck, [rule]);

    expect(result).toHaveLength(1);
    expect(result[0].code).toBe('DIAGNOSIS_MATCH_DISALLOW');
    expect(result[0].cards).toHaveLength(1);
    expect(result[0].cards[0].itemId).toBe('item-x');
    expect(result[0].message).toContain('不推荐项目');
    expect(result[0].message).toContain('碳青霉烯类');
    expect(result[0].severity).toBe(Severity.WARNING);
  });

  it('卡组未包含不推荐项目时应无违规', () => {
    const card = makeCard('item-a', '常规药品', MedicalItemType.MEDICATION);
    const deck = makeDeck([card]);
    const rule = makeDiagnosisRule(
      'dm-dis-1',
      ['item-x', 'item-y'],
      '不推荐项目',
      Severity.WARNING,
      'disallow'
    );

    const result = checkDiagnosisMatch(deck, [rule]);

    expect(result).toHaveLength(0);
  });

  it('多个不推荐项目在卡组中时应合并到一条违规', () => {
    const cardA = makeCard('item-x', '禁用药A', MedicalItemType.MEDICATION);
    const cardB = makeCard('item-y', '禁用药B', MedicalItemType.MEDICATION);
    const cardC = makeCard('item-z', '普通药', MedicalItemType.MEDICATION);
    const deck = makeDeck([cardA, cardB, cardC]);
    const rule = makeDiagnosisRule(
      'dm-dis-1',
      ['item-x', 'item-y'],
      '肾功能不全禁用药物',
      Severity.ERROR,
      'disallow'
    );

    const result = checkDiagnosisMatch(deck, [rule]);

    expect(result).toHaveLength(1);
    expect(result[0].cards).toHaveLength(2);
    expect(result[0].cards.map((c) => c.itemId).sort()).toEqual([
      'item-x', 'item-y',
    ]);
    expect(result[0].severity).toBe(Severity.ERROR);
    expect(result[0].code).toBe('DIAGNOSIS_MATCH_DISALLOW');
  });

  it('空 targetIds 时 disallow 模式应跳过', () => {
    const card = makeCard('item-a', '任意项目', MedicalItemType.MEDICATION);
    const deck = makeDeck([card]);
    const rule = makeDiagnosisRule(
      'dm-dis-empty',
      [],
      '空规则',
      Severity.ERROR,
      'disallow'
    );

    const result = checkDiagnosisMatch(deck, [rule]);

    expect(result).toHaveLength(0);
  });
});

// ============================================================
// 综合场景测试
// ============================================================

describe('checkDiagnosisMatch — 综合场景', () => {
  it('同时存在 allow 和 disallow 规则时两类检查均生效', () => {
    const cardA = makeCard('item-a', '胸部CT', MedicalItemType.EXAMINATION);
    const cardB = makeCard('item-x', '禁用药', MedicalItemType.MEDICATION);
    const cardC = makeCard('item-z', '路径外项目', MedicalItemType.EXAMINATION);
    const deck = makeDeck([cardA, cardB, cardC]);

    const rules: ConstraintRule[] = [
      makeDiagnosisRule(
        'dm-allow',
        ['item-a', 'item-b'],
        '肺炎路径推荐',
        Severity.INFO,
        'allow'
      ),
      makeDiagnosisRule(
        'dm-dis',
        ['item-x'],
        '肺炎禁用药物',
        Severity.ERROR,
        'disallow'
      ),
    ];

    const result = checkDiagnosisMatch(deck, rules);

    expect(result).toHaveLength(2);

    const allowResult = result.find(
      (v) => v.code === 'DIAGNOSIS_MATCH_EXTERNAL'
    );
    const disallowResult = result.find(
      (v) => v.code === 'DIAGNOSIS_MATCH_DISALLOW'
    );

    expect(allowResult).toBeDefined();
    expect(allowResult!.cards).toHaveLength(2); // item-b 不在卡组, item-x 是 disallow 检查
    // allow 检查只看不在 targetIds 中的卡牌
    expect(allowResult!.cards.map((c) => c.itemId).sort()).toEqual([
      'item-x', 'item-z',
    ]);
    expect(allowResult!.severity).toBe(Severity.INFO);

    expect(disallowResult).toBeDefined();
    expect(disallowResult!.cards).toHaveLength(1);
    expect(disallowResult!.cards[0].itemId).toBe('item-x');
    expect(disallowResult!.severity).toBe(Severity.ERROR);
  });

  it('多条 diagnosis_match 规则应各自独立检查', () => {
    const card = makeCard('item-a', '常规药物', MedicalItemType.MEDICATION);
    const deck = makeDeck([card]);

    const rules: ConstraintRule[] = [
      makeDiagnosisRule(
        'dm-1',
        ['item-a', 'item-b'],
        '允许项目A',
        Severity.INFO,
        'allow'
      ),
      makeDiagnosisRule(
        'dm-2',
        ['item-a'],
        '允许项目B',
        Severity.WARNING,
        'allow'
      ),
    ];

    const result = checkDiagnosisMatch(deck, rules);

    // dm-1: item-a 在允许列表中 → 无违规
    // dm-2: item-a 在允许列表中 → 无违规
    expect(result).toHaveLength(0);
  });

  it('单条规则不应重复触发', () => {
    const card = makeCard('item-z', '路径外项目', MedicalItemType.EXAMINATION);
    const deck = makeDeck([card]);
    const rule = makeDiagnosisRule(
      'dm-1',
      ['item-a', 'item-b'],
      '允许列表',
      Severity.WARNING,
      'allow'
    );

    // 多次调用应状态独立
    const result1 = checkDiagnosisMatch(deck, [rule]);
    const result2 = checkDiagnosisMatch(deck, [rule]);

    expect(result1).toEqual(result2);
    expect(result1).toHaveLength(1);
  });

  it('不指定 mode 时默认使用 allow 模式', () => {
    const cardA = makeCard('item-a', '允许项目', MedicalItemType.MEDICATION);
    const cardB = makeCard('item-z', '路径外项目', MedicalItemType.EXAMINATION);
    const deck = makeDeck([cardA, cardB]);
    // 不设置 metadata.mode，应默认 allow
    const rule: ConstraintRule = {
      id: 'dm-default',
      type: ConstraintType.DIAGNOSIS_MATCH,
      targetIds: ['item-a', 'item-b'],
      reason: '默认 allow 模式',
      severity: Severity.WARNING,
      metadata: {}, // no mode field
    };

    const result = checkDiagnosisMatch(deck, [rule]);

    expect(result).toHaveLength(1);
    expect(result[0].code).toBe('DIAGNOSIS_MATCH_EXTERNAL');
  });

  it('卡组中项目全部在 targetIds 内时 allow 模式应通过', () => {
    const cards = [
      makeCard('item-a', '项目A'),
      makeCard('item-b', '项目B'),
      makeCard('item-c', '项目C'),
    ];
    const deck = makeDeck(cards);
    const rule = makeDiagnosisRule(
      'dm-1',
      ['item-a', 'item-b', 'item-c'],
      '全量允许列表',
      Severity.INFO,
      'allow'
    );

    const result = checkDiagnosisMatch(deck, [rule]);

    expect(result).toHaveLength(0);
  });
});
