import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { fetchDecks, createDeckAPI, deleteDeckAPI } from '../api';
import type { Deck } from '../../types';
import './DeckListPage.css';

function DeckListPage() {
  const { addToast } = useAppContext();
  const [decks, setDecks] = useState<Deck[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const navigate = useNavigate();

  const loadDecks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDecks();
      setDecks(res.decks || []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '加载卡组失败';
      setError(msg);
      addToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadDecks();
  }, [loadDecks]);

  const handleDelete = useCallback(async (id: string, name: string) => {
    if (!window.confirm(`确认删除卡组「${name}」？此操作不可恢复。`)) return;

    setDeleting(id);
    try {
      await deleteDeckAPI(id);
      setDecks((prev) => prev.filter((d) => d.id !== id));
      addToast(`卡组「${name}」已删除`, 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : '删除失败', 'error');
    } finally {
      setDeleting(null);
    }
  }, [addToast]);

  const handleNewDeck = useCallback(async () => {
    try {
      const res = await createDeckAPI(`卡组 ${new Date().toLocaleDateString('zh-CN')}`);
      addToast('卡组已创建', 'success');
      navigate('/builder', { state: { deckId: res.deck.id } });
    } catch (err) {
      addToast(err instanceof Error ? err.message : '创建失败', 'error');
    }
  }, [navigate, addToast]);

  const handleOpen = useCallback((deckId: string) => {
    navigate('/builder', { state: { deckId } });
  }, [navigate]);

  // 按更新时间倒序
  const sortedDecks = [...decks].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );

  return (
    <div className="deck-list-page">
      <div className="deck-list-page__header">
        <h1 className="deck-list-page__title">我的卡组</h1>
        <div className="deck-list-page__actions">
          <button
            className="deck-list-page__btn deck-list-page__btn--primary"
            onClick={handleNewDeck}
          >
            + 新建卡组
          </button>
        </div>
      </div>

      {loading ? (
        <div className="deck-list-page__loading">加载中…</div>
      ) : error ? (
        <div className="deck-list-page__error">
          <p>{error}</p>
          <button onClick={loadDecks} className="deck-list-page__btn deck-list-page__btn--secondary">
            重新加载
          </button>
        </div>
      ) : sortedDecks.length === 0 ? (
        <div className="deck-list-page__empty">
          <div className="deck-list-page__empty-icon">🃏</div>
          <p>还没有保存的卡组</p>
          <p className="deck-list-page__empty-hint">
            在构筑器中完成卡组后，可从 API 保存到此处
          </p>
          <Link to="/builder" className="deck-list-page__btn deck-list-page__btn--primary">
            去构筑卡组
          </Link>
        </div>
      ) : (
        <div className="deck-list-page__grid">
          {sortedDecks.map((deck) => (
            <div key={deck.id} className="deck-list-page__card">
              <div className="deck-list-page__card-body" onClick={() => handleOpen(deck.id)}>
                <h3 className="deck-list-page__card-title">{deck.name}</h3>
                {deck.diseaseName && (
                  <span className="deck-list-page__card-disease">{deck.diseaseName}</span>
                )}
                {deck.description && (
                  <p className="deck-list-page__card-desc">{deck.description}</p>
                )}
              </div>
              <div className="deck-list-page__card-footer">
                <div className="deck-list-page__card-meta">
                  <span>{deck.cards.length} 张卡牌</span>
                  <span>更新于 {new Date(deck.updatedAt).toLocaleDateString('zh-CN')}</span>
                </div>
                <button
                  className="deck-list-page__btn deck-list-page__btn--danger"
                  onClick={() => handleDelete(deck.id, deck.name)}
                  disabled={deleting === deck.id}
                  title="删除卡组"
                >
                  {deleting === deck.id ? '…' : '删除'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default DeckListPage;
