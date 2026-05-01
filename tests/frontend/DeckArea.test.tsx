// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { DndContext } from '@dnd-kit/core';
import DeckArea from '../../src/frontend/components/DeckArea';
import type { Deck, Card } from '../../src/types';

// ============================================================
// Test helpers
// ============================================================

/** DndContext 包装器（useDroppable / useSortable 需要） */
const DndWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <DndContext>{children}</DndContext>
);

const renderWithDnd = (ui: React.ReactElement) =>
  render(<DndWrapper>{ui}</DndWrapper>);

// ============================================================
// Mock data
// ============================================================

const sampleCard: Card = {
  id: 'card-surg-001',
  itemId: 'surg-001',
  name: '腹腔镜胆囊切除术',
  type: 'surgery',
  price: 12800,
  tags: ['手术', '普外科', '腹腔镜'],
  department: '普外科',
  groupName: '手术',
  color: 'card-red',
  description: '腹腔镜下胆囊切除手术',
};

const sampleCard2: Card = {
  id: 'card-exam-001',
  itemId: 'exam-001',
  name: '腹部超声检查',
  type: 'examination',
  price: 380,
  tags: ['检查', '超声'],
  department: '超声科',
  groupName: '检查',
  color: 'card-blue',
  description: '腹部超声影像检查',
};

const createSampleDeck = (overrides: Partial<Deck> = {}): Deck => ({
  id: 'deck-test-001',
  name: '测试卡组',
  diseaseName: '胆囊结石',
  description: '测试用卡组',
  cards: [sampleCard, sampleCard2],
  createdAt: '2026-05-02T00:00:00.000Z',
  updatedAt: '2026-05-02T00:00:00.000Z',
  ...overrides,
});

// ============================================================
// Tests
// ============================================================

describe('DeckArea Component', () => {
  // ---- 空状态 ----

  it('deck 为 null 时显示"未选择卡组"', () => {
    renderWithDnd(
      <DeckArea
        deck={null}
        onUpdateDeckInfo={vi.fn()}
        onRemoveCard={vi.fn()}
      />
    );
    expect(screen.getByText('未选择卡组')).toBeDefined();
    expect(screen.getByText('请先创建或选择一个卡组')).toBeDefined();
  });

  it('deck 存在但 cards 为空时显示"卡组为空"提示', () => {
    const emptyDeck = createSampleDeck({ cards: [] });
    renderWithDnd(
      <DeckArea
        deck={emptyDeck}
        onUpdateDeckInfo={vi.fn()}
        onRemoveCard={vi.fn()}
      />
    );
    expect(screen.getByText('卡组为空')).toBeDefined();
    expect(
      screen.getByText(/从左侧卡牌池拖拽卡牌到此处/)
    ).toBeDefined();
  });

  // ---- 数据渲染 ----

  it('渲染卡组名称和统计数据', () => {
    const deck = createSampleDeck();
    const { container } = renderWithDnd(
      <DeckArea
        deck={deck}
        onUpdateDeckInfo={vi.fn()}
        onRemoveCard={vi.fn()}
      />
    );

    // 标题
    expect(screen.getByText('卡组构筑区')).toBeDefined();

    // 统计区内容（限定容器避免卡牌价格重复匹配）
    const statsEl = container.querySelector('.deck-area__stats');
    expect(statsEl?.textContent).toContain('2'); // 卡牌数量
    expect(statsEl?.textContent).toContain('¥13,180'); // 总价
  });

  it('渲染卡组中所有卡牌', () => {
    const deck = createSampleDeck();
    renderWithDnd(
      <DeckArea
        deck={deck}
        onUpdateDeckInfo={vi.fn()}
        onRemoveCard={vi.fn()}
      />
    );

    expect(screen.getByText('腹腔镜胆囊切除术')).toBeDefined();
    expect(screen.getByText('腹部超声检查')).toBeDefined();
  });

  // ---- 卡牌移除 ----

  it('点击移除按钮触发 onRemoveCard', () => {
    const onRemoveCard = vi.fn();
    const deck = createSampleDeck();
    renderWithDnd(
      <DeckArea
        deck={deck}
        onUpdateDeckInfo={vi.fn()}
        onRemoveCard={onRemoveCard}
      />
    );

    // hover 卡牌使移除按钮可见，再点击
    const cardEl = screen.getByText('腹腔镜胆囊切除术').closest('.deck-area__card-wrapper')!;
    const removeBtn = cardEl.querySelector('.deck-area__card-remove')!;
    fireEvent.click(removeBtn);

    expect(onRemoveCard).toHaveBeenCalledTimes(1);
    expect(onRemoveCard).toHaveBeenCalledWith('card-surg-001');
  });

  it('移除按钮有正确的 aria-label', () => {
    const deck = createSampleDeck();
    renderWithDnd(
      <DeckArea
        deck={deck}
        onUpdateDeckInfo={vi.fn()}
        onRemoveCard={vi.fn()}
      />
    );

    expect(screen.getByLabelText('移除 腹腔镜胆囊切除术')).toBeDefined();
    expect(screen.getByLabelText('移除 腹部超声检查')).toBeDefined();
  });

  // ---- 卡组信息编辑 ----

  it('卡组名称输入框初始值正确', () => {
    const deck = createSampleDeck();
    renderWithDnd(
      <DeckArea
        deck={deck}
        onUpdateDeckInfo={vi.fn()}
        onRemoveCard={vi.fn()}
      />
    );

    const nameInput = screen.getByLabelText('卡组名称') as HTMLInputElement;
    expect(nameInput.value).toBe('测试卡组');
  });

  it('卡组名称变更触发 onUpdateDeckInfo', () => {
    const onUpdateDeckInfo = vi.fn();
    const deck = createSampleDeck();
    renderWithDnd(
      <DeckArea
        deck={deck}
        onUpdateDeckInfo={onUpdateDeckInfo}
        onRemoveCard={vi.fn()}
      />
    );

    const nameInput = screen.getByLabelText('卡组名称');
    fireEvent.change(nameInput, { target: { value: '新卡组名称' } });

    expect(onUpdateDeckInfo).toHaveBeenCalledWith({ name: '新卡组名称' });
  });

  it('关联病种变更触发 onUpdateDeckInfo', () => {
    const onUpdateDeckInfo = vi.fn();
    const deck = createSampleDeck();
    renderWithDnd(
      <DeckArea
        deck={deck}
        onUpdateDeckInfo={onUpdateDeckInfo}
        onRemoveCard={vi.fn()}
      />
    );

    const diseaseInput = screen.getByLabelText('关联病种');
    fireEvent.change(diseaseInput, { target: { value: '新病种' } });

    expect(onUpdateDeckInfo).toHaveBeenCalledWith({ diseaseName: '新病种' });
  });

  it('描述变更触发 onUpdateDeckInfo', () => {
    const onUpdateDeckInfo = vi.fn();
    const deck = createSampleDeck();
    renderWithDnd(
      <DeckArea
        deck={deck}
        onUpdateDeckInfo={onUpdateDeckInfo}
        onRemoveCard={vi.fn()}
      />
    );

    const descTextarea = screen.getByLabelText('卡组描述');
    fireEvent.change(descTextarea, { target: { value: '新描述' } });

    expect(onUpdateDeckInfo).toHaveBeenCalledWith({ description: '新描述' });
  });

  // ---- 单张卡牌 ----

  it('单张卡牌时正确显示统计', () => {
    const singleCardDeck = createSampleDeck({ cards: [sampleCard] });
    const { container } = renderWithDnd(
      <DeckArea
        deck={singleCardDeck}
        onUpdateDeckInfo={vi.fn()}
        onRemoveCard={vi.fn()}
      />
    );

    // 用容器限定查找范围：统计区中的总价
    const statsEl = container.querySelector('.deck-area__stats');
    expect(statsEl?.textContent).toContain('¥12,800');
    expect(statsEl?.textContent).toContain('1'); // 卡牌数量
  });

  it('空卡组时总价为 ¥0', () => {
    const emptyDeck = createSampleDeck({ cards: [] });
    const { container } = renderWithDnd(
      <DeckArea
        deck={emptyDeck}
        onUpdateDeckInfo={vi.fn()}
        onRemoveCard={vi.fn()}
      />
    );

    const statsEl = container.querySelector('.deck-area__stats');
    expect(statsEl?.textContent).toContain('¥0');
  });
});
