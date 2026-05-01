import React from 'react';
import { NavLink } from 'react-router-dom';
import './Navbar.css';

const navItems = [
  { path: '/', label: '首页', title: '返回首页' },
  { path: '/builder', label: '构筑器', title: '卡牌构筑器 & 合规检查' },
  { path: '/decks', label: '我的卡组', title: '已保存卡组列表' },
];

function Navbar() {
  return (
    <nav className="navbar">
      <div className="navbar__inner">
        <NavLink to="/" className="navbar__brand" title="Pathway-Deck 首页">
          <span className="navbar__logo">♢</span>
          <span className="navbar__title">Pathway-Deck</span>
        </NavLink>

        <ul className="navbar__links">
          {navItems.map((item) => (
            <li key={item.path}>
              <NavLink
                to={item.path}
                end={item.path === '/'}
                className={({ isActive }) =>
                  `navbar__link${isActive ? ' navbar__link--active' : ''}`
                }
                title={item.title}
              >
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>

        <div className="navbar__meta">
          临床路径卡牌构筑器
        </div>
      </div>
    </nav>
  );
}

export default Navbar;
