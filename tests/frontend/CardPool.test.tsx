// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import CardPool from '../../src/frontend/components/CardPool';
import type { Card } from '../../src/types';

// ----- Mock 数据 -----

const mockCards: Card[] = [
  {
    id: 'card-surg-001',
    itemId: 'surg-001',
    name: '腹腔镜胆囊切除术',
    type: 'surgery',
    price: 12800,
    tags: ['手术', '普外科'],
    department: '普外科',
    groupName: '手术',
    color: 'card-red',
    description: '腹腔镜下胆囊切除手术',
  },
  {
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
  },
  {
    id: 'card-med-001',
    itemId: 'med-001',
    name: '头孢曲松钠注射液',
    type: 'medication',
    price: 85,
    tags: ['药品', '抗生素'],
    department: '药房',
    groupName: '药品',
    color: 'card-green',
    description: '第三代头孢菌素类抗生素',
  },
  {
    id: 'card-cons-001',
    itemId: 'cons-001',
    name: '一次性腹腔镜穿刺器',
    type: 'consumable',
    price: 1280,
    tags: ['耗材', '腹腔镜'],
    department: '手术室',
    groupName: '耗材',
    color: 'card-orange',
    description: '腹腔镜手术用一次性穿刺器',
  },
  {
    id: 'card-treat-001',
    itemId: 'treat-001',
    name: '术后康复指导',
    type: 'treatment',
    price: 200,
    tags: ['诊疗', '康复'],
    department: '康复科',
    groupName: '诊疗',
    color: 'card-purple',
    description: '术后康复训练指导服务',
  },
];

const createFetchResponse = (data: unknown) => ({
  ok: true,
  json: async () => data,
});

// ----- 测试套件 -----

describe('CardPool Component', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // ---- 加载状态 ----

  it('初始渲染时显示加载状态', () => {
    // 让 fetch 保持 pending
    fetchMock.mockReturnValue(new Promise(() => {}));
    render(<CardPool />);
    expect(screen.getByText('正在加载卡牌数据…')).toBeDefined();
  });

  // ---- 数据渲染 ----

  it('加载完成后渲染卡牌网格', async () => {
    fetchMock.mockResolvedValue(
      createFetchResponse({ items: mockCards, total: 5, page: 1, pageSize: 100, totalPages: 1 })
    );

    render(<CardPool />);

    await waitFor(() => {
      expect(screen.getByText('腹腔镜胆囊切除术')).toBeDefined();
    });

    expect(screen.getByText('腹部超声检查')).toBeDefined();
    expect(screen.getByText('头孢曲松钠注射液')).toBeDefined();
    expect(screen.getByText('一次性腹腔镜穿刺器')).toBeDefined();
    expect(screen.getByText('术后康复指导')).toBeDefined();
  });

  it('加载完成后显示卡牌计数', async () => {
    fetchMock.mockResolvedValue(
      createFetchResponse({ items: mockCards, total: 5, page: 1, pageSize: 100, totalPages: 1 })
    );

    const { container } = render(<CardPool />);

    await waitFor(() => {
      const count = container.querySelector('.card-pool__info-count');
      expect(count?.textContent).toContain('5');
    });

    // 文本被 <strong> 分割，用 container 获取完整文本
    const infoCountEl = container.querySelector('.card-pool__info-count');
    expect(infoCountEl?.textContent).toContain('5');
    const infoSelectedEl = container.querySelector('.card-pool__info-selected');
    expect(infoSelectedEl?.textContent).toContain('0');
  });

  // ---- 分类选项卡 ----

  it('显示所有分类选项卡', async () => {
    fetchMock.mockResolvedValue(
      createFetchResponse({ items: mockCards, total: 5, page: 1, pageSize: 100, totalPages: 1 })
    );

    render(<CardPool />);

    await waitFor(() => {
      expect(screen.getByText('全部')).toBeDefined();
    });

    // 卡牌类型名同时出现在选项卡和卡牌徽章上，用 role="tab" 限定
    const tabs = screen.getAllByRole('tab');
    const tabLabels = tabs.map((tab) => tab.textContent?.replace(/\d/g, '').trim());
    expect(tabLabels).toContain('手术');
    expect(tabLabels).toContain('检查');
    expect(tabLabels).toContain('药品');
    expect(tabLabels).toContain('耗材');
    expect(tabLabels).toContain('诊疗');
  });

  it('点击分类选项卡过滤卡牌', async () => {
    fetchMock.mockResolvedValue(
      createFetchResponse({ items: mockCards, total: 5, page: 1, pageSize: 100, totalPages: 1 })
    );

    render(<CardPool />);

    await waitFor(() => {
      expect(screen.getByText('腹腔镜胆囊切除术')).toBeDefined();
    });

    // 点击"检查"选项卡（role="tab" 限定只找选项卡）
    const tabs = screen.getAllByRole('tab');
    const examTab = tabs.find((t) => t.textContent?.includes('检查'))!;
    fireEvent.click(examTab);

    // 应该只显示检查卡牌
    expect(screen.queryByText('腹腔镜胆囊切除术')).toBeNull();
    expect(screen.getByText('腹部超声检查')).toBeDefined();

    // 点击"全部"恢复
    fireEvent.click(screen.getByText('全部'));
    expect(screen.getByText('腹腔镜胆囊切除术')).toBeDefined();
    expect(screen.getByText('腹部超声检查')).toBeDefined();
  });

  // ---- 搜索过滤 ----

  it('关键词搜索过滤卡牌', async () => {
    fetchMock.mockResolvedValue(
      createFetchResponse({ items: mockCards, total: 5, page: 1, pageSize: 100, totalPages: 1 })
    );

    render(<CardPool />);

    await waitFor(() => {
      expect(screen.getByText('腹腔镜胆囊切除术')).toBeDefined();
    });

    const searchInput = screen.getByLabelText('搜索卡牌');

    // 输入关键词搜索
    fireEvent.change(searchInput, { target: { value: '超声' } });

    expect(screen.getByText('腹部超声检查')).toBeDefined();
    expect(screen.queryByText('腹腔镜胆囊切除术')).toBeNull();
    expect(screen.queryByText('头孢曲松钠注射液')).toBeNull();
  });

  // ---- 科室过滤 ----

  it('科室下拉过滤卡牌', async () => {
    fetchMock.mockResolvedValue(
      createFetchResponse({ items: mockCards, total: 5, page: 1, pageSize: 100, totalPages: 1 })
    );

    render(<CardPool />);

    await waitFor(() => {
      expect(screen.getByText('腹腔镜胆囊切除术')).toBeDefined();
    });

    // 选择科室
    const deptSelect = screen.getByLabelText('选择科室');
    fireEvent.change(deptSelect, { target: { value: '超声科' } });

    expect(screen.getByText('腹部超声检查')).toBeDefined();
    expect(screen.queryByText('腹腔镜胆囊切除术')).toBeNull();
  });

  // ---- 卡牌选择 ----

  it('点击卡牌切换选中状态', async () => {
    fetchMock.mockResolvedValue(
      createFetchResponse({ items: mockCards, total: 5, page: 1, pageSize: 100, totalPages: 1 })
    );

    const onSelectCard = vi.fn();
    render(<CardPool
      selectedCardIds={new Set()}
      onSelectCard={onSelectCard}
    />);

    await waitFor(() => {
      expect(screen.getByText('腹腔镜胆囊切除术')).toBeDefined();
    });

    // 点击卡牌触发选择回调
    fireEvent.click(screen.getByText('腹腔镜胆囊切除术'));
    expect(onSelectCard).toHaveBeenCalledTimes(1);
    expect(onSelectCard).toHaveBeenCalledWith(expect.objectContaining({ id: 'card-surg-001' }));
  });

  it('已选卡牌显示选中状态', async () => {
    fetchMock.mockResolvedValue(
      createFetchResponse({ items: mockCards, total: 5, page: 1, pageSize: 100, totalPages: 1 })
    );

    render(<CardPool
      selectedCardIds={new Set(['card-surg-001'])}
      onSelectCard={() => {}}
    />);

    await waitFor(() => {
      const cardEl = screen.getByText('腹腔镜胆囊切除术').closest('.pathway-card')!;
      expect(cardEl.className).toContain('pathway-card--selected');
    });
  });

  it('显示已选计数', async () => {
    fetchMock.mockResolvedValue(
      createFetchResponse({ items: mockCards, total: 5, page: 1, pageSize: 100, totalPages: 1 })
    );

    const { container } = render(<CardPool
      selectedCardIds={new Set(['card-surg-001', 'card-exam-001'])}
    />);

    await waitFor(() => {
      const infoSelected = container.querySelector('.card-pool__info-selected');
      expect(infoSelected?.textContent).toContain('2');
    });
  });

  // ---- 空状态 ----

  it('过滤无结果时显示空状态', async () => {
    fetchMock.mockResolvedValue(
      createFetchResponse({ items: mockCards, total: 5, page: 1, pageSize: 100, totalPages: 1 })
    );

    render(<CardPool />);

    await waitFor(() => {
      expect(screen.getByText('腹腔镜胆囊切除术')).toBeDefined();
    });

    // 搜索不存在的关键词
    const searchInput = screen.getByLabelText('搜索卡牌');
    fireEvent.change(searchInput, { target: { value: '不存在的卡牌' } });

    await waitFor(() => {
      expect(screen.getByText('未找到匹配的卡牌')).toBeDefined();
    });

    // 应该显示清除按钮
    expect(screen.getByText('清除所有过滤条件')).toBeDefined();
  });

  it('空数据加载时（items=[]）显示空状态', async () => {
    fetchMock.mockResolvedValue(
      createFetchResponse({ items: [], total: 0, page: 1, pageSize: 100, totalPages: 0 })
    );

    render(<CardPool />);

    await waitFor(() => {
      expect(screen.getByText('未找到匹配的卡牌')).toBeDefined();
      // 没有过滤条件时，不显示"清除所有过滤条件"
      expect(screen.queryByText('清除所有过滤条件')).toBeNull();
    });
  });

  // ---- 错误状态 ----

  it('API 失败时显示错误状态', async () => {
    fetchMock.mockRejectedValue(new Error('Network error'));

    render(<CardPool />);

    await waitFor(() => {
      expect(screen.getByText('重新加载')).toBeDefined();
    });
  });

  it('点击"重新加载"重试 API 调用', async () => {
    // 第一次失败
    fetchMock.mockRejectedValueOnce(new Error('Network error'))
      // 第二次成功
      .mockResolvedValueOnce(
        createFetchResponse({ items: mockCards.slice(0, 1), total: 1, page: 1, pageSize: 100, totalPages: 1 })
      );

    render(<CardPool />);

    await waitFor(() => {
      expect(screen.getByText('重新加载')).toBeDefined();
    });

    fireEvent.click(screen.getByText('重新加载'));

    await waitFor(() => {
      expect(screen.getByText('腹腔镜胆囊切除术')).toBeDefined();
    });

    // fetch 被调用了两次
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  // ---- 最大选择限制 ----

  it('达到最大可选数量时禁止继续选择', async () => {
    fetchMock.mockResolvedValue(
      createFetchResponse({ items: mockCards, total: 5, page: 1, pageSize: 100, totalPages: 1 })
    );

    const onSelectCard = vi.fn();
    render(<CardPool
      selectedCardIds={new Set(['card-surg-001'])}
      onSelectCard={onSelectCard}
      maxSelect={1}
    />);

    await waitFor(() => {
      expect(screen.getByText('腹腔镜胆囊切除术')).toBeDefined();
    });

    // 点击另一张卡牌（已满）
    fireEvent.click(screen.getByText('腹部超声检查'));
    expect(onSelectCard).not.toHaveBeenCalled();

    // 点击已选卡牌（取消选择允许）
    fireEvent.click(screen.getByText('腹腔镜胆囊切除术'));
    expect(onSelectCard).toHaveBeenCalledTimes(1);
  });
});
