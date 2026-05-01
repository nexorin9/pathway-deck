import fs from 'fs';
import path from 'path';
import { Card, ConstraintRule, ConstraintType, Deck, Severity, Violation } from '@/types';

// ============================================================
// 互斥检查器 — 检测卡组中是否存在被定义为互斥的诊疗项目组合
// ============================================================

/**
 * 互斥规则对（简化数据格式）。
 * 适用于 JSON 配置和快速定义：
 *   [itemAId, itemBId, reason, severity?]
 *
 * - itemAId / itemBId：互斥的两个项目 ID（MedicalItem.id）
 * - reason：互斥原因描述（如「同类抗生素重复使用」）
 * - severity：违规级别（默认 error）
 */
export type MutualExclusionPair = [string, string, string, Severity?];

/**
 * 从简化对格式转换为 ConstraintRule[]。
 *
 * 将 itemAId / itemBId 存入 metadata，便于 checkMutualExclusion 检索。
 *
 * @param pairs 简化格式的互斥对数组
 * @returns 可用于规则引擎的 ConstraintRule 数组
 */
export function createMutualExclusionRules(
  pairs: MutualExclusionPair[]
): ConstraintRule[] {
  return pairs.map(([itemAId, itemBId, reason, severity = Severity.ERROR], index) => ({
    id: `me-rule-${index + 1}`,
    type: ConstraintType.MUTUAL_EXCLUSION,
    targetIds: [itemAId, itemBId],
    reason,
    severity,
    metadata: { itemAId, itemBId },
  }));
}

/**
 * 检查卡组中是否存在互斥项目组合。
 *
 * 遍历所有 type 为 MUTUAL_EXCLUSION 的规则，检测卡组是否同时包含
 * 规则指定的两个项目。若同时存在，生成对应违规记录。
 *
 * @param deck  待检查的卡组
 * @param rules 规则列表（仅处理 type = mutual_exclusion 的规则）
 * @returns     违规记录数组（无违规时返回空数组）
 */
export function checkMutualExclusion(
  deck: Deck,
  rules: ConstraintRule[]
): Violation[] {
  const violations: Violation[] = [];

  // 建立卡牌的双索引映射（同时支持 Card.id 与 Card.itemId 查找）
  const cardMap = new Map<string, Card>();
  for (const card of deck.cards) {
    cardMap.set(card.id, card);
    cardMap.set(card.itemId, card);
  }

  for (const rule of rules) {
    if (rule.type !== ConstraintType.MUTUAL_EXCLUSION) {
      continue;
    }

    // 从 metadata 中提取互斥对
    const meta = rule.metadata as { itemAId?: string; itemBId?: string } | undefined;
    let itemAId = meta?.itemAId;
    let itemBId = meta?.itemBId;

    // 兼容：若 metadata 缺失，从 targetIds 推断
    if ((!itemAId || !itemBId) && rule.targetIds.length >= 2) {
      itemAId = rule.targetIds[0];
      itemBId = rule.targetIds[1];
    }

    if (!itemAId || !itemBId) {
      continue;
    }

    const cardA = cardMap.get(itemAId);
    const cardB = cardMap.get(itemBId);

    if (cardA && cardB) {
      violations.push({
        rule,
        cards: [cardA, cardB],
        message: rule.reason
          ? `${rule.reason}（涉及：「${cardA.name}」与「${cardB.name}」）`
          : `互斥冲突：「${cardA.name}」与「${cardB.name}」不能同时使用`,
        severity: rule.severity,
        code: 'MUTUAL_EXCLUSION',
      });
    }
  }

  return violations;
}

/**
 * 从 JSON 文件批量加载互斥规则。
 *
 * 支持两种数据格式（自动识别）：
 * 1. MutualExclusionPair[]（简化对格式）
 * 2. ConstraintRule[]（完整规则对象）
 *
 * @param source JSON 文件路径
 * @returns 加载的 ConstraintRule 数组
 */
export function loadMutualExclusionRules(source: string): ConstraintRule[] {
  const absolutePath = path.resolve(source);
  const raw = fs.readFileSync(absolutePath, 'utf-8');
  const data = JSON.parse(raw);

  if (!Array.isArray(data)) {
    throw new Error('互斥规则文件格式错误：顶层必须为数组');
  }

  if (data.length === 0) {
    return [];
  }

  // 判断格式：若首元素为数组，则为简化对格式
  if (Array.isArray(data[0])) {
    return createMutualExclusionRules(data as MutualExclusionPair[]);
  }

  // 完整规则对象格式
  return data as ConstraintRule[];
}
