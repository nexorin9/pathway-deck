import { Card, ConstraintRule, ConstraintType, Deck, Violation } from '@/types';

// ============================================================
// 诊断匹配检查器 — 检测卡组中的项目是否与病种诊断相符
// ============================================================

/**
 * 检查卡组中的诊疗项目是否与病种诊断匹配。
 *
 * 通过规则 metadata.mode 控制检查方式：
 * - 'allow'（默认）：将 targetIds 视为「该诊断允许的所有项目」，
 *   卡组中在允许列表之外的项目被标记为「非路径推荐」。
 *   适用于：检测是否添加了路径外的非相关项目。
 * - 'disallow'：将 targetIds 视为「该诊断不推荐的项目」，
 *   卡组中匹配目标 ID 的项目被标记为「不推荐项目」。
 *   适用于：特定诊断下明确不适宜的项目（如肾功能不全患者避免使用
 *   某些药物）。
 *
 * @param deck  待检查的卡组
 * @param rules 规则列表（仅处理 type = diagnosis_match 的规则）
 * @returns     违规记录数组（无违规时返回空数组）
 */
export function checkDiagnosisMatch(
  deck: Deck,
  rules: ConstraintRule[]
): Violation[] {
  const violations: Violation[] = [];

  if (deck.cards.length === 0) return violations;

  // 构建卡牌 itemId → Card 映射
  const cardByItemId = new Map<string, Card>();
  for (const card of deck.cards) {
    cardByItemId.set(card.itemId, card);
  }

  // 构建卡组全部 itemId 集合
  const deckItemIds = new Set(deck.cards.map((c) => c.itemId));

  for (const rule of rules) {
    if (rule.type !== ConstraintType.DIAGNOSIS_MATCH) continue;

    const targetIds = rule.targetIds;
    if (targetIds.length === 0) continue;

    const meta = rule.metadata as Record<string, unknown> | undefined;
    const mode = (meta?.mode as string) || 'allow';

    if (mode === 'disallow') {
      // ---- 模式：不推荐项目检查 ----
      // 遍历 targetIds，检测哪些在卡组中出现
      const matchedIds = targetIds.filter((id) => deckItemIds.has(id));
      if (matchedIds.length > 0) {
        const matchedCards = matchedIds
          .map((id) => cardByItemId.get(id))
          .filter((c): c is Card => c !== undefined);

        violations.push({
          rule,
          cards: matchedCards,
          message: buildDisallowMessage(matchedCards, rule),
          severity: rule.severity,
          code: 'DIAGNOSIS_MATCH_DISALLOW',
        });
      }
    } else {
      // ---- 模式：允许项目检查（默认） ----
      // 将 targetIds 视为「允许列表」，找出卡组中不在列表内的项目
      const targetIdSet = new Set(targetIds);
      const externalCards = deck.cards.filter(
        (c) => !targetIdSet.has(c.itemId)
      );

      if (externalCards.length > 0) {
        violations.push({
          rule,
          cards: externalCards,
          message: buildAllowMessage(externalCards, rule),
          severity: rule.severity,
          code: 'DIAGNOSIS_MATCH_EXTERNAL',
        });
      }
    }
  }

  return violations;
}

/**
 * 构建 allow 模式违规消息：「非路径推荐项目」提示。
 */
function buildAllowMessage(cards: Card[], rule: ConstraintRule): string {
  const cardNames = cards.map((c) => `「${c.name}」`).join('、');
  return `卡组包含非路径推荐项目：${cardNames}（${rule.reason}）`;
}

/**
 * 构建 disallow 模式违规消息：「不推荐项目」提示。
 */
function buildDisallowMessage(cards: Card[], rule: ConstraintRule): string {
  const cardNames = cards.map((c) => `「${c.name}」`).join('、');
  return `卡组包含不推荐项目：${cardNames}（${rule.reason}）`;
}
