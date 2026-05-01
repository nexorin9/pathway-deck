import React, { useState, useEffect, useMemo, useCallback } from 'react';
import type { Card, ConstraintRule, ComplianceResult } from '../../types';
import { fetchTemplateById, fetchCards, checkDeckPreview } from '../api';
import './RuleEditor.css';

// ============================================================
// RuleEditor — 规则查看 & 假设分析编辑弹窗
// 展示当前模板所有规则，支持临时调整限价/必选项目，
// 运行假设分析对比规则修改前后的合规差异。
// ============================================================

/** 约束类型 → 中文分类标签 */
const constraintTypeLabels: Record<string, { label: string; icon: string }> = {
  mutual_exclusion: { label: '互斥规则', icon: '🚫' },
  mandatory: { label: '必选规则', icon: '✓' },
  price_limit: { label: '限价规则', icon: '¥' },
  department_limit: { label: '科室限定', icon: '🏛' },
  diagnosis_match: { label: '诊断匹配', icon: '🔍' },
};

/** 严重级别 → 中文标签 */
const severityLabels: Record<string, string> = {
  error: '错误',
  warning: '警告',
  info: '提示',
};

interface RuleEditorProps {
  /** 当前模板 ID */
  templateId: string;
  /** 当前卡组卡牌（用于假设分析） */
  cards: Card[];
  /** 关联病种 */
  diseaseName?: string;
  /** 原始规则（用于比较） */
  originalRules: ConstraintRule[] | null;
  /** 当前已应用的假设规则 */
  currentModifiedRules: ConstraintRule[] | null;
  /** 应用假设规则回调 */
  onApplyModifiedRules: (rules: ConstraintRule[] | null) => void;
  /** 关闭弹窗 */
  onClose: () => void;
}

/** 单条假设分析差异记录 */
interface DiffItem {
  type: 'added' | 'removed';
  ruleId: string;
  code: string;
  message: string;
}

const RuleEditor: React.FC<RuleEditorProps> = ({
  templateId,
  cards,
  diseaseName,
  originalRules,
  currentModifiedRules,
  onApplyModifiedRules,
  onClose,
}) => {
  // ----- 状态 -----
  const [templateName, setTemplateName] = useState<string>('');
  const [templateDepartment, setTemplateDepartment] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // 可编辑规则副本
  const [rules, setRules] = useState<ConstraintRule[]>([]);
  // 原始规则快照（用于「恢复默认」）
  const [originalSnapshot, setOriginalSnapshot] = useState<ConstraintRule[]>([]);

  // 项目 ID → { name, type } 映射
  const [itemMap, setItemMap] = useState<Map<string, { name: string; type: string }>>(new Map());

  // 假设分析结果
  const [previewResult, setPreviewResult] = useState<{
    original: ComplianceResult;
    modified: ComplianceResult | null;
    diff: DiffItem[];
  } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [hasChanges, setHasChanges] = useState(false);

  // ----- 初始加载 -----
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    Promise.all([
      fetchTemplateById(templateId),
      fetchCards({ pageSize: 200 }),
    ]).then(([templateRes, cardsRes]) => {
      if (cancelled) return;
      const tpl = templateRes.template;
      setTemplateName(tpl.name);
      setTemplateDepartment(tpl.department || '');
      // 优先使用传入的 originalRules，否则使用模板的 rules
      const baseRules = originalRules || tpl.rules;
      setRules(JSON.parse(JSON.stringify(baseRules)));
      setOriginalSnapshot(JSON.parse(JSON.stringify(baseRules)));

      // 构建 ID→名称映射
      const map = new Map<string, { name: string; type: string }>();
      for (const card of cardsRes.items) {
        map.set(card.itemId, { name: card.name, type: card.type });
        map.set(card.id, { name: card.name, type: card.type });
      }
      setItemMap(map);
      setLoading(false);
    }).catch((err) => {
      if (cancelled) return;
      setLoadError(err instanceof Error ? err.message : '加载模板失败');
      setLoading(false);
    });

    return () => { cancelled = true; };
  }, [templateId, originalRules]);

  // ----- 检测是否有变更 -----
  useEffect(() => {
    if (rules.length === 0 || originalSnapshot.length === 0) {
      setHasChanges(false);
      return;
    }
    const changed = JSON.stringify(rules) !== JSON.stringify(originalSnapshot);
    setHasChanges(changed);
    if (!changed) {
      setPreviewResult(null);
    }
  }, [rules, originalSnapshot]);

  // ----- 更新单条规则的 metadata -----
  const updateRuleMetadata = useCallback((ruleId: string, key: string, value: unknown) => {
    setRules((prev) =>
      prev.map((r) =>
        r.id === ruleId
          ? { ...r, metadata: { ...r.metadata, [key]: value } }
          : r
      )
    );
  }, []);

  // ----- 更新必选规则中某项目的选中状态（添加/移除 targetIds）-----
  const toggleMandatoryItem = useCallback((ruleId: string, itemId: string) => {
    setRules((prev) =>
      prev.map((r) => {
        if (r.id !== ruleId) return r;
        const exists = r.targetIds.includes(itemId);
        return {
          ...r,
          targetIds: exists
            ? r.targetIds.filter((id) => id !== itemId)
            : [...r.targetIds, itemId],
        };
      })
    );
  }, []);

  // ----- 恢复默认 -----
  const handleReset = useCallback(() => {
    setRules(JSON.parse(JSON.stringify(originalSnapshot)));
    setPreviewResult(null);
    setPreviewError(null);
    onApplyModifiedRules(null);
  }, [originalSnapshot, onApplyModifiedRules]);

  // ----- 运行假设分析 -----
  const handleRunPreview = useCallback(async () => {
    if (cards.length === 0) return;
    setPreviewLoading(true);
    setPreviewError(null);
    try {
      const result = await checkDeckPreview({
        templateId,
        cards,
        diseaseName: diseaseName || undefined,
        modifiedRules: rules,
      });
      setPreviewResult(result);
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : '假设分析失败');
    } finally {
      setPreviewLoading(false);
    }
  }, [templateId, cards, diseaseName, rules]);

  // ----- 应用假设规则 -----
  const handleApply = useCallback(() => {
    onApplyModifiedRules(rules);
    onClose();
  }, [rules, onApplyModifiedRules, onClose]);

  // ----- 分组规则 -----
  const groupedRules = useMemo(() => {
    const groups: {
      type: string;
      label: string;
      icon: string;
      rules: ConstraintRule[];
    }[] = [];

    const typeOrder = ['mutual_exclusion', 'mandatory', 'price_limit', 'department_limit', 'diagnosis_match'];

    for (const t of typeOrder) {
      const filtered = rules.filter((r) => r.type === t);
      if (filtered.length === 0) continue;
      const info = constraintTypeLabels[t] || { label: t, icon: '📋' };
      groups.push({ type: t, label: info.label, icon: info.icon, rules: filtered });
    }
    return groups;
  }, [rules]);

  // ----- 获取项目名称（从映射或 fallback）-----
  const getItemName = useCallback(
    (id: string): string => {
      const cleanId = id.startsWith('card-') ? id.slice(5) : id;
      return itemMap.get(cleanId)?.name || itemMap.get(id)?.name || id;
    },
    [itemMap]
  );

  // ----- 渲染单条规则描述（只读）-----
  const renderRuleDescription = (rule: ConstraintRule): string => {
    const names = rule.targetIds.map((id) => getItemName(id));
    if (rule.type === 'mutual_exclusion' && names.length >= 2) {
      return `${names[0]} ↔ ${names[1]}：${rule.reason}`;
    }
    if (rule.type === 'mandatory') {
      const meta = rule.metadata as Record<string, unknown> | undefined;
      if (meta?.isOptional) {
        return `（多选一）${names.join(' / ')}：${rule.reason}`;
      }
      return `${names.join('、')}：${rule.reason}`;
    }
    if (rule.type === 'price_limit') {
      const meta = rule.metadata as Record<string, unknown> | undefined;
      const scope = meta?.scope === 'category' ? '分类' : '总价';
      const limit = meta?.limit ?? 0;
      return `${scope}限价 ¥${(limit as number).toLocaleString()}：${rule.reason}`;
    }
    return `${names.join('、')}：${rule.reason}`;
  };

  // ----- 渲染 -----
  if (loading) {
    return (
      <div className="rule-editor-overlay" onClick={onClose}>
        <div className="rule-editor" onClick={(e) => e.stopPropagation()}>
          <div className="rule-editor__loading">正在加载规则…</div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="rule-editor-overlay" onClick={onClose}>
        <div className="rule-editor" onClick={(e) => e.stopPropagation()}>
          <div className="rule-editor__error">
            <p>加载失败：{loadError}</p>
            <button className="rule-editor__btn rule-editor__btn--secondary" onClick={onClose}>
              关闭
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rule-editor-overlay" onClick={onClose}>
      <div
        className="rule-editor"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="规则编辑与假设分析"
      >
        {/* ---- 头部 ---- */}
        <div className="rule-editor__header">
          <div className="rule-editor__header-info">
            <h2 className="rule-editor__title">📋 规则编辑 & 假设分析</h2>
            <span className="rule-editor__template-badge">{templateName}</span>
            {templateDepartment && (
              <span className="rule-editor__dept-badge">{templateDepartment}</span>
            )}
          </div>
          <button className="rule-editor__close-btn" onClick={onClose} aria-label="关闭">
            ✕
          </button>
        </div>

        {/* ---- 假设规则提示条 ---- */}
        {currentModifiedRules && (
          <div className="rule-editor__active-hint">
            ⚡ 当前正在使用假设规则。合规检查将基于修改后的规则运行。
          </div>
        )}

        {/* ---- 规则列表 ---- */}
        <div className="rule-editor__body">
          {groupedRules.length === 0 ? (
            <div className="rule-editor__empty">
              <p>该模板暂无规则定义。</p>
            </div>
          ) : (
            groupedRules.map((group) => (
              <section key={group.type} className="rule-editor__group">
                <h3 className="rule-editor__group-title">
                  <span className="rule-editor__group-icon">{group.icon}</span>
                  {group.label}
                  <span className="rule-editor__group-count">{group.rules.length}</span>
                </h3>

                {group.type === 'mutual_exclusion' && (
                  <div className="rule-editor__group-note">
                    互斥规则为只读，不可编辑。如需调整，可切换模板。
                  </div>
                )}

                <div className="rule-editor__rules">
                  {group.rules.map((rule) => (
                    <div key={rule.id} className={`rule-editor__rule rule-editor__rule--${rule.type}`}>
                      {/* 规则头部：ID + 严重级别 */}
                      <div className="rule-editor__rule-header">
                        <code className="rule-editor__rule-id">{rule.id}</code>
                        <span className={`rule-editor__severity-tag rule-editor__severity--${rule.severity}`}>
                          {severityLabels[rule.severity] || rule.severity}
                        </span>
                      </div>

                      {/* 规则描述 */}
                      <p className="rule-editor__rule-desc">{renderRuleDescription(rule)}</p>

                      {/* 不同类型的编辑控件 */}
                      {rule.type === 'price_limit' && (
                        <div className="rule-editor__edit-row">
                          <label className="rule-editor__edit-label">
                            限价金额（元）：
                          </label>
                          <input
                            type="number"
                            className="rule-editor__number-input"
                            value={(rule.metadata?.limit as number) ?? 0}
                            min={0}
                            step={100}
                            onChange={(e) => {
                              const val = parseInt(e.target.value, 10);
                              updateRuleMetadata(rule.id, 'limit', isNaN(val) ? 0 : val);
                            }}
                          />
                          <span className="rule-editor__edit-hint">
                            原值：¥{((originalSnapshot.find((r) => r.id === rule.id)?.metadata as Record<string, unknown>)?.limit as number)?.toLocaleString() ?? 0}
                          </span>
                        </div>
                      )}

                      {rule.type === 'price_limit' && (
                        <div className="rule-editor__edit-row">
                          <label className="rule-editor__edit-label">
                            医保支付比例（0–1）：
                          </label>
                          <input
                            type="number"
                            className="rule-editor__number-input rule-editor__number-input--short"
                            value={(rule.metadata?.insuranceRatio as number) ?? ''}
                            min={0}
                            max={1}
                            step={0.05}
                            placeholder="无"
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              updateRuleMetadata(rule.id, 'insuranceRatio', isNaN(val) ? undefined : val);
                            }}
                          />
                          <span className="rule-editor__edit-hint">留空=不计算医保分担</span>
                        </div>
                      )}

                      {rule.type === 'mandatory' && (
                        <div className="rule-editor__mandatory-items">
                          {rule.targetIds.map((itemId) => (
                            <label key={itemId} className="rule-editor__mandatory-item">
                              <input
                                type="checkbox"
                                className="rule-editor__checkbox"
                                checked={true}
                                onChange={() => {
                                  // 取消勾选 = 从 targetIds 中移除（降低要求）
                                  toggleMandatoryItem(rule.id, itemId);
                                }}
                              />
                              <span className="rule-editor__item-name">{getItemName(itemId)}</span>
                              <span className="rule-editor__item-hint">移除选择可降低为可选</span>
                            </label>
                          ))}
                          {/* 显示当前不在 targetIds 中但曾被必选的项目（显示为可选选项） */}
                          {originalSnapshot
                            .find((r) => r.id === rule.id)
                            ?.targetIds.filter((id) => !rule.targetIds.includes(id))
                            .map((itemId) => (
                              <label key={`restore-${itemId}`} className="rule-editor__mandatory-item rule-editor__mandatory-item--restored">
                                <input
                                  type="checkbox"
                                  className="rule-editor__checkbox"
                                  checked={false}
                                  onChange={() => {
                                    toggleMandatoryItem(rule.id, itemId);
                                  }}
                                />
                                <span className="rule-editor__item-name">{getItemName(itemId)}</span>
                                <span className="rule-editor__item-hint">重新设为必选</span>
                              </label>
                            ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>

        {/* ---- 假设分析结果 ---- */}
        {previewResult && (
          <div className="rule-editor__preview">
            <h3 className="rule-editor__preview-title">
              📊 假设分析结果
              <span className="rule-editor__preview-subtitle">
                基于当前 {cards.length} 张卡牌的规则对比
              </span>
            </h3>
            <div className="rule-editor__preview-summary">
              <div className="rule-editor__preview-stat">
                <span className="rule-editor__preview-stat-label">基准违规</span>
                <span className={`rule-editor__preview-stat-value ${previewResult.original.passed ? 'rule-editor__preview--pass' : 'rule-editor__preview--fail'}`}>
                  {previewResult.original.summary.totalViolations}
                </span>
              </div>
              <div className="rule-editor__preview-arrow">→</div>
              <div className="rule-editor__preview-stat">
                <span className="rule-editor__preview-stat-label">假设违规</span>
                <span className={`rule-editor__preview-stat-value ${previewResult.modified?.passed ? 'rule-editor__preview--pass' : 'rule-editor__preview--fail'}`}>
                  {previewResult.modified?.summary.totalViolations ?? '-'}
                </span>
              </div>
            </div>
            {previewResult.diff.length > 0 && (
              <div className="rule-editor__diff-list">
                {previewResult.diff.map((d, i) => (
                  <div
                    key={`${d.type}-${d.ruleId}-${i}`}
                    className={`rule-editor__diff-item rule-editor__diff-item--${d.type}`}
                  >
                    <span className="rule-editor__diff-badge">
                      {d.type === 'added' ? '新增' : '消除'}
                    </span>
                    <span className="rule-editor__diff-message">{d.message}</span>
                    <code className="rule-editor__diff-code">{d.code}</code>
                  </div>
                ))}
              </div>
            )}
            {previewResult.diff.length === 0 && (
              <p className="rule-editor__diff-empty">规则修改未产生差异，违规状态不变。</p>
            )}
          </div>
        )}

        {previewLoading && (
          <div className="rule-editor__preview rule-editor__preview--loading">
            <div className="rule-editor__loading-spinner" />
            <p>正在运行假设分析…</p>
          </div>
        )}

        {previewError && (
          <div className="rule-editor__preview rule-editor__preview--error">
            <p>假设分析失败：{previewError}</p>
          </div>
        )}

        {/* ---- 底部操作栏 ---- */}
        <div className="rule-editor__footer">
          <div className="rule-editor__footer-left">
            <button
              className="rule-editor__btn rule-editor__btn--secondary"
              onClick={handleReset}
              disabled={!hasChanges}
              title="恢复为模板原始规则"
            >
              🔄 恢复默认
            </button>
          </div>
          <div className="rule-editor__footer-right">
            <button
              className="rule-editor__btn rule-editor__btn--secondary"
              onClick={onClose}
            >
              取消
            </button>
            <button
              className="rule-editor__btn rule-editor__btn--preview"
              onClick={handleRunPreview}
              disabled={cards.length === 0 || !hasChanges || previewLoading}
              title={cards.length === 0 ? '卡组为空，无法运行假设分析' : '运行假设分析对比前后差异'}
            >
              {previewLoading ? '分析中…' : '🔍 运行假设分析'}
            </button>
            <button
              className="rule-editor__btn rule-editor__btn--primary"
              onClick={handleApply}
              disabled={!hasChanges}
              title="将当前修改的规则应用到合规检查"
            >
              ✅ 应用假设规则
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RuleEditor;
