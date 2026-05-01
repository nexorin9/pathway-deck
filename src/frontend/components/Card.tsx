import React, { useState } from 'react';
import type { Card as CardType, Violation } from '../../types';

interface CardProps {
  card: CardType;
  violations?: Violation[];
  onClick?: (card: CardType) => void;
  /** 外部控制翻转状态（可选，默认内部状态管理） */
  flipped?: boolean;
  onFlip?: (cardId: string, flipped: boolean) => void;
  /** 是否选中 */
  selected?: boolean;
  /** 是否高亮（从规则面板点击违规项触发） */
  highlighted?: boolean;
}

/** 类型 → 中文标签映射 */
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

/** 严重级别 → 中文标签 */
const severityLabels: Record<string, string> = {
  error: '错误',
  warning: '警告',
  info: '提示',
};

/** 严重级别 → CSS 类名 */
const severityClasses: Record<string, string> = {
  error: 'violation-error',
  warning: 'violation-warning',
  info: 'violation-info',
};

export const Card: React.FC<CardProps> = ({
  card,
  violations,
  onClick,
  flipped: controlledFlipped,
  onFlip,
  selected,
  highlighted,
}) => {
  const [internalFlipped, setInternalFlipped] = useState(false);
  const isFlipped = controlledFlipped ?? internalFlipped;

  const hasViolations = violations !== undefined && violations.length > 0;
  const topViolation = hasViolations ? violations![0] : null;

  const handleClick = () => {
    if (onFlip) {
      onFlip(card.id, !isFlipped);
    } else {
      setInternalFlipped(!isFlipped);
    }
    onClick?.(card);
  };

  const cardClasses = [
    'pathway-card',
    card.color,
    hasViolations ? 'pathway-card--violation' : '',
    selected ? 'pathway-card--selected' : '',
    highlighted ? 'pathway-card--highlighted' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={cardClasses} onClick={handleClick}>
      <div className={`pathway-card__inner ${isFlipped ? 'pathway-card__inner--flipped' : ''}`}>
        {/* 正面 */}
        <div className="pathway-card__face pathway-card__face--front">
          <div className="pathway-card__color-bar" />
          <div className="pathway-card__type-badge">
            {typeLabels[card.type] || card.type}
          </div>
          <div className="pathway-card__name" title={card.description}>
            {card.name}
          </div>
          <div className="pathway-card__footer">
            <span className="pathway-card__price">
              ¥{card.price.toLocaleString()}
            </span>
            <span className="pathway-card__department">{card.department}</span>
          </div>
          {hasViolations && (
            <div className={`pathway-card__violation-badge ${severityClasses[topViolation!.severity] || ''}`}>
              {topViolation!.severity === 'error' ? '✕' : '⚠'}
            </div>
          )}
        </div>

        {/* 背面 */}
        <div className="pathway-card__face pathway-card__face--back">
          <div className="pathway-card__back-header">路径约束</div>
          {hasViolations ? (
            <ul className="pathway-card__violation-list">
              {violations!.map((v, i) => (
                <li
                  key={`${v.code}-${i}`}
                  className={`pathway-card__violation-item ${severityClasses[v.severity] || ''}`}
                >
                  <span className="pathway-card__violation-severity">
                    [{severityLabels[v.severity] || v.severity}]
                  </span>
                  <span className="pathway-card__violation-message">{v.message}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="pathway-card__back-empty">
              <div className="pathway-card__back-empty-icon">✓</div>
              <p>未触发约束</p>
              <p className="pathway-card__back-empty-hint">点击卡牌了解路径约束信息</p>
            </div>
          )}
          <div className="pathway-card__back-footer">
            点击翻回正面
          </div>
        </div>
      </div>
    </div>
  );
};

export default Card;
