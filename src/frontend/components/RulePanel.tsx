import React, { useState, useMemo } from 'react';
import type { ComplianceResult, Violation } from '../../types';
import './RulePanel.css';

// ============================================================
// RulePanel — 规则检查结果面板
// 展示合规检查结果、违规列表、违规高亮和交互
// ============================================================

interface RulePanelProps {
  /** 合规检查结果（null 表示尚未检查） */
  result: ComplianceResult | null;
  /** 正在检查中 */
  loading: boolean;
  /** 错误信息 */
  error: string | null;
  /** 已选模板名称 */
  templateName: string | null;
  /** 卡组卡牌数量 */
  cardCount: number;
  /** 点击违规项时高亮涉及卡牌 */
  onHighlightCards?: (cardIds: string[]) => void;
  /** 清除高亮 */
  onClearHighlight?: () => void;
  /** 重新检查回调 */
  onRecheck?: () => void;
}

/** 严重级别 → 中文标签 */
const severityLabels: Record<string, string> = {
  error: '错误',
  warning: '警告',
  info: '提示',
};

/** 严重级别 → CSS 类名 */
const severityClasses: Record<string, string> = {
  error: 'rule-panel__severity--error',
  warning: 'rule-panel__severity--warning',
  info: 'rule-panel__severity--info',
};

/** 严重级别排序权重 */
const severityOrder: Record<string, number> = {
  error: 0,
  warning: 1,
  info: 2,
};

const RulePanel: React.FC<RulePanelProps> = ({
  result,
  loading,
  error,
  templateName,
  cardCount,
  onHighlightCards,
  onClearHighlight,
  onRecheck,
}) => {
  // 当前选中的违规索引（高亮该违规的涉及卡牌）
  const [activeViolationIndex, setActiveViolationIndex] = useState<number | null>(null);

  // 按 severity 分组排序后的违规列表
  const groupedViolations = useMemo(() => {
    if (!result || result.violations.length === 0) return [];

    const sorted = [...result.violations].sort(
      (a, b) => (severityOrder[a.severity] ?? 99) - (severityOrder[b.severity] ?? 99)
    );

    const groups: { severity: string; label: string; violations: Violation[] }[] = [];

    for (const sev of ['error', 'warning', 'info']) {
      const filtered = sorted.filter((v) => v.severity === sev);
      if (filtered.length > 0) {
        groups.push({ severity: sev, label: severityLabels[sev] || sev, violations: filtered });
      }
    }

    return groups;
  }, [result]);

  // 处理违规项点击：高亮涉及卡牌或取消高亮
  const handleViolationClick = (index: number, violation: Violation) => {
    if (activeViolationIndex === index) {
      setActiveViolationIndex(null);
      onClearHighlight?.();
    } else {
      setActiveViolationIndex(index);
      const cardIds = violation.cards.map((c) => c.id);
      onHighlightCards?.(cardIds);
    }
  };

  // 渲染状态内容
  const renderContent = () => {
    // 加载状态
    if (loading) {
      return (
        <div className="rule-panel__status rule-panel__status--loading">
          <div className="rule-panel__loading-spinner" />
          <p className="rule-panel__status-text">正在检查合规…</p>
        </div>
      );
    }

    // 错误状态
    if (error) {
      return (
        <div className="rule-panel__status rule-panel__status--error">
          <div className="rule-panel__status-icon">⚠</div>
          <p className="rule-panel__status-text">{error}</p>
          {onRecheck && (
            <button className="rule-panel__recheck-btn" onClick={onRecheck}>
              重新检查
            </button>
          )}
        </div>
      );
    }

    // 无结果（尚未检查）
    if (!result) {
      return (
        <div className="rule-panel__status rule-panel__status--idle">
          <div className="rule-panel__status-icon">🔍</div>
          <p className="rule-panel__status-title">尚未检查</p>
          <p className="rule-panel__status-hint">
            {cardCount > 0
              ? '卡牌已就绪，等待检查…'
              : templateName
                ? '卡组中暂无卡牌，添加卡牌后将自动检查'
                : '请选择模板并添加卡牌以开始合规检查'}
          </p>
        </div>
      );
    }

    // 合规通过
    if (result.passed) {
      return (
        <div className="rule-panel__status rule-panel__status--passed">
          <div className="rule-panel__passed-icon">✓</div>
          <div className="rule-panel__passed-info">
            <p className="rule-panel__status-title">合规检查通过</p>
            <p className="rule-panel__status-hint">
              卡组符合路径规范，未发现错误级别的违规
              {result.summary.totalViolations > 0 &&
                `（${result.summary.warnings} 项警告，${result.summary.infos} 项提示）`}
            </p>
          </div>
        </div>
      );
    }

    // 合规不通过 — 显示违规列表
    return (
      <div className="rule-panel__violations">
        <div className="rule-panel__fail-banner">
          <span className="rule-panel__fail-icon">✕</span>
          <span>
            发现 <strong>{result.summary.totalViolations}</strong> 项违规
            （{result.summary.errors} 错误，{result.summary.warnings} 警告，{result.summary.infos} 提示）
          </span>
        </div>

        <div className="rule-panel__violation-groups">
          {groupedViolations.map((group) => (
            <div key={group.severity} className="rule-panel__group">
              <div className={`rule-panel__group-header ${severityClasses[group.severity] || ''}`}>
                <span className="rule-panel__group-label">{group.label}</span>
                <span className="rule-panel__group-count">{group.violations.length}</span>
              </div>
              <ul className="rule-panel__group-list">
                {group.violations.map((violation, idx) => {
                  const globalIdx = groupedViolations
                    .slice(0, groupedViolations.indexOf(group))
                    .reduce((sum, g) => sum + g.violations.length, 0) + idx;
                  const isActive = activeViolationIndex === globalIdx;

                  return (
                    <li
                      key={`${violation.code}-${idx}`}
                      className={`rule-panel__violation-item ${isActive ? 'rule-panel__violation-item--active' : ''} ${severityClasses[violation.severity] || ''}`}
                      onClick={() => handleViolationClick(globalIdx, violation)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleViolationClick(globalIdx, violation);
                        }
                      }}
                      aria-label={`违规：${violation.message}，涉及 ${violation.cards.length} 张卡牌`}
                    >
                      <div className="rule-panel__violation-severity">
                        [{severityLabels[violation.severity] || violation.severity}]
                      </div>
                      <div className="rule-panel__violation-body">
                        <p className="rule-panel__violation-message">{violation.message}</p>
                        {violation.cards.length > 0 && (
                          <div className="rule-panel__violation-cards">
                            {violation.cards.map((c) => (
                              <span key={c.id} className="rule-panel__violation-card-tag">
                                {c.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="rule-panel__violation-hint">
                        {isActive ? '点击取消高亮' : '点击高亮'}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="rule-panel">
      <div className="rule-panel__header">
        <h2 className="rule-panel__heading">
          合规检查
          {templateName && <span className="rule-panel__template-badge">{templateName}</span>}
        </h2>
        <div className="rule-panel__summary">
          {result && (
            <>
              <span className={`rule-panel__summary-item ${result.passed ? 'rule-panel__summary-item--pass' : 'rule-panel__summary-item--fail'}`}>
                {result.passed ? '通过' : '未通过'}
              </span>
              <span className="rule-panel__summary-item">
                违规 <strong>{result.summary.totalViolations}</strong>
              </span>
              <span className="rule-panel__summary-item rule-panel__summary-item--errors">
                错误 <strong>{result.summary.errors}</strong>
              </span>
              <span className="rule-panel__summary-item rule-panel__summary-item--warnings">
                警告 <strong>{result.summary.warnings}</strong>
              </span>
            </>
          )}
          {!result && !loading && (
            <span className="rule-panel__summary-item rule-panel__summary-item--idle">待检查</span>
          )}
          {loading && (
            <span className="rule-panel__summary-item rule-panel__summary-item--loading">检查中…</span>
          )}
        </div>
      </div>
      <div className="rule-panel__content">
        {renderContent()}
      </div>
    </div>
  );
};

export default RulePanel;
