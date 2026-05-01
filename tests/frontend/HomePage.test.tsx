// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import React from 'react';
import { AppProvider } from '../../src/frontend/context/AppContext';
import HomePage from '../../src/frontend/pages/HomePage';

const createFetchResponse = (data: unknown) => ({
  ok: true,
  json: async () => data,
});

const renderHomePage = () =>
  render(
    <MemoryRouter>
      <AppProvider>
        <HomePage />
      </AppProvider>
    </MemoryRouter>
  );

describe('HomePage', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // ---- 欢迎横幅 ----

  it('渲染标题和副标题', () => {
    // 让 fetch 保持 pending
    fetchMock.mockReturnValue(new Promise(() => {}));
    renderHomePage();

    expect(screen.getByText('Pathway-Deck')).toBeDefined();
    expect(screen.getByText('开始构筑')).toBeDefined();
    expect(screen.getByText('查看我的卡组')).toBeDefined();
  });

  // ---- 快速开始步骤 ----

  it('渲染快速开始步骤', () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    renderHomePage();

    expect(screen.getByText('选择临床路径模板')).toBeDefined();
    expect(screen.getByText('构筑卡组')).toBeDefined();
    expect(screen.getByText('合规检查')).toBeDefined();
    expect(screen.getByText('生成报告')).toBeDefined();
  });

  // ---- 模板列表 ----

  it('加载后显示预置模板', async () => {
    const mockTemplates = {
      templates: [
        { id: 'pneumonia', name: '社区获得性肺炎', diseaseName: '肺炎', department: '呼吸内科', requiredCount: 3, ruleCount: 6, priceLimit: 8000 },
        { id: 'diabetes', name: '2型糖尿病', diseaseName: '糖尿病', department: '内分泌科', requiredCount: 4, ruleCount: 5, priceLimit: 5000 },
      ]
    };

    fetchMock.mockResolvedValueOnce(createFetchResponse(mockTemplates))
      .mockResolvedValueOnce(createFetchResponse({ decks: [], total: 0 }));

    renderHomePage();

    await waitFor(() => {
      expect(screen.getByText('社区获得性肺炎')).toBeDefined();
    });

    expect(screen.getByText('2型糖尿病')).toBeDefined();
    expect(screen.getByText('呼吸内科')).toBeDefined();
    expect(screen.getByText('内分泌科')).toBeDefined();
  });

  it('无模板时显示空状态', async () => {
    fetchMock.mockResolvedValueOnce(createFetchResponse({ templates: [] }))
      .mockResolvedValueOnce(createFetchResponse({ decks: [], total: 0 }));

    renderHomePage();

    await waitFor(() => {
      expect(screen.getByText('暂无模板数据')).toBeDefined();
    });
  });

  // ---- 最近卡组 ----

  it('加载后显示最近卡组', async () => {
    const mockDecks = {
      decks: [
        { id: 'deck-1', name: '测试卡组1', diseaseName: '肺炎', description: '', cards: [{ id: 'c1' }], createdAt: '2026-01-01', updatedAt: '2026-01-01' },
      ],
      total: 1,
    };

    fetchMock.mockResolvedValueOnce(createFetchResponse({ templates: [] }))
      .mockResolvedValueOnce(createFetchResponse(mockDecks));

    renderHomePage();

    await waitFor(() => {
      expect(screen.getByText('测试卡组1')).toBeDefined();
    });

    expect(screen.getByText('肺炎')).toBeDefined();
  });

  it('无卡组时显示空状态和引导按钮', async () => {
    fetchMock.mockResolvedValueOnce(createFetchResponse({ templates: [] }))
      .mockResolvedValueOnce(createFetchResponse({ decks: [], total: 0 }));

    renderHomePage();

    await waitFor(() => {
      expect(screen.getByText('还没有保存的卡组')).toBeDefined();
    });

    expect(screen.getByText('开始构筑第一份卡组')).toBeDefined();
  });

  // ---- 加载状态 ----

  it('加载中显示加载状态', () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    renderHomePage();

    // 模板区和卡组区都显示加载
    const loadingElements = screen.getAllByText('加载中…');
    expect(loadingElements.length).toBeGreaterThanOrEqual(1);
  });

  // ---- 导航链接 ----

  it('快速开始按钮的链接正确', async () => {
    fetchMock.mockResolvedValueOnce(createFetchResponse({ templates: [] }))
      .mockResolvedValueOnce(createFetchResponse({ decks: [], total: 0 }));

    renderHomePage();

    await waitFor(() => {
      const builderLink = screen.getByText('开始构筑').closest('a');
      expect(builderLink?.getAttribute('href')).toBe('/builder');
    });
  });
});
