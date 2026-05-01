import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { Card as CardFace } from './Card';
import { fetchCards } from '../api';
import type { Card } from '../../types';
import './CardPool.css';

// ============================================================
// DraggableCard — 使卡牌可拖拽的包裹组件
// ============================================================

interface DraggableCardProps {
  card: Card;
  onClick?: (card: Card) => void;
  selected: boolean;
}

const DraggableCard: React.FC<DraggableCardProps> = ({ card, onClick, selected }) => {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `pool-${card.id}`,
    data: { source: 'pool', card },
  });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      style={{
        opacity: isDragging ? 0.4 : 1,
        touchAction: 'none',
      }}
    >
      <CardFace card={card} onClick={onClick} selected={selected} />
    </div>
  );
};

// ----- 类型标签映射（与 Card.tsx 保持一致） -----
const TYPE_LABELS: Record<string, string> = {
  surgery: '手术',
  examination: '检查',
  lab_test: '检验',
  medication: '药品',
  consumable: '耗材',
  treatment: '诊疗',
  nursing: '护理',
  consultation: '会诊',
};

// 卡牌池可用的类型列表（用于分类选项卡）
const CARD_TYPES = ['surgery', 'examination', 'lab_test', 'medication', 'consumable', 'treatment', 'nursing', 'consultation'];

interface FilterState {
  keyword: string;
  type: string;          // '' = 全部
  department: string;    // '' = 全部
  priceMin: string;      // 空 = 不限
  priceMax: string;      // 空 = 不限
}

interface CardPoolProps {
  /** 已选卡牌 ID 集合 */
  selectedCardIds?: Set<string>;
  /** 卡牌选择/取消选择回调 */
  onSelectCard?: (card: Card) => void;
  /** 最大可选数量（默认不限） */
  maxSelect?: number;
  /** 额外 CSS 类名 */
  className?: string;
}

const CardPool: React.FC<CardPoolProps> = ({
  selectedCardIds = new Set(),
  onSelectCard,
  maxSelect,
  className,
}) => {
  // ----- 数据状态 -----
  const [allCards, setAllCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ----- 过滤状态 -----
  const [filters, setFilters] = useState<FilterState>({
    keyword: '',
    type: '',
    department: '',
    priceMin: '',
    priceMax: '',
  });

  // ----- 加载数据 -----
  const loadCards = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCards({ pageSize: 100 });
      setAllCards(data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载卡牌数据失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCards();
  }, [loadCards]);

  // ----- 唯一科室列表（从已加载的卡牌提取） -----
  const departments = useMemo(() => {
    const deps = new Set(allCards.map((c) => c.department));
    return Array.from(deps).sort();
  }, [allCards]);

  // ----- 价格区间（从已加载的卡牌提取） -----
  const priceRange = useMemo(() => {
    if (allCards.length === 0) return { min: 0, max: 0 };
    const prices = allCards.map((c) => c.price);
    return {
      min: Math.min(...prices),
      max: Math.max(...prices),
    };
  }, [allCards]);

  // ----- 客户端过滤 -----
  const filteredCards = useMemo(() => {
    return allCards.filter((card) => {
      // 类型过滤
      if (filters.type && card.type !== filters.type) return false;

      // 科室过滤
      if (filters.department && card.department !== filters.department) return false;

      // 关键词过滤（名称、描述、标签、科室）
      if (filters.keyword) {
        const kw = filters.keyword.toLowerCase();
        const matchName = card.name.toLowerCase().includes(kw);
        const matchDesc = card.description.toLowerCase().includes(kw);
        const matchTags = card.tags.some((t) => t.toLowerCase().includes(kw));
        const matchDept = card.department.toLowerCase().includes(kw);
        if (!matchName && !matchDesc && !matchTags && !matchDept) return false;
      }

      // 价格范围过滤
      if (filters.priceMin) {
        const min = parseFloat(filters.priceMin);
        if (!isNaN(min) && card.price < min) return false;
      }
      if (filters.priceMax) {
        const max = parseFloat(filters.priceMax);
        if (!isNaN(max) && card.price > max) return false;
      }

      return true;
    });
  }, [allCards, filters]);

  // ----- 分类统计（每类数量） -----
  const typeCounts = useMemo(() => {
    const counts: Record<string, number> = { '': allCards.length };
    for (const type of CARD_TYPES) {
      counts[type] = allCards.filter((c) => c.type === type).length;
    }
    return counts;
  }, [allCards]);

  // ----- 事件处理 -----
  const handleTabChange = (type: string) => {
    setFilters((prev) => ({ ...prev, type }));
  };

  const handleKeywordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFilters((prev) => ({ ...prev, keyword: e.target.value }));
  };

  const handleDepartmentChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setFilters((prev) => ({ ...prev, department: e.target.value }));
  };

  const handlePriceMinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFilters((prev) => ({ ...prev, priceMin: e.target.value }));
  };

  const handlePriceMaxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFilters((prev) => ({ ...prev, priceMax: e.target.value }));
  };

  const handleCardClick = (card: Card) => {
    if (!onSelectCard) return;

    const isSelected = selectedCardIds.has(card.id);
    if (!isSelected && maxSelect !== undefined && selectedCardIds.size >= maxSelect) {
      return; // 超过最大可选数量
    }
    onSelectCard(card);
  };

  const handleRetry = () => {
    loadCards();
  };

  // ----- 当前类型的中文标签 -----
  const activeTypeLabel = filters.type ? TYPE_LABELS[filters.type] || filters.type : '全部';

  // ----- 容器类名 -----
  const containerClass = ['card-pool', className].filter(Boolean).join(' ');

  return (
    <div className={containerClass}>
      {/* 分类选项卡 */}
      <div className="card-pool__tabs" role="tablist" aria-label="卡牌类型">
        <button
          className={`card-pool__tab ${filters.type === '' ? 'card-pool__tab--active' : ''}`}
          onClick={() => handleTabChange('')}
          role="tab"
          aria-selected={filters.type === ''}
        >
          全部 <span className="card-pool__tab-count">{typeCounts['']}</span>
        </button>
        {CARD_TYPES.map((type) => (
          <button
            key={type}
            className={`card-pool__tab card-pool__tab--${type} ${filters.type === type ? 'card-pool__tab--active' : ''}`}
            onClick={() => handleTabChange(type)}
            role="tab"
            aria-selected={filters.type === type}
          >
            {TYPE_LABELS[type] || type}{' '}
            <span className="card-pool__tab-count">{typeCounts[type] || 0}</span>
          </button>
        ))}
      </div>

      {/* 过滤栏 */}
      <div className="card-pool__filters">
        <div className="card-pool__search">
          <input
            type="text"
            className="card-pool__search-input"
            placeholder="搜索卡牌名称、科室、标签…"
            value={filters.keyword}
            onChange={handleKeywordChange}
            aria-label="搜索卡牌"
          />
          {filters.keyword && (
            <button
              className="card-pool__search-clear"
              onClick={() => setFilters((prev) => ({ ...prev, keyword: '' }))}
              aria-label="清除搜索"
            >
              ✕
            </button>
          )}
        </div>

        <select
          className="card-pool__select"
          value={filters.department}
          onChange={handleDepartmentChange}
          aria-label="选择科室"
        >
          <option value="">全部科室</option>
          {departments.map((dept) => (
            <option key={dept} value={dept}>{dept}</option>
          ))}
        </select>

        <div className="card-pool__price-range">
          <input
            type="number"
            className="card-pool__price-input"
            placeholder={`¥0`}
            value={filters.priceMin}
            onChange={handlePriceMinChange}
            min={0}
            aria-label="最低价格"
          />
          <span className="card-pool__price-sep">—</span>
          <input
            type="number"
            className="card-pool__price-input"
            placeholder={`¥${priceRange.max || ''}`}
            value={filters.priceMax}
            onChange={handlePriceMaxChange}
            min={0}
            aria-label="最高价格"
          />
        </div>
      </div>

      {/* 信息栏 */}
      <div className="card-pool__info">
        <span className="card-pool__info-count">
          共 <strong>{filteredCards.length}</strong> 张卡牌
          {filteredCards.length < allCards.length && (
            <span className="card-pool__info-total">（总计 {allCards.length} 张）</span>
          )}
        </span>
        <span className="card-pool__info-selected">
          已选 <strong>{selectedCardIds.size}</strong> 张
          {maxSelect !== undefined && (
            <span className="card-pool__info-max"> / 最多 {maxSelect} 张</span>
          )}
        </span>
      </div>

      {/* 内容区 */}
      {loading && (
        <div className="card-pool__loading" role="status">
          <div className="card-pool__loading-spinner" />
          <p>正在加载卡牌数据…</p>
        </div>
      )}

      {error && !loading && (
        <div className="card-pool__error" role="alert">
          <div className="card-pool__error-icon">⚠</div>
          <p className="card-pool__error-message">{error}</p>
          <button className="card-pool__retry-btn" onClick={handleRetry}>
            重新加载
          </button>
        </div>
      )}

      {!loading && !error && filteredCards.length === 0 && (
        <div className="card-pool__empty">
          <div className="card-pool__empty-icon">🔍</div>
          <p className="card-pool__empty-title">未找到匹配的卡牌</p>
          <p className="card-pool__empty-hint">
            {filters.keyword || filters.type || filters.department || filters.priceMin || filters.priceMax
              ? '尝试调整过滤条件或搜索关键词'
              : '卡牌数据暂未加载，请稍后重试'}
          </p>
          {(filters.keyword || filters.type || filters.department || filters.priceMin || filters.priceMax) && (
            <button
              className="card-pool__clear-btn"
              onClick={() => setFilters({ keyword: '', type: '', department: '', priceMin: '', priceMax: '' })}
            >
              清除所有过滤条件
            </button>
          )}
        </div>
      )}

      {!loading && !error && filteredCards.length > 0 && (
        <div className="card-pool__grid" role="list" aria-label={`${activeTypeLabel}卡牌列表`}>
          {filteredCards.map((card) => (
            <DraggableCard
              key={card.id}
              card={card}
              onClick={handleCardClick}
              selected={selectedCardIds.has(card.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default CardPool;
