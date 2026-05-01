// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import React from 'react';
import Navbar from '../../src/frontend/components/Navbar';

const renderNavbar = (initialPath = '/') =>
  render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Navbar />
    </MemoryRouter>
  );

describe('Navbar Component', () => {
  it('渲染品牌名称', () => {
    renderNavbar();
    expect(screen.getByText('Pathway-Deck')).toBeDefined();
  });

  it('渲染所有导航链接', () => {
    renderNavbar();
    expect(screen.getByText('首页')).toBeDefined();
    expect(screen.getByText('构筑器')).toBeDefined();
    expect(screen.getByText('我的卡组')).toBeDefined();
  });

  it('导航链接指向正确路径', () => {
    renderNavbar();
    const homeLink = screen.getByText('首页').closest('a');
    expect(homeLink?.getAttribute('href')).toBe('/');

    const builderLink = screen.getByText('构筑器').closest('a');
    expect(builderLink?.getAttribute('href')).toBe('/builder');

    const decksLink = screen.getByText('我的卡组').closest('a');
    expect(decksLink?.getAttribute('href')).toBe('/decks');
  });

  it('首页链接在根路径时处于激活状态', () => {
    renderNavbar('/');
    const homeLink = screen.getByText('首页').closest('a');
    expect(homeLink?.className).toContain('navbar__link--active');
  });

  it('构筑器链接在 /builder 路径时处于激活状态', () => {
    renderNavbar('/builder');
    const builderLink = screen.getByText('构筑器').closest('a');
    expect(builderLink?.className).toContain('navbar__link--active');

    // 首页不应激活
    const homeLink = screen.getByText('首页').closest('a');
    expect(homeLink?.className).not.toContain('navbar__link--active');
  });

  it('显示临床路径卡牌构筑器副标题', () => {
    renderNavbar();
    expect(screen.getByText('临床路径卡牌构筑器')).toBeDefined();
  });
});
