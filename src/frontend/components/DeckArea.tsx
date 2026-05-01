import React from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Card as CardFace } from './Card';
import type { Deck, Card } from '../../types';
import './DeckArea.css';

// ============================================================
// SortableDeckCard — 构筑区内的可排序卡牌
// ============================================================

interface SortableDeckCardProps {
  card: Card;
  onRemove: (cardId: string) => void;
  highlighted?: boolean;
}

const SortableDeckCard: React.FC<SortableDeckCardProps> = ({ card, onRemove, highlighted }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: `deck-${card.id}`,
    data: { source: 'deck', card },
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
    position: 'relative' as const,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners} className="deck-area__card-wrapper">
      <CardFace card={card} highlighted={highlighted} />
      <button
        className="deck-area__card-remove"
        onClick={(e) => {
          e.stopPropagation();
          onRemove(card.id);
        }}
        title="从卡组移除"
        aria-label={`移除 ${card.name}`}
        type="button"
      >
        ✕
      </button>
    </div>
  );
};

// ============================================================
// DeckInfoEditor — 卡组信息编辑表单
// ============================================================

interface DeckInfoEditorProps {
  name: string;
  diseaseName: string;
  description: string;
  onChange: (info: { name?: string; diseaseName?: string; description?: string }) => void;
}

const DeckInfoEditor: React.FC<DeckInfoEditorProps> = ({
  name,
  diseaseName,
  description,
  onChange,
}) => {
  return (
    <div className="deck-area__info">
      <input
        type="text"
        className="deck-area__info-input deck-area__info-input--name"
        value={name}
        onChange={(e) => onChange({ name: e.target.value })}
        placeholder="卡组名称"
        aria-label="卡组名称"
      />
      <input
        type="text"
        className="deck-area__info-input"
        value={diseaseName}
        onChange={(e) => onChange({ diseaseName: e.target.value })}
        placeholder="关联病种（可选）"
        aria-label="关联病种"
      />
      <textarea
        className="deck-area__info-textarea"
        value={description}
        onChange={(e) => onChange({ description: e.target.value })}
        placeholder="卡组描述（可选）"
        aria-label="卡组描述"
        rows={2}
      />
    </div>
  );
};

// ============================================================
// DeckArea — 主构筑区组件
// ============================================================

interface DeckAreaProps {
  /** 当前卡组，为 null 时显示"未选择"空状态 */
  deck: Deck | null;
  /** 卡组信息变更回调 */
  onUpdateDeckInfo: (info: { name?: string; diseaseName?: string; description?: string }) => void;
  /** 从卡组移除卡牌回调 */
  onRemoveCard: (cardId: string) => void;
  /** 违规高亮卡牌 ID 集合 */
  highlightedCardIds?: Set<string>;
}

const DeckArea: React.FC<DeckAreaProps> = ({ deck, onUpdateDeckInfo, onRemoveCard, highlightedCardIds }) => {
  // 构筑区作为跨容器拖放的目标
  const { setNodeRef, isOver } = useDroppable({ id: 'deck-area' });

  // 无卡组状态
  if (!deck) {
    return (
      <div ref={setNodeRef} className="deck-area deck-area--empty">
        <div className="deck-area__empty-state">
          <div className="deck-area__empty-icon">📋</div>
          <p className="deck-area__empty-title">未选择卡组</p>
          <p className="deck-area__empty-hint">请先创建或选择一个卡组</p>
        </div>
      </div>
    );
  }

  const sortableIds = deck.cards.map((c) => `deck-${c.id}`);
  const totalPrice = deck.cards.reduce((sum, c) => sum + c.price, 0);

  return (
    <div
      ref={setNodeRef}
      className={`deck-area ${isOver ? 'deck-area--drag-over' : ''}`}
    >
      {/* 头部：标题 + 统计 */}
      <div className="deck-area__header">
        <h2 className="deck-area__title">卡组构筑区</h2>
        <div className="deck-area__stats">
          <span>
            卡牌: <strong>{deck.cards.length}</strong>
          </span>
          <span>
            总价: <strong>¥{totalPrice.toLocaleString()}</strong>
          </span>
        </div>
      </div>

      {/* 卡组信息编辑 */}
      <DeckInfoEditor
        name={deck.name}
        diseaseName={deck.diseaseName}
        description={deck.description}
        onChange={onUpdateDeckInfo}
      />

      {/* 拖放区：可排序卡牌网格 */}
      <div
        className={`deck-area__drop-zone ${deck.cards.length === 0 ? 'deck-area__drop-zone--empty' : ''}`}
      >
        <SortableContext items={sortableIds} strategy={rectSortingStrategy}>
          {deck.cards.map((card) => (
            <SortableDeckCard key={card.id} card={card} onRemove={onRemoveCard} highlighted={highlightedCardIds?.has(card.id)} />
          ))}
        </SortableContext>

        {/* 卡组为空时的提示 */}
        {deck.cards.length === 0 && (
          <div className="deck-area__empty-state">
            <div className="deck-area__empty-icon">🎴</div>
            <p className="deck-area__empty-title">卡组为空</p>
            <p className="deck-area__empty-hint">
              从左侧卡牌池拖拽卡牌到此处，或点击卡牌后选择「添加选中」
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default DeckArea;
