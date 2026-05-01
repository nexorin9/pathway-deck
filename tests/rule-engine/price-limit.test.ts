import { describe, it, expect } from 'vitest';
import {
  checkPriceLimit,
  calculateTotalPrice,
  calculateCategoryPrices,
  calculateInsuranceSplit,
} from '../../src/core/rule-engine/price-limit';
import {
  Card, ConstraintRule, ConstraintType, Deck,
  MedicalItemType, Severity, CardColor,
} from '../../src/types';

// ============================================================
// 限价检查器单元测试
// ============================================================

/** 辅助：创建用于测试的卡牌 */
function makeCard(
  id: string,
  name: string,
  price: number,
  type: MedicalItemType = MedicalItemType.MEDICATION,
  groupName?: string
): Card {
  return {
    id: `card-${id}`,
    itemId: id,
    name,
    type,
    price,
    tags: [],
    department: '测试科',
    groupName: groupName || '药品',
    color: CardColor.MEDICATION,
    description: name,
  };
}

/** 辅助：创建用于测试的卡组 */
function makeDeck(cards: Card[]): Deck {
  const now = new Date().toISOString();
  return {
    id: 'test-deck-price',
    name: '限价测试卡组',
    diseaseName: '测试病种',
    description: '用于限价检查测试的卡组',
    cards,
    createdAt: now,
    updatedAt: now,
  };
}

/** 辅助：创建总价限价规则 */
function makeTotalPriceLimitRule(
  limit: number,
  reason: string,
  severity: Severity = Severity.ERROR,
  insuranceRatio?: number
): ConstraintRule {
  return {
    id: 'price-limit-rule-total',
    type: ConstraintType.PRICE_LIMIT,
    targetIds: [],
    reason,
    severity,
    metadata: {
      scope: 'total',
      limit,
      ...(insuranceRatio !== undefined ? { insuranceRatio } : {}),
    },
  };
}

/** 辅助：创建分类限价规则 */
function makeCategoryPriceLimitRule(
  category: string,
  limit: number,
  reason: string,
  severity: Severity = Severity.WARNING,
  insuranceRatio?: number
): ConstraintRule {
  return {
    id: 'price-limit-rule-cat',
    type: ConstraintType.PRICE_LIMIT,
    targetIds: [],
    reason,
    severity,
    metadata: {
      scope: 'category',
      category,
      limit,
      ...(insuranceRatio !== undefined ? { insuranceRatio } : {}),
    },
  };
}

// ----- 辅助函数测试 -----

describe('calculateTotalPrice', () => {
  it('空数组应返回 0', () => {
    expect(calculateTotalPrice([])).toBe(0);
  });

  it('单张卡牌返回其价格', () => {
    const cards = [makeCard('item-001', '阿莫西林', 50)];
    expect(calculateTotalPrice(cards)).toBe(50);
  });

  it('多张卡牌返回总和', () => {
    const cards = [
      makeCard('item-001', '阿莫西林', 50),
      makeCard('item-002', '头孢曲松钠', 80),
      makeCard('item-003', '奥美拉唑', 30),
    ];
    expect(calculateTotalPrice(cards)).toBe(160);
  });
});

describe('calculateCategoryPrices', () => {
  it('空数组返回空对象', () => {
    expect(calculateCategoryPrices([])).toEqual({});
  });

  it('按 groupName 分类汇总', () => {
    const cards = [
      makeCard('surg-001', '腹腔镜手术', 12000, MedicalItemType.SURGERY, '手术'),
      makeCard('med-001', '阿莫西林', 50, MedicalItemType.MEDICATION, '药品'),
      makeCard('med-002', '头孢曲松钠', 80, MedicalItemType.MEDICATION, '药品'),
      makeCard('exam-001', '胸部CT', 380, MedicalItemType.EXAMINATION, '检查'),
    ];
    const result = calculateCategoryPrices(cards);
    expect(result).toEqual({
      '手术': 12000,
      '药品': 130,
      '检查': 380,
    });
  });
});

describe('calculateInsuranceSplit', () => {
  it('全自付（ratio=0）时医保支付 0', () => {
    const result = calculateInsuranceSplit(1000, 0);
    expect(result.insurancePay).toBe(0);
    expect(result.selfPay).toBe(1000);
  });

  it('全报销（ratio=1）时自付 0', () => {
    const result = calculateInsuranceSplit(1000, 1);
    expect(result.insurancePay).toBe(1000);
    expect(result.selfPay).toBe(0);
  });

  it('70% 报销按比例计算', () => {
    const result = calculateInsuranceSplit(1000, 0.7);
    expect(result.insurancePay).toBe(700);
    expect(result.selfPay).toBe(300);
  });

  it('超出 1 的比例应被钳位到 1', () => {
    const result = calculateInsuranceSplit(1000, 1.5);
    expect(result.insurancePay).toBe(1000);
    expect(result.selfPay).toBe(0);
  });

  it('负数比例应被钳位到 0', () => {
    const result = calculateInsuranceSplit(1000, -0.5);
    expect(result.insurancePay).toBe(0);
    expect(result.selfPay).toBe(1000);
  });
});

// ----- 总价限价检查 -----

describe('checkPriceLimit — 总价限价', () => {
  it('卡组总价未超过限价时不报违规', () => {
    const cards = [
      makeCard('med-001', '阿莫西林', 50),
      makeCard('med-002', '头孢曲松钠', 80),
    ];
    const deck = makeDeck(cards);
    const rules = [makeTotalPriceLimitRule(200, '总价不超过 200 元')];

    const violations = checkPriceLimit(deck, rules);

    expect(violations).toHaveLength(0);
  });

  it('卡组总价超过限价时应报违规', () => {
    const cards = [
      makeCard('surg-001', '腹腔镜手术', 12000),
      makeCard('med-001', '抗生素', 500),
    ];
    const deck = makeDeck(cards);
    const rules = [makeTotalPriceLimitRule(10000, '总价不超过 10000 元')];

    const violations = checkPriceLimit(deck, rules);

    expect(violations).toHaveLength(1);
    expect(violations[0].code).toBe('PRICE_LIMIT_TOTAL');
    expect(violations[0].message).toContain('12500');
    expect(violations[0].message).toContain('10000');
  });

  it('违规消息应包含超出金额', () => {
    const cards = [
      makeCard('med-001', '药品', 5000),
    ];
    const deck = makeDeck(cards);
    const rules = [makeTotalPriceLimitRule(3000, '限价 3000')];

    const violations = checkPriceLimit(deck, rules);

    expect(violations).toHaveLength(1);
    expect(violations[0].message).toContain('超出');
    expect(violations[0].message).toContain('2000');
  });

  it('空卡组不应报违规', () => {
    const deck = makeDeck([]);
    const rules = [makeTotalPriceLimitRule(100, '限价 100')];

    const violations = checkPriceLimit(deck, rules);

    expect(violations).toHaveLength(0);
  });
});

// ----- 分类限价检查 -----

describe('checkPriceLimit — 分类限价', () => {
  it('指定分类总价未超过限价时不报违规', () => {
    const cards = [
      makeCard('med-001', '阿莫西林', 50, MedicalItemType.MEDICATION, '药品'),
      makeCard('med-002', '头孢曲松钠', 80, MedicalItemType.MEDICATION, '药品'),
    ];
    const deck = makeDeck(cards);
    const rules = [makeCategoryPriceLimitRule('药品', 200, '药品总价不超过 200')];

    const violations = checkPriceLimit(deck, rules);

    expect(violations).toHaveLength(0);
  });

  it('指定分类总价超过限价时应报违规', () => {
    const cards = [
      makeCard('med-001', '阿莫西林', 150, MedicalItemType.MEDICATION, '药品'),
      makeCard('med-002', '头孢曲松钠', 200, MedicalItemType.MEDICATION, '药品'),
    ];
    const deck = makeDeck(cards);
    const rules = [makeCategoryPriceLimitRule('药品', 300, '药品总价不超过 300')];

    const violations = checkPriceLimit(deck, rules);

    expect(violations).toHaveLength(1);
    expect(violations[0].code).toBe('PRICE_LIMIT_CATEGORY');
    expect(violations[0].message).toContain('药品');
    expect(violations[0].message).toContain('300');
  });

  it('分类限价违规应包含对应分类的卡牌', () => {
    const cards = [
      makeCard('med-001', '阿莫西林', 200, MedicalItemType.MEDICATION, '药品'),
      makeCard('surg-001', '手术费', 5000, MedicalItemType.SURGERY, '手术'),
    ];
    const deck = makeDeck(cards);
    const rules = [makeCategoryPriceLimitRule('药品', 100, '药品限价 100')];

    const violations = checkPriceLimit(deck, rules);

    expect(violations).toHaveLength(1);
    expect(violations[0].cards).toHaveLength(1);
    expect(violations[0].cards[0].itemId).toBe('med-001');
  });

  it('未指定具体分类时自动检查所有分类', () => {
    const cards = [
      makeCard('med-001', '阿莫西林', 500, MedicalItemType.MEDICATION, '药品'),
      makeCard('surg-001', '手术费', 20000, MedicalItemType.SURGERY, '手术'),
    ];
    const deck = makeDeck(cards);
    // 不指定 category → 自动检测所有分类
    const rules: ConstraintRule[] = [{
      id: 'auto-cat',
      type: ConstraintType.PRICE_LIMIT,
      targetIds: [],
      reason: '分类限价 300',
      severity: Severity.WARNING,
      metadata: { scope: 'category', limit: 300 },
    }];

    const violations = checkPriceLimit(deck, rules);

    expect(violations).toHaveLength(2); // 药品 500>300, 手术 20000>300
  });

  it('卡牌无 groupName 时回退到 type 类别映射', () => {
    const cards = [
      { ...makeCard('med-001', '阿莫西林', 500, MedicalItemType.MEDICATION, ''), groupName: '' },
      { ...makeCard('surg-001', '手术费', 20000, MedicalItemType.SURGERY, ''), groupName: '' },
    ];
    // 修正 empty groupName 为 ''
    cards[0].groupName = '';
    cards[1].groupName = '';
    const deck = makeDeck(cards);
    const rules: ConstraintRule[] = [{
      id: 'type-cat',
      type: ConstraintType.PRICE_LIMIT,
      targetIds: [],
      reason: '分类限价测试',
      severity: Severity.WARNING,
      metadata: { scope: 'category', limit: 1000 },
    }];

    const violations = checkPriceLimit(deck, rules);

    // groupName 为空 → 回退到 typeToCategory → 药品 500<1000 通过, 手术 20000>1000 违规
    expect(violations).toHaveLength(1);
    expect(violations[0].code).toBe('PRICE_LIMIT_CATEGORY');
  });
});

// ----- 医保分担比例计算 -----

describe('checkPriceLimit — 医保分担', () => {
  it('有医保分担时按自付金额判断是否超限价', () => {
    const cards = [
      makeCard('med-001', '进口药品', 10000),
    ];
    const deck = makeDeck(cards);
    // 总价 10000，医保报销 70% → 自付 3000
    // 限价 5000，自付 3000 < 5000 → 通过
    const rules = [makeTotalPriceLimitRule(5000, '限价 5000', Severity.WARNING, 0.7)];

    const violations = checkPriceLimit(deck, rules);

    expect(violations).toHaveLength(0);
  });

  it('分类限价有医保分担时按自付金额判断', () => {
    const cards = [
      makeCard('med-001', '进口药品', 5000, MedicalItemType.MEDICATION, '药品'),
    ];
    const deck = makeDeck(cards);
    // 分类药品总价 5000，医保报销 70% → 自付 1500
    // 限价 2000，自付 1500 < 2000 → 通过
    const rules = [makeCategoryPriceLimitRule('药品', 2000, '药品限价 2000', Severity.WARNING, 0.7)];

    const violations = checkPriceLimit(deck, rules);

    expect(violations).toHaveLength(0);
  });

  it('分类限价有医保分担且自付仍超限价时应报违规', () => {
    const cards = [
      makeCard('med-001', '进口药品', 10000, MedicalItemType.MEDICATION, '药品'),
    ];
    const deck = makeDeck(cards);
    // 分类药品总价 10000，医保报销 60% → 自付 4000
    // 限价 3000，自付 4000 > 3000 → 违规
    const rules = [makeCategoryPriceLimitRule('药品', 3000, '药品限价 3000', Severity.WARNING, 0.6)];

    const violations = checkPriceLimit(deck, rules);

    expect(violations).toHaveLength(1);
    expect(violations[0].code).toBe('PRICE_LIMIT_CATEGORY');
    expect(violations[0].message).toContain('医保支付');
    expect(violations[0].message).toContain('自付');
    expect(violations[0].message).toContain('6000'); // 医保支付
    expect(violations[0].message).toContain('4000'); // 自付
  });

  it('有医保分担但自付仍超限价时应报违规', () => {
    const cards = [
      makeCard('med-001', '进口药品', 20000),
    ];
    const deck = makeDeck(cards);
    // 总价 20000，医保报销 70% → 自付 6000
    // 限价 5000，自付 6000 > 5000 → 违规
    const rules = [makeTotalPriceLimitRule(5000, '限价 5000', Severity.WARNING, 0.7)];

    const violations = checkPriceLimit(deck, rules);

    expect(violations).toHaveLength(1);
    expect(violations[0].message).toContain('医保支付');
    expect(violations[0].message).toContain('自付');
  });

  it('医保分担消息中包含具体支付金额', () => {
    const cards = [
      makeCard('med-001', '药品', 10000),
    ];
    const deck = makeDeck(cards);
    const rules = [makeTotalPriceLimitRule(2000, '限价 2000', Severity.ERROR, 0.6)];

    const violations = checkPriceLimit(deck, rules);

    expect(violations).toHaveLength(1);
    // 10000 * 0.6 = 6000 医保支付，4000 自付
    expect(violations[0].message).toContain('6000');
    expect(violations[0].message).toContain('4000');
  });
});

// ----- 边界与兼容 -----

describe('checkPriceLimit — 边界与兼容', () => {
  it('空规则列表返回空违规', () => {
    const cards = [
      makeCard('med-001', '药品', 10000),
    ];
    const deck = makeDeck(cards);

    const violations = checkPriceLimit(deck, []);

    expect(violations).toHaveLength(0);
  });

  it('非 PRICE_LIMIT 类型的规则应被跳过', () => {
    const cards = [
      makeCard('med-001', '药品', 10000),
    ];
    const deck = makeDeck(cards);
    const rules: ConstraintRule[] = [
      {
        id: 'not-price',
        type: ConstraintType.MUTUAL_EXCLUSION,
        targetIds: [],
        reason: '这不是限价规则',
        severity: Severity.INFO,
      },
    ];

    const violations = checkPriceLimit(deck, rules);

    expect(violations).toHaveLength(0);
  });

  it('limit 为 0 的规则应被跳过', () => {
    const cards = [
      makeCard('med-001', '药品', 100),
    ];
    const deck = makeDeck(cards);
    const rules = [makeTotalPriceLimitRule(0, '零限价')];

    const violations = checkPriceLimit(deck, rules);

    expect(violations).toHaveLength(0);
  });

  it('多条限价规则可同时触发违规', () => {
    const cards = [
      makeCard('med-001', '药品', 500, MedicalItemType.MEDICATION, '药品'),
      makeCard('surg-001', '手术', 20000, MedicalItemType.SURGERY, '手术'),
    ];
    const deck = makeDeck(cards);
    const rules = [
      makeTotalPriceLimitRule(10000, '总价限价 10000'),         // 20500 > 10000 → 违规
      makeCategoryPriceLimitRule('药品', 100, '药品限价 100'),   // 500 > 100 → 违规
    ];

    const violations = checkPriceLimit(deck, rules);

    expect(violations).toHaveLength(2);
    expect(violations[0].code).toBe('PRICE_LIMIT_TOTAL');
    expect(violations[1].code).toBe('PRICE_LIMIT_CATEGORY');
  });

  it('总价正好等于限价时不应报违规', () => {
    const cards = [
      makeCard('med-001', '药品', 100),
      makeCard('med-002', '药品', 200),
    ];
    const deck = makeDeck(cards);
    const rules = [makeTotalPriceLimitRule(300, '限价 300')];

    const violations = checkPriceLimit(deck, rules);

    expect(violations).toHaveLength(0);
  });
});
