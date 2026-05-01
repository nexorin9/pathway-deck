import { Card, ConstraintRule, ConstraintType, Deck, Violation } from '@/types';

// ============================================================
// 必选项目检查器 — 根据路径模板检测卡组是否缺少必须包含的诊疗项目
// ============================================================

/**
 * 检查卡组是否包含所有必选项目（或满足柔性必选规则）。
 *
 * 支持三种必选模式：
 * 1. 严格必选（默认）：targetIds 中所有项目必须在卡组中出现
 * 2. 柔性必选（minCount）：targetIds 中至少 N 项需出现
 * 3. 多选一（isOptional=true）：targetIds 中至少 1 项需出现
 *
 * @param deck  待检查的卡组
 * @param rules 规则列表（仅处理 type = mandatory 的规则）
 * @returns     违规记录数组（无违规时返回空数组）
 */
export function checkMandatoryItems(
  deck: Deck,
  rules: ConstraintRule[]
): Violation[] {
  const violations: Violation[] = [];

  // 建立卡牌 itemId → Card 映射
  const itemIdSet = new Set<string>();
  for (const card of deck.cards) {
    itemIdSet.add(card.itemId);
  }

  // 建立 name 查找映射（用于违规消息中的项目名称）
  const itemMap = new Map<string, Card>();
  for (const card of deck.cards) {
    itemMap.set(card.itemId, card);
  }

  for (const rule of rules) {
    if (rule.type !== ConstraintType.MANDATORY) {
      continue;
    }

    const targetIds = rule.targetIds;

    if (targetIds.length === 0) {
      continue;
    }

    // 从 rule 顶层或 metadata 中读取 minCount / isOptional
    // 兼容 MandatoryRule（顶层字段）和原始 ConstraintRule（metadata 存储）两种传入方式
    const ruleWithMeta = rule as ConstraintRule & { minCount?: number; isOptional?: boolean };
    const meta = rule.metadata as Record<string, unknown> | undefined;
    const isOptional = ruleWithMeta.isOptional === true || meta?.isOptional === true;
    const minCount = ruleWithMeta.minCount ?? (typeof meta?.minCount === 'number' ? meta.minCount as number : undefined);

    // 找出卡组中已包含的目标项目
    const presentItems = targetIds.filter((id) => itemIdSet.has(id));
    const presentCount = presentItems.length;

    if (isOptional) {
      // 多选一模式：至少选 1 项
      if (presentCount === 0) {
        const missingNames = targetIds
          .map((id) => itemMap.get(id)?.name || id)
          .join('」、「');
        violations.push({
          rule,
          cards: [],
          message: `以下项目至少需选一项：「${missingNames}」`,
          severity: rule.severity,
          code: 'MANDATORY_OPTIONAL',
        });
      }
    } else if (minCount !== undefined) {
      // 柔性必选：至少选 N 项
      if (presentCount < minCount) {
        const names = targetIds
          .map((id) => itemMap.get(id)?.name || id)
          .join('」、「');
        violations.push({
          rule,
          cards: [],
          message: `「${names}」至少需选 ${minCount} 项，当前已选 ${presentCount} 项`,
          severity: rule.severity,
          code: 'MANDATORY_MIN_COUNT',
        });
      }
    } else {
      // 严格必选：所有项目必须存在
      const missingIds = targetIds.filter((id) => !itemIdSet.has(id));

      if (missingIds.length > 0) {
        const missingNames = missingIds
          .map((id) => itemMap.get(id)?.name || id)
          .join('」、「');
        violations.push({
          rule,
          cards: [],
          message: `缺少必选项目：「${missingNames}」`,
          severity: rule.severity,
          code: 'MANDATORY_REQUIRED',
        });
      }
    }
  }

  return violations;
}
