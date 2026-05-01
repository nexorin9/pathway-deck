import React from 'react';
import { Link } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { fetchTemplates, fetchDecks } from '../api';
import type { TemplateInfo, Deck } from '../../types';
import './HomePage.css';

function HomePage() {
  const { addToast } = useAppContext();
  const [templates, setTemplates] = React.useState<TemplateInfo[]>([]);
  const [recentDecks, setRecentDecks] = React.useState<Deck[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    Promise.all([
      fetchTemplates().catch((err) => {
        addToast(err instanceof Error ? err.message : '加载模板失败', 'error');
        return { templates: [] as TemplateInfo[] };
      }),
      fetchDecks().catch((err) => {
        addToast(err instanceof Error ? err.message : '加载卡组失败', 'error');
        return { decks: [] as Deck[], total: 0 };
      }),
    ]).then(([tplRes, deckRes]) => {
      setTemplates(tplRes.templates);
      setRecentDecks(deckRes.decks.slice(0, 5));
    }).finally(() => setLoading(false));
  }, [addToast]);

  const quickSteps = [
    { step: '1', title: '选择临床路径模板', desc: '从预置模板中选择病种，自动加载必选项目和规则', icon: '📋' },
    { step: '2', title: '构筑卡组', desc: '从卡牌池拖拽项目到构筑区，自由组合诊疗方案', icon: '🃏' },
    { step: '3', title: '合规检查', desc: '规则引擎自动检测互斥、必选、限价违规，高亮提示', icon: '✓' },
    { step: '4', title: '生成报告', desc: '查看详细合规报告，支持打印和导出', icon: '📄' },
  ];

  return (
    <div className="home-page">
      {/* 欢迎横幅 */}
      <section className="home-page__hero">
        <h1 className="home-page__hero-title">Pathway-Deck</h1>
        <p className="home-page__hero-subtitle">
          临床路径卡牌构筑器 — 通过卡牌构筑隐喻，帮助医保办与临床科室培训人员
          直观理解临床路径中的项目互斥、必选、限价规则
        </p>
        <div className="home-page__hero-actions">
          <Link to="/builder" className="home-page__btn home-page__btn--primary">
            开始构筑
          </Link>
          <Link to="/decks" className="home-page__btn home-page__btn--secondary">
            查看我的卡组
          </Link>
        </div>
      </section>

      {/* 快速开始 */}
      <section className="home-page__section">
        <h2 className="home-page__section-title">快速开始</h2>
        <div className="home-page__steps">
          {quickSteps.map((item) => (
            <div key={item.step} className="home-page__step">
              <div className="home-page__step-icon">{item.icon}</div>
              <div className="home-page__step-badge">{item.step}</div>
              <h3 className="home-page__step-title">{item.title}</h3>
              <p className="home-page__step-desc">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 预置模板 */}
      <section className="home-page__section">
        <h2 className="home-page__section-title">
          预置路径模板
          {!loading && <span className="home-page__section-count">{templates.length} 个病种</span>}
        </h2>
        {loading ? (
          <div className="home-page__loading">加载中…</div>
        ) : templates.length === 0 ? (
          <div className="home-page__empty">暂无模板数据</div>
        ) : (
          <div className="home-page__template-grid">
            {templates.map((tpl) => (
              <Link
                key={tpl.id}
                to="/builder"
                className="home-page__template-card"
              >
                <h4 className="home-page__template-name">{tpl.name}</h4>
                <div className="home-page__template-meta">
                  <span>{tpl.diseaseName}</span>
                  <span className="home-page__template-dept">{tpl.department}</span>
                </div>
                <div className="home-page__template-stats">
                  <span>必选 {tpl.requiredCount} 项</span>
                  <span>{tpl.ruleCount} 条规则</span>
                  <span>限价 ¥{tpl.priceLimit.toLocaleString()}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 最近卡组 */}
      <section className="home-page__section">
        <h2 className="home-page__section-title">
          最近卡组
          {recentDecks.length > 0 && (
            <span className="home-page__section-count">最近 5 份</span>
          )}
        </h2>
        {loading ? (
          <div className="home-page__loading">加载中…</div>
        ) : recentDecks.length === 0 ? (
          <div className="home-page__empty">
            <p>还没有保存的卡组</p>
            <Link to="/builder" className="home-page__btn home-page__btn--small">
              开始构筑第一份卡组
            </Link>
          </div>
        ) : (
          <div className="home-page__deck-list">
            {recentDecks.map((deck) => (
              <Link
                key={deck.id}
                to="/decks"
                className="home-page__deck-item"
              >
                <div className="home-page__deck-info">
                  <span className="home-page__deck-name">{deck.name}</span>
                  {deck.diseaseName && (
                    <span className="home-page__deck-disease">{deck.diseaseName}</span>
                  )}
                </div>
                <div className="home-page__deck-meta">
                  <span>{deck.cards.length} 张卡牌</span>
                  <span className="home-page__deck-date">
                    {new Date(deck.updatedAt).toLocaleDateString('zh-CN')}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default HomePage;
