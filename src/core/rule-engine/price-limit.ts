import { Card, ConstraintRule, ConstraintType, Deck, Violation } from '@/types';

// ============================================================
// 限价检查器 — 检测卡组总价/分类价格是否超过模板设定的限额
// ============================================================

/**
 * 计算卡组中所有卡牌的总价。
 *
 * @param cards 卡牌列表
 * @returns 总价
 */
export function calculateTotalPrice(cards: Card[]): number {
  return cards.reduce((sum, card) => sum + card.price, 0);
}

/**
 * 按类别计算卡组各分类的总价。
 *
 * @param cards 卡牌列表
 * @returns 类别→总价的映射
 */
export function calculateCategoryPrices(cards: Card[]): Record<string, number> {
  const categoryPrices: Record<string, number> = {};

  for (const card of cards) {
    const group = card.groupName || '未分类';
    categoryPrices[group] = (categoryPrices[group] || 0) + card.price;
  }

  return categoryPrices;
}

/**
 * 计算医保分担后的自付金额。
 *
 * @param totalPrice 总价
 * @param insuranceRatio 医保支付比例（0-1）
 * @returns 医保支付金额和自付金额
 */
export function calculateInsuranceSplit(
  totalPrice: number,
  insuranceRatio: number
): { insurancePay: number; selfPay: number } {
  const clampedRatio = Math.max(0, Math.min(1, insuranceRatio));
  const insurancePay = Math.round(totalPrice * clampedRatio * 100) / 100;
  const selfPay = Math.round((totalPrice - totalPrice * clampedRatio) * 100) / 100;

  return { insurancePay, selfPay };
}

/**
 * 获取卡牌的可读类别标签。
 * 优先从 card.groupName 获取，回退到 card.type。
 */
function getCardCategoryLabel(card: Card): string {
  if (card.groupName && card.groupName !== '未分类') {
    return card.groupName;
  }
  // 根据 type 映射为中文类别名
  const typeToCategory: Record<string, string> = {
    surgery: '手术',
    examination: '检查',
    lab_test: '检验',
    medication: '药品',
    consumable: '耗材',
    treatment: '诊疗',
    nursing: '护理',
    consultation: '会诊',
  };
  return typeToCategory[card.type] || card.type;
}

/**
 * 检查卡组总价是否超过限价规则。
 *
 * 遍历所有 type 为 PRICE_LIMIT 的规则，根据 scope 判断：
 * - 'total'：比较卡组总价与规则 limit
 * - 'category'：比较卡组中指定类别的总价与规则 limit
 *
 * @param deck  待检查的卡组
 * @param rules 规则列表（仅处理 type = price_limit 的规则）
 * @returns     违规记录数组（无违规时返回空数组）
 */
export function checkPriceLimit(
  deck: Deck,
  rules: ConstraintRule[]
): Violation[] {
  const violations: Violation[] = [];

  if (deck.cards.length === 0) {
    return violations;
  }

  for (const rule of rules) {
    if (rule.type !== ConstraintType.PRICE_LIMIT) {
      continue;
    }

    const meta = rule.metadata as Record<string, unknown> | undefined;
    const scope = meta?.scope as string || 'total';
    const limit = (typeof meta?.limit === 'number' ? meta.limit : undefined) ?? 0;
    const category = meta?.category as string | undefined;
    const insuranceRatio = typeof meta?.insuranceRatio === 'number'
      ? meta.insuranceRatio as number
      : undefined;

    if (limit <= 0) {
      continue;
    }

    if (scope === 'total') {
      // ---- 总价检查 ----
      const totalPrice = calculateTotalPrice(deck.cards);
      const effectivePrice = insuranceRatio !== undefined
        ? calculateInsuranceSplit(totalPrice, insuranceRatio).selfPay
        : totalPrice;

      if (effectivePrice > limit) {
        violations.push({
          rule,
          cards: [...deck.cards],
          message: buildTotalPriceViolationMessage(totalPrice, limit, effectivePrice, insuranceRatio),
          severity: rule.severity,
          code: 'PRICE_LIMIT_TOTAL',
        });
      }
    } else if (scope === 'category') {
      // ---- 分类限价检查 ----
      const categoryPrices = calculateCategoryPrices(deck.cards);

      // 确定要检查的分类列表
      const categoriesToCheck = category
        ? [category]
        : Object.keys(categoryPrices);

      for (const cat of categoriesToCheck) {
        const catTotal = categoryPrices[cat] || 0;
        const effectiveCatPrice = insuranceRatio !== undefined
          ? calculateInsuranceSplit(catTotal, insuranceRatio).selfPay
          : catTotal;

        if (effectiveCatPrice > limit) {
          // 找出属于该类别的卡牌
          const catCards = deck.cards.filter(
            (c) => getCardCategoryLabel(c) === cat || c.groupName === cat
          );

          violations.push({
            rule,
            cards: catCards,
            message: buildCategoryPriceViolationMessage(
              cat, catTotal, limit, effectiveCatPrice, insuranceRatio
            ),
            severity: rule.severity,
            code: 'PRICE_LIMIT_CATEGORY',
          });
        }
      }
    }
  }

  return violations;
}

/**
 * 构建总价违规消息。
 */
function buildTotalPriceViolationMessage(
  total: number,
  limit: number,
  effective: number,
  insuranceRatio?: number
): string {
  if (insuranceRatio !== undefined) {
    const { insurancePay, selfPay } = calculateInsuranceSplit(total, insuranceRatio);
    return `卡组总价 ¥${total.toFixed(2)} 超过限价 ¥${limit.toFixed(2)}`
      + `（医保支付 ¥${insurancePay.toFixed(2)}，自付 ¥${selfPay.toFixed(2)}，自付超限价 ¥${effective.toFixed(2)}）`;
  }
  return `卡组总价 ¥${total.toFixed(2)} 超过限价 ¥${limit.toFixed(2)}，超出 ¥${(total - limit).toFixed(2)}`;
}

/**
 * 构建分类限价违规消息。
 */
function buildCategoryPriceViolationMessage(
  category: string,
  total: number,
  limit: number,
  effective: number,
  insuranceRatio?: number
): string {
  if (insuranceRatio !== undefined) {
    const { insurancePay, selfPay } = calculateInsuranceSplit(total, insuranceRatio);
    return `「${category}」类总价 ¥${total.toFixed(2)} 超过限价 ¥${limit.toFixed(2)}`
      + `（医保支付 ¥${insurancePay.toFixed(2)}，自付 ¥${selfPay.toFixed(2)}，自付超限价 ¥${effective.toFixed(2)}）`;
  }
  return `「${category}」类总价 ¥${total.toFixed(2)} 超过限价 ¥${limit.toFixed(2)}，超出 ¥${(total - limit).toFixed(2)}`;
}
