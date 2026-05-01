import { checkDiagnosisMatch } from './diagnosis-match';
import { checkMutualExclusion } from './mutual-exclusion';
import { checkMandatoryItems } from './mandatory-check';
import { checkPriceLimit, calculateTotalPrice } from './price-limit';
import {
  ComplianceResult,
  ComplianceSummary,
  Deck,
  Severity,
  Template,
  Violation,
} from '@/types';

// ============================================================
// 规则引擎协调器 — 整合互斥/必选/限价检查器，排序与去重
// ============================================================

/** 严重级别排序映射（数值越小越优先） */
const SEVERITY_ORDER: Record<Severity, number> = {
  [Severity.ERROR]: 0,
  [Severity.WARNING]: 1,
  [Severity.INFO]: 2,
};

/**
 * 按 severity 排序违规记录：error → warning → info。
 * 同级按 code 字母序保持稳定。
 */
export function sortViolations(violations: Violation[]): Violation[] {
  return [...violations].sort((a, b) => {
    const orderDiff = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    if (orderDiff !== 0) return orderDiff;
    // 同级按 code 字母序
    if (a.code < b.code) return -1;
    if (a.code > b.code) return 1;
    return 0;
  });
}

/**
 * 对同类违规去重合并。
 *
 * 去重规则：同一 rule.id + violation.code 且涉及相同卡牌 ID 集合，
 * 视为重复违规，仅保留第一条。
 */
export function deduplicateViolations(violations: Violation[]): Violation[] {
  const seen = new Set<string>();

  return violations.filter((v) => {
    const cardIds = v.cards.map((c) => c.id).sort().join(',');
    const key = `${v.rule.id}:${v.code}:${cardIds}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * 规则引擎协调器。
 *
 * 组合互斥/必选/限价三个检查器，对卡组运行完整合规检查，
 * 输出排序、去重后的合规检查结果。
 */
export class ComplianceChecker {
  /**
   * 对指定卡组运行完整合规检查。
   *
   * @param deck     待检查的卡组
   * @param template 临床路径模板（含所有约束规则）
   * @returns        合规检查结果（含违规列表与摘要）
   */
  check(deck: Deck, template: Template): ComplianceResult {
    // Step 1: 运行所有检查器
    const allViolations: Violation[] = [
      ...checkMutualExclusion(deck, template.rules),
      ...checkMandatoryItems(deck, template.rules),
      ...checkPriceLimit(deck, template.rules),
      ...checkDiagnosisMatch(deck, template.rules),
    ];

    // Step 2: 去重
    const deduplicated = deduplicateViolations(allViolations);

    // Step 3: 排序
    const sorted = sortViolations(deduplicated);

    // Step 4: 计算摘要
    const uniqueViolatedRuleIds = new Set(
      sorted.map((v) => v.rule.id)
    );
    const totalChecks = template.rules.length;
    const passedChecks = totalChecks - uniqueViolatedRuleIds.size;

    const summary: ComplianceSummary = {
      totalViolations: sorted.length,
      errors: sorted.filter((v) => v.severity === Severity.ERROR).length,
      warnings: sorted.filter((v) => v.severity === Severity.WARNING).length,
      infos: sorted.filter((v) => v.severity === Severity.INFO).length,
      totalPrice: calculateTotalPrice(deck.cards),
      cardCount: deck.cards.length,
      passedChecks,
      totalChecks,
    };

    return {
      // 存在 ERROR 级别的违规则检查不通过
      passed: summary.errors === 0,
      violations: sorted,
      summary,
    };
  }
}
