// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { Card } from '../../src/frontend/components/Card';
import type { Card as CardType, Violation } from '../../src/types';
import type { MedicalItemType, Severity } from '../../src/types';

const sampleCard: CardType = {
  id: 'card-surg-001',
  itemId: 'surg-001',
  name: '腹腔镜胆囊切除术',
  type: 'surgery' as MedicalItemType,
  price: 12800,
  tags: ['手术', '普外科', '腹腔镜'],
  department: '普外科',
  groupName: '手术',
  color: 'card-red',
  description: '腹腔镜下胆囊切除手术',
};

const sampleViolation: Violation = {
  rule: {
    id: 'rule-001',
    type: 'mutual_exclusion' as const,
    targetIds: ['med-001', 'med-002'],
    reason: '头孢曲松与含钙注射液存在配伍禁忌，禁止同用',
    severity: 'error' as const,
  },
  cards: [sampleCard],
  message: '头孢曲松钠注射液与含钙注射液存在配伍禁忌',
  severity: 'error' as Severity,
  code: 'MUTUAL_EXCLUSION_001',
};

describe('Card Component', () => {
  it('渲染卡牌正面：显示名称', () => {
    render(<Card card={sampleCard} />);
    expect(screen.getByText('腹腔镜胆囊切除术')).toBeDefined();
  });

  it('渲染卡牌正面：显示价格', () => {
    render(<Card card={sampleCard} />);
    expect(screen.getByText('¥12,800')).toBeDefined();
  });

  it('渲染卡牌正面：显示科室标签', () => {
    render(<Card card={sampleCard} />);
    expect(screen.getByText('普外科')).toBeDefined();
  });

  it('渲染卡牌正面：显示类型徽章', () => {
    render(<Card card={sampleCard} />);
    expect(screen.getByText('手术')).toBeDefined();
  });

  it('默认正面朝上（无 flipped CSS 类）', () => {
    const { container } = render(<Card card={sampleCard} />);
    const inner = container.querySelector('.pathway-card__inner');
    expect(inner).not.toBeNull();
    expect(inner!.className).not.toContain('flipped');
  });

  it('点击卡牌翻转：显示背面内容', () => {
    render(<Card card={sampleCard} />);
    fireEvent.click(screen.getByText('腹腔镜胆囊切除术').closest('.pathway-card')!);
    expect(screen.getByText('路径约束')).toBeDefined();
    expect(screen.getByText('未触发约束')).toBeDefined();
  });

  it('点击翻转后显示"点击翻回正面"', () => {
    render(<Card card={sampleCard} />);
    fireEvent.click(screen.getByText('腹腔镜胆囊切除术').closest('.pathway-card')!);
    expect(screen.getByText('点击翻回正面')).toBeDefined();
  });

  it('再次点击翻回正面', () => {
    const { container } = render(<Card card={sampleCard} />);
    const cardEl = screen.getByText('腹腔镜胆囊切除术').closest('.pathway-card')!;
    const inner = container.querySelector('.pathway-card__inner')!;
    // 第一次点击：翻转
    fireEvent.click(cardEl);
    expect(inner.className).toContain('flipped');
    // 第二次点击：翻回
    fireEvent.click(cardEl);
    expect(inner.className).not.toContain('flipped');
  });

  it('传递 violations 时显示违规角标', () => {
    render(<Card card={sampleCard} violations={[sampleViolation]} />);
    const cardEl = screen.getByText('腹腔镜胆囊切除术').closest('.pathway-card')!;
    expect(cardEl.className).toContain('pathway-card--violation');
  });

  it('传递 violations 时翻到背面显示违规详情', () => {
    render(<Card card={sampleCard} violations={[sampleViolation]} />);
    const cardEl = screen.getByText('腹腔镜胆囊切除术').closest('.pathway-card')!;
    fireEvent.click(cardEl);
    expect(screen.getByText(/配伍禁忌/)).toBeDefined();
    expect(screen.getByText('[错误]')).toBeDefined();
  });

  it('传递 selected 时添加选中样式', () => {
    render(<Card card={sampleCard} selected={true} />);
    const cardEl = screen.getByText('腹腔镜胆囊切除术').closest('.pathway-card')!;
    expect(cardEl.className).toContain('pathway-card--selected');
  });

  it('点击时触发 onClick 回调', () => {
    let clicked: CardType | undefined;
    render(<Card card={sampleCard} onClick={(c) => { clicked = c; }} />);
    fireEvent.click(screen.getByText('腹腔镜胆囊切除术'));
    expect(clicked?.id).toBe('card-surg-001');
  });

  it('外部控制 flipped 属性', () => {
    const { container, rerender } = render(<Card card={sampleCard} flipped={false} />);
    const inner = container.querySelector('.pathway-card__inner')!;
    expect(inner.className).not.toContain('flipped');

    rerender(<Card card={sampleCard} flipped={true} />);
    expect(inner.className).toContain('flipped');
  });

  it('不同颜色类名的卡牌', () => {
    const examCard: CardType = {
      ...sampleCard,
      id: 'card-exam-001',
      name: '腹部超声检查',
      type: 'examination' as MedicalItemType,
      color: 'card-blue',
      department: '超声科',
    };
    render(<Card card={examCard} />);
    const cardEl = screen.getByText('腹部超声检查').closest('.pathway-card')!;
    expect(cardEl.className).toContain('card-blue');
    expect(screen.getByText('检查')).toBeDefined();
  });

  it('没有 violations 时背面显示"未触发约束"', () => {
    render(<Card card={sampleCard} />);
    fireEvent.click(screen.getByText('腹腔镜胆囊切除术').closest('.pathway-card')!);
    expect(screen.getByText('未触发约束')).toBeDefined();
  });

  it('空 violations 数组不触发违规样式', () => {
    render(<Card card={sampleCard} violations={[]} />);
    const cardEl = screen.getByText('腹腔镜胆囊切除术').closest('.pathway-card')!;
    expect(cardEl.className).not.toContain('pathway-card--violation');
  });

  it('onFlip 回调在翻转时被调用', () => {
    const onFlip = (id: string, flipped: boolean) => {
      flippedHistory.push({ id, flipped });
    };
    const flippedHistory: Array<{ id: string; flipped: boolean }> = [];
    render(<Card card={sampleCard} onFlip={onFlip} />);
    fireEvent.click(screen.getByText('腹腔镜胆囊切除术').closest('.pathway-card')!);
    expect(flippedHistory.length).toBe(1);
    expect(flippedHistory[0].id).toBe('card-surg-001');
    expect(flippedHistory[0].flipped).toBe(true);
  });
});
