import React, { useState, useCallback } from 'react';
import { fetchTemplateById } from '../api';
import type { TemplateInfo, Template } from '../../types';
import './TemplateSelector.css';

// ============================================================
// TemplateDetailModal — 模板详情弹窗
// ============================================================

interface TemplateDetailModalProps {
  template: Template | null;
  loading: boolean;
  onClose: () => void;
  onApply: (templateId: string) => void;
}

const TemplateDetailModal: React.FC<TemplateDetailModalProps> = ({
  template,
  loading,
  onClose,
  onApply,
}) => {
  // Esc 键关闭
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (template) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [template, onClose]);

  if (!template && !loading) return null;

  return (
    <div className="template-modal__overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="模板详情">
      <div className="template-modal" onClick={(e) => e.stopPropagation()}>
        {/* 加载态 */}
        {loading && (
          <div className="template-modal__loading">
            <div className="template-modal__loading-spinner" />
            <p>正在加载模板详情…</p>
          </div>
        )}

        {/* 内容 */}
        {template && !loading && (
          <>
            <div className="template-modal__header">
              <div>
                <h2 className="template-modal__title">{template.name}</h2>
                <p className="template-modal__disease">{template.diseaseName}</p>
              </div>
              <button
                className="template-modal__close"
                onClick={onClose}
                aria-label="关闭弹窗"
                type="button"
              >
                ✕
              </button>
            </div>

            <div className="template-modal__body">
              {/* 基本信息 */}
              <div className="template-modal__section">
                <h3 className="template-modal__section-title">基本信息</h3>
                <div className="template-modal__meta-grid">
                  <div className="template-modal__meta-item">
                    <span className="template-modal__meta-label">关联病种</span>
                    <span className="template-modal__meta-value">{template.diseaseName}</span>
                  </div>
                  <div className="template-modal__meta-item">
                    <span className="template-modal__meta-label">关联科室</span>
                    <span className="template-modal__meta-value">{template.department || '—'}</span>
                  </div>
                  <div className="template-modal__meta-item">
                    <span className="template-modal__meta-label">费用上限</span>
                    <span className="template-modal__meta-value">¥{(template.priceLimit ?? 0).toLocaleString()}</span>
                  </div>
                  <div className="template-modal__meta-item">
                    <span className="template-modal__meta-label">必选项目</span>
                    <span className="template-modal__meta-value">{template.requiredItemIds?.length ?? 0} 项</span>
                  </div>
                  <div className="template-modal__meta-item">
                    <span className="template-modal__meta-label">可选项目</span>
                    <span className="template-modal__meta-value">{template.optionalItemIds?.length ?? 0} 项</span>
                  </div>
                  <div className="template-modal__meta-item">
                    <span className="template-modal__meta-label">约束规则</span>
                    <span className="template-modal__meta-value">{template.rules?.length ?? 0} 条</span>
                  </div>
                </div>
                {template.description && (
                  <p className="template-modal__desc">{template.description}</p>
                )}
              </div>

              {/* 约束规则列表 */}
              <div className="template-modal__section">
                <h3 className="template-modal__section-title">
                  约束规则
                  <span className="template-modal__section-badge">{template.rules?.length || 0}</span>
                </h3>
                {template.rules && template.rules.length > 0 ? (
                  <div className="template-modal__rule-list">
                    {template.rules.map((rule) => (
                      <div key={rule.id} className={`template-modal__rule template-modal__rule--${rule.severity}`}>
                        <div className="template-modal__rule-header">
                          <span className={`template-modal__rule-badge template-modal__rule-badge--${rule.severity}`}>
                            {rule.severity === 'error' ? '错误' : rule.severity === 'warning' ? '警告' : '提示'}
                          </span>
                          <span className="template-modal__rule-type">
                            {rule.type === 'mutual_exclusion' ? '互斥' :
                             rule.type === 'mandatory' ? '必选' :
                             rule.type === 'price_limit' ? '限价' :
                             rule.type === 'department_limit' ? '科室限定' :
                             rule.type === 'diagnosis_match' ? '诊断匹配' : rule.type}
                          </span>
                        </div>
                        <p className="template-modal__rule-reason">{rule.reason}</p>
                        <p className="template-modal__rule-targets">
                          涉及项目数：{rule.targetIds?.length || 0}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="template-modal__empty">暂无约束规则</p>
                )}
              </div>

              {/* 互斥组合 */}
              {template.forbiddenCombos && template.forbiddenCombos.length > 0 && (
                <div className="template-modal__section">
                  <h3 className="template-modal__section-title">
                    互斥组合
                    <span className="template-modal__section-badge">{template.forbiddenCombos.length}</span>
                  </h3>
                  <div className="template-modal__combo-list">
                    {template.forbiddenCombos.map((combo, idx) => (
                      <div key={idx} className="template-modal__combo">
                        <span className="template-modal__combo-icon">🚫</span>
                        <span>{combo.join(' + ')}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="template-modal__footer">
              <button className="template-modal__btn template-modal__btn--secondary" onClick={onClose} type="button">
                关闭
              </button>
              <button
                className="template-modal__btn template-modal__btn--primary"
                onClick={() => onApply(template.id)}
                type="button"
              >
                应用此模板
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

// ============================================================
// TemplateCard — 单张模板卡片
// ============================================================

interface TemplateCardProps {
  template: TemplateInfo;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onViewDetail: (id: string) => void;
  onApply: (id: string) => void;
  applying: boolean;
}

const TemplateCard: React.FC<TemplateCardProps> = ({
  template,
  isSelected,
  onSelect,
  onViewDetail,
  onApply,
  applying,
}) => {
  return (
    <div
      className={`template-card ${isSelected ? 'template-card--selected' : ''}`}
      onClick={() => onSelect(template.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter') onSelect(template.id); }}
      aria-selected={isSelected}
      aria-label={`模板：${template.name}`}
    >
      <div className="template-card__header">
        <h3 className="template-card__name">{template.name}</h3>
        <span className="template-card__disease">{template.diseaseName}</span>
      </div>

      <div className="template-card__stats">
        <div className="template-card__stat">
          <span className="template-card__stat-label">科室</span>
          <span className="template-card__stat-value">{template.department || '—'}</span>
        </div>
        <div className="template-card__stat">
          <span className="template-card__stat-label">必选项目</span>
          <span className="template-card__stat-value">{template.requiredCount} 项</span>
        </div>
        <div className="template-card__stat">
          <span className="template-card__stat-label">规则数</span>
          <span className="template-card__stat-value">{template.ruleCount} 条</span>
        </div>
        <div className="template-card__stat">
          <span className="template-card__stat-label">限价</span>
          <span className="template-card__stat-value template-card__stat-value--price">
            ¥{(template.priceLimit ?? 0).toLocaleString()}
          </span>
        </div>
      </div>

      <div className="template-card__actions">
        <button
          className="template-card__btn template-card__btn--detail"
          onClick={(e) => { e.stopPropagation(); onViewDetail(template.id); }}
          type="button"
          aria-label={`查看 ${template.name} 详情`}
        >
          查看详情
        </button>
        <button
          className="template-card__btn template-card__btn--apply"
          onClick={(e) => { e.stopPropagation(); onApply(template.id); }}
          disabled={applying}
          type="button"
        >
          {applying ? '正在应用…' : '应用模板'}
        </button>
      </div>
    </div>
  );
};

// ============================================================
// TemplateSelector — 模板选择器（主组件）
// ============================================================

interface TemplateSelectorProps {
  templates: TemplateInfo[];
  selectedTemplateId: string;
  onSelectTemplate: (templateId: string) => void;
  onApplyTemplate: (templateId: string) => Promise<void>;
  loading?: boolean;
}

const TemplateSelector: React.FC<TemplateSelectorProps> = ({
  templates,
  selectedTemplateId,
  onSelectTemplate,
  onApplyTemplate,
  loading = false,
}) => {
  // 模板详情弹窗
  const [detailTemplate, setDetailTemplate] = useState<Template | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  // 正在应用多个中仅跟踪一个状态
  const [applyingId, setApplyingId] = useState<string | null>(null);

  // 打开详情弹窗
  const handleViewDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    setDetailError(null);
    try {
      const data = await fetchTemplateById(id);
      setDetailTemplate(data.template);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : '加载模板详情失败');
    } finally {
      setDetailLoading(false);
    }
  }, []);

  // 关闭详情弹窗
  const handleCloseDetail = useCallback(() => {
    setDetailTemplate(null);
    setDetailError(null);
  }, []);

  // 从弹窗应用模板
  const handleApplyFromModal = useCallback(
    async (templateId: string) => {
      setApplyingId(templateId);
      try {
        await onApplyTemplate(templateId);
        handleCloseDetail();
      } finally {
        setApplyingId(null);
      }
    },
    [onApplyTemplate, handleCloseDetail]
  );

  // 从卡片直接应用模板
  const handleApplyFromCard = useCallback(
    async (templateId: string) => {
      setApplyingId(templateId);
      try {
        await onApplyTemplate(templateId);
      } finally {
        setApplyingId(null);
      }
    },
    [onApplyTemplate]
  );

  return (
    <div className="template-selector">
      <div className="template-selector__header">
        <h2 className="template-selector__title">临床路径模板</h2>
        <span className="template-selector__count">{templates.length} 个模板</span>
      </div>

      {/* 加载态 */}
      {loading && (
        <div className="template-selector__loading">
          <div className="template-selector__loading-spinner" />
          <p>正在加载模板列表…</p>
        </div>
      )}

      {/* 空状态 */}
      {!loading && templates.length === 0 && (
        <div className="template-selector__empty">
          <div className="template-selector__empty-icon">📋</div>
          <p className="template-selector__empty-title">暂无可用模板</p>
          <p className="template-selector__empty-hint">请联系管理员添加预置路径模板</p>
        </div>
      )}

      {/* 模板卡片列表 */}
      {!loading && templates.length > 0 && (
        <div className="template-selector__list" role="list" aria-label="模板列表">
          {templates.map((t) => (
            <TemplateCard
              key={t.id}
              template={t}
              isSelected={t.id === selectedTemplateId}
              onSelect={onSelectTemplate}
              onViewDetail={handleViewDetail}
              onApply={handleApplyFromCard}
              applying={applyingId === t.id}
            />
          ))}
        </div>
      )}

      {/* 详情弹窗 */}
      {detailError && !detailLoading && (
        <div className="template-modal__overlay" onClick={handleCloseDetail}>
          <div className="template-modal" onClick={(e) => e.stopPropagation()}>
            <div className="template-modal__error">
              <p>加载失败：{detailError}</p>
              <button
                className="template-modal__btn template-modal__btn--primary"
                onClick={handleCloseDetail}
                type="button"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}

      <TemplateDetailModal
        template={detailTemplate}
        loading={detailLoading}
        onClose={handleCloseDetail}
        onApply={handleApplyFromModal}
      />
    </div>
  );
};

export default TemplateSelector;
