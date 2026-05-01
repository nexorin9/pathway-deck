import React, { useMemo, useCallback } from 'react';
import type { Deck, Card, ComplianceResult, Violation } from '../../types';
import './ComplianceReport.css';

// ============================================================
// ComplianceReport — 合规检查报告视图
// 全屏/弹窗形式展示卡组合规报告，支持打印和 PDF 导出
// ============================================================

interface ComplianceReportProps {
  /** 当前卡组 */
  deck: Deck;
  /** 合规检查结果 */
  result: ComplianceResult;
  /** 关联模板名称 */
  templateName: string | null;
  /** 关闭报告回调 */
  onClose: () => void;
}

/** 严重级别排序权重 */
const severityOrder: Record<string, number> = {
  error: 0,
  warning: 1,
  info: 2,
};

/** 严重级别 → 中文标签 */
const severityLabels: Record<string, string> = {
  error: '错误',
  warning: '警告',
  info: '提示',
};

/** 类型 → 中文标签 */
const typeLabels: Record<string, string> = {
  surgery: '手术',
  examination: '检查',
  lab_test: '检验',
  medication: '药品',
  consumable: '耗材',
  treatment: '诊疗',
  nursing: '护理',
  consultation: '会诊',
};

/** 类型 → CSS 类名 */
const typeClasses: Record<string, string> = {
  surgery: 'report-type--surgery',
  examination: 'report-type--examination',
  lab_test: 'report-type--lab',
  medication: 'report-type--medication',
  consumable: 'report-type--consumable',
  treatment: 'report-type--treatment',
  nursing: 'report-type--nursing',
  consultation: 'report-type--consultation',
};

const ComplianceReport: React.FC<ComplianceReportProps> = ({
  deck,
  result,
  templateName,
  onClose,
}) => {
  // 按 severity 分组的违规列表
  const groupedViolations = useMemo(() => {
    if (result.violations.length === 0) return [];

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

  // 按类型分组的卡牌列表（为每张卡牌收集违规信息）
  const groupedCards = useMemo(() => {
    const typeOrder = ['surgery', 'examination', 'lab_test', 'medication', 'consumable', 'treatment', 'nursing', 'consultation'];

    // 为每张卡牌建立违规索引
    const cardViolations = new Map<string, Violation[]>();
    for (const v of result.violations) {
      for (const c of v.cards) {
        const existing = cardViolations.get(c.id) || [];
        existing.push(v);
        cardViolations.set(c.id, existing);
      }
    }

    const groups: {
      type: string;
      label: string;
      cards: { card: Card; violations: Violation[] }[];
      subtotal: number;
    }[] = [];

    for (const t of typeOrder) {
      const typeCards = deck.cards.filter((c) => c.type === t);
      if (typeCards.length === 0) continue;

      const subtotal = typeCards.reduce((sum, c) => sum + c.price, 0);
      groups.push({
        type: t,
        label: typeLabels[t] || t,
        cards: typeCards.map((c) => ({
          card: c,
          violations: cardViolations.get(c.id) || [],
        })),
        subtotal,
      });
    }

    return groups;
  }, [deck.cards, result.violations]);

  // 总价
  const totalPrice = useMemo(
    () => deck.cards.reduce((sum, c) => sum + c.price, 0),
    [deck.cards]
  );

  // 生成时间
  const generatedAt = useMemo(() => new Date().toLocaleString('zh-CN'), []);

  // 打印
  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  const statusLabel = result.passed ? '通过' : '未通过';
  const statusClass = result.passed ? 'report-status--pass' : 'report-status--fail';

  return (
    <div className="compliance-report-overlay" onClick={onClose}>
      <div
        className="compliance-report"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="合规检查报告"
      >
        {/* ---- 操作栏（仅在屏幕上显示） ---- */}
        <div className="compliance-report__actions noprint">
          <div className="compliance-report__actions-left">
            <h2 className="compliance-report__actions-title">合规检查报告</h2>
          </div>
          <div className="compliance-report__actions-right">
            <button className="compliance-report__print-btn" onClick={handlePrint}>
              🖨 打印报告
            </button>
            <button className="compliance-report__close-btn" onClick={onClose}>
              ✕ 关闭
            </button>
          </div>
        </div>

        {/* ---- 报告正文 ---- */}
        <div className="compliance-report__body">
          {/* ===== 报告标题 ===== */}
          <header className="compliance-report__header">
            <h1 className="compliance-report__title">临床路径合规检查报告</h1>
            <div className="compliance-report__meta">
              <span className="compliance-report__meta-item">
                报告生成时间：{generatedAt}
              </span>
              {templateName && (
                <span className="compliance-report__meta-item">
                  参考模板：{templateName}
                </span>
              )}
              {result.hypothetical && (
                <span className="compliance-report__hyp-badge">
                  假设规则模式
                </span>
              )}
            </div>
          </header>

          {/* ===== 卡组概览 ===== */}
          <section className="compliance-report__section">
            <h3 className="compliance-report__section-title">一、卡组概览</h3>
            <table className="compliance-report__table">
              <tbody>
                <tr>
                  <td className="compliance-report__table-label">卡组名称</td>
                  <td className="compliance-report__table-value">{deck.name}</td>
                </tr>
                <tr>
                  <td className="compliance-report__table-label">关联病种</td>
                  <td className="compliance-report__table-value">
                    {deck.diseaseName || '未指定'}
                  </td>
                </tr>
                <tr>
                  <td className="compliance-report__table-label">卡牌数量</td>
                  <td className="compliance-report__table-value">
                    {deck.cards.length} 项
                  </td>
                </tr>
                <tr>
                  <td className="compliance-report__table-label">总金额</td>
                  <td className="compliance-report__table-value">
                    ¥{totalPrice.toLocaleString()}
                  </td>
                </tr>
                <tr>
                  <td className="compliance-report__table-label">合规状态</td>
                  <td className="compliance-report__table-value">
                    <span className={`report-status ${statusClass}`}>
                      {statusLabel}
                    </span>
                  </td>
                </tr>
                <tr>
                  <td className="compliance-report__table-label">违规统计</td>
                  <td className="compliance-report__table-value">
                    {result.summary.totalViolations > 0
                      ? `${result.summary.totalViolations} 项（错误 ${result.summary.errors}，警告 ${result.summary.warnings}，提示 ${result.summary.infos}）`
                      : '无违规'}
                  </td>
                </tr>
              </tbody>
            </table>
          </section>

          {/* ===== 违规详情 ===== */}
          <section className="compliance-report__section">
            <h3 className="compliance-report__section-title">
              二、违规详情
              {result.violations.length === 0 && (
                <span className="compliance-report__none-hint">（无违规）</span>
              )}
            </h3>

            {groupedViolations.length > 0 ? (
              <div className="compliance-report__violations">
                {groupedViolations.map((group) => (
                  <div key={group.severity} className="compliance-report__violation-group">
                    <h4 className={`compliance-report__violation-group-title report-severity--${group.severity}`}>
                      {group.label}（{group.violations.length} 项）
                    </h4>
                    <table className="compliance-report__violation-table">
                      <thead>
                        <tr>
                          <th className="compliance-report__th-severity">级别</th>
                          <th className="compliance-report__th-code">代码</th>
                          <th className="compliance-report__th-message">违规说明</th>
                          <th className="compliance-report__th-cards">涉及项目</th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.violations.map((v, idx) => (
                          <tr key={`${v.code}-${idx}`} className={`compliance-report__violation-row report-severity--${v.severity}`}>
                            <td className="compliance-report__td-severity">
                              <span className={`compliance-report__severity-tag report-severity--${v.severity}`}>
                                {severityLabels[v.severity] || v.severity}
                              </span>
                            </td>
                            <td className="compliance-report__td-code">
                              <code>{v.code}</code>
                            </td>
                            <td className="compliance-report__td-message">
                              {v.message}
                              {v.rule && (
                                <div className="compliance-report__rule-type">
                                  规则类型：{v.rule.type}
                                </div>
                              )}
                            </td>
                            <td className="compliance-report__td-cards">
                              {v.cards.length > 0 ? (
                                <div className="compliance-report__card-tags">
                                  {v.cards.map((c) => (
                                    <span key={c.id} className="compliance-report__card-tag">
                                      {c.name}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="compliance-report__none-hint">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            ) : (
              <div className="compliance-report__empty-violations">
                <div className="compliance-report__empty-icon">✓</div>
                <p>卡组符合路径规范，未发现任何违规</p>
              </div>
            )}
          </section>

          {/* ===== 卡牌清单 ===== */}
          <section className="compliance-report__section">
            <h3 className="compliance-report__section-title">
              三、卡牌清单
              {deck.cards.length === 0 && (
                <span className="compliance-report__none-hint">（空卡组）</span>
              )}
            </h3>

            {groupedCards.length > 0 ? (
              <div className="compliance-report__card-groups">
                {groupedCards.map((group) => (
                  <div key={group.type} className="compliance-report__card-group">
                    <h4 className={`compliance-report__card-group-title ${typeClasses[group.type] || ''}`}>
                      <span className="compliance-report__card-group-label">
                        {group.label}
                      </span>
                      <span className="compliance-report__card-group-count">
                        {group.cards.length} 项
                      </span>
                      <span className="compliance-report__card-group-subtotal">
                        小计：¥{group.subtotal.toLocaleString()}
                      </span>
                    </h4>
                    <table className="compliance-report__card-table">
                      <thead>
                        <tr>
                          <th className="compliance-report__th-name">项目名称</th>
                          <th className="compliance-report__th-price">价格</th>
                          <th className="compliance-report__th-dept">科室</th>
                          <th className="compliance-report__th-violations">违规</th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.cards.map(({ card, violations: cardVios }) => (
                          <tr
                            key={card.id}
                            className={`compliance-report__card-row ${cardVios.length > 0 ? 'compliance-report__card-row--violation' : ''}`}
                          >
                            <td className="compliance-report__td-name">
                              <span className="compliance-report__card-name">{card.name}</span>
                              {card.description && (
                                <span className="compliance-report__card-desc">{card.description}</span>
                              )}
                            </td>
                            <td className="compliance-report__td-price">
                              ¥{card.price.toLocaleString()}
                            </td>
                            <td className="compliance-report__td-dept">
                              {card.department}
                            </td>
                            <td className="compliance-report__td-card-violations">
                              {cardVios.length > 0 ? (
                                <div className="compliance-report__card-vio-tags">
                                  {cardVios.map((v, i) => (
                                    <span
                                      key={`${v.code}-${i}`}
                                      className={`compliance-report__card-vio-tag report-severity--${v.severity}`}
                                    >
                                      {severityLabels[v.severity]}: {v.message.slice(0, 30)}
                                      {v.message.length > 30 ? '…' : ''}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="compliance-report__none-hint">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            ) : (
              <div className="compliance-report__empty-violations">
                <p>卡组中暂无卡牌</p>
              </div>
            )}
          </section>

          {/* ===== 费用汇总 ===== */}
          <section className="compliance-report__section">
            <h3 className="compliance-report__section-title">四、费用汇总</h3>
            <table className="compliance-report__table">
              <tbody>
                <tr>
                  <td className="compliance-report__table-label">卡牌总数</td>
                  <td className="compliance-report__table-value">
                    {deck.cards.length} 项
                  </td>
                </tr>
                {groupedCards.map((g) => (
                  <tr key={g.type}>
                    <td className="compliance-report__table-label">
                      {g.label}费用
                    </td>
                    <td className="compliance-report__table-value">
                      ¥{g.subtotal.toLocaleString()}（{g.cards.length} 项）
                    </td>
                  </tr>
                ))}
                <tr className="compliance-report__total-row">
                  <td className="compliance-report__table-label">合计</td>
                  <td className="compliance-report__table-value">
                    <strong>¥{totalPrice.toLocaleString()}</strong>
                    {result.summary.totalPrice > 0 && (
                      <span className="compliance-report__price-note">
                        （系统计算：¥{result.summary.totalPrice.toLocaleString()}）
                      </span>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </section>

          {/* ===== 页脚 ===== */}
          <footer className="compliance-report__footer">
            <p>本报告由 Pathway-Deck 临床路径卡牌构筑器自动生成，仅供培训参考，不构成临床决策依据。</p>
            <p className="compliance-report__footer-date">生成时间：{generatedAt}</p>
          </footer>
        </div>
      </div>
    </div>
  );
};

export default ComplianceReport;
