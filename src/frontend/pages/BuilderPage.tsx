import React, { useState, useCallback, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import {
  DndContext,
  DragOverlay,
  closestCorners,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
} from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { useAppContext } from '../context/AppContext';
import CardPool from '../components/CardPool';
import DeckArea from '../components/DeckArea';
import RulePanel from '../components/RulePanel';
import TemplateSelector from '../components/TemplateSelector';
import ComplianceReport from '../components/ComplianceReport';
import RuleEditor from '../components/RuleEditor';
import { Card as CardFace } from '../components/Card';
import type { Card, Deck } from '../../types';
import { exportDeckAsJSON, exportDeckAsCSV, importDeckFromJSON } from '../api';

function BuilderPage() {
  const {
    currentDeck,
    setCurrentDeck,
    templates,
    selectedTemplateId,
    selectedTemplateName,
    setSelectedTemplateId,

    checkResult,
    checkLoading,
    checkError,
    handleRecheck,

    highlightedCardIds,
    highlightCards,
    clearHighlight,

    handleApplyTemplate,

    autoSaveStatus,
    handleSaveDeck,

    loadDeckById,

    modifiedRules,
    setModifiedRules,
  } = useAppContext();

  const location = useLocation();

  // 从导航传入的 deckId 加载卡组
  React.useEffect(() => {
    const state = location.state as { deckId?: string } | null;
    if (state?.deckId) {
      loadDeckById(state.deckId);
      // 清除 state 避免重复加载
      window.history.replaceState({}, document.title);
    }
  }, [location.state, loadDeckById]);

  // ---- 仅本页管理的本地状态 ----
  const [selectedCardIds, setSelectedCardIds] = useState<Set<string>>(new Set());
  const [activeDragCard, setActiveDragCard] = useState<Card | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [showRuleEditor, setShowRuleEditor] = useState(false);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const addToast = useAppContext().addToast;

  // ---- 导入卡组 ----
  const handleImportDeck = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    try {
      const result = await importDeckFromJSON(file);
      setCurrentDeck(result.deck);
      setSelectedTemplateId('');
      addToast(`卡组已导入：${result.deck.name}（${result.importedCards} 张卡牌）`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '导入卡组失败';
      addToast(msg, 'error');
    } finally {
      setImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }, [setCurrentDeck, setSelectedTemplateId, addToast]);

  // ---- 导出卡组（JSON） ----
  const handleExportJSON = useCallback(async () => {
    if (!currentDeck || currentDeck.id.startsWith('local-')) {
      addToast('请先保存卡组后再导出', 'info');
      return;
    }
    try {
      await exportDeckAsJSON(currentDeck.id, selectedTemplateId || undefined);
      addToast('卡组已导出为 JSON', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '导出失败';
      addToast(msg, 'error');
    }
  }, [currentDeck, selectedTemplateId, addToast]);

  // ---- 导出 CSV 报告 ----
  const handleExportCSV = useCallback(async () => {
    if (!currentDeck || currentDeck.id.startsWith('local-')) {
      addToast('请先保存卡组后再导出 CSV', 'info');
      return;
    }
    if (!selectedTemplateId) {
      addToast('请选择模板后再导出 CSV', 'info');
      return;
    }
    try {
      await exportDeckAsCSV(currentDeck.id, selectedTemplateId);
      addToast('合规报告已导出为 CSV', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '导出 CSV 失败';
      addToast(msg, 'error');
    }
  }, [currentDeck, selectedTemplateId, addToast]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    })
  );

  // ---- 卡牌池选择 ----
  const handleSelectCard = useCallback((card: Card) => {
    setSelectedCardIds((prev) => {
      const next = new Set(prev);
      if (next.has(card.id)) {
        next.delete(card.id);
      } else {
        next.add(card.id);
      }
      return next;
    });
  }, []);

  // ---- 模板选择 ----
  const handleSelectTemplate = useCallback((tid: string) => {
    setSelectedTemplateId(tid);
  }, [setSelectedTemplateId]);

  // ---- DnD 事件 ----
  const handleDragStart = useCallback((event: DragStartEvent) => {
    const card = event.active.data.current?.card as Card | undefined;
    if (card) setActiveDragCard(card);
  }, []);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      setActiveDragCard(null);
      const { active, over } = event;

      if (!over || !currentDeck) return;

      const activeSource = active.data.current?.source;

      if (activeSource === 'pool') {
        const card = active.data.current?.card as Card | undefined;
        if (!card || currentDeck.cards.some((c) => c.id === card.id)) return;

        const overId = String(over.id);
        if (overId.startsWith('deck-')) {
          const overIndex = currentDeck.cards.findIndex(
            (c) => `deck-${c.id}` === overId
          );
          if (overIndex !== -1) {
            const newCards = [...currentDeck.cards];
            newCards.splice(overIndex + 1, 0, card);
            setCurrentDeck((prev: Deck) => ({
              ...prev,
              cards: newCards,
              updatedAt: new Date().toISOString(),
            }));
            return;
          }
        }
        setCurrentDeck((prev: Deck) => ({
          ...prev,
          cards: [...prev.cards, card],
          updatedAt: new Date().toISOString(),
        }));
        return;
      }

      if (
        String(active.id).startsWith('deck-') &&
        String(over.id).startsWith('deck-') &&
        active.id !== over.id
      ) {
        const oldIndex = currentDeck.cards.findIndex(
          (c) => `deck-${c.id}` === active.id
        );
        const newIndex = currentDeck.cards.findIndex(
          (c) => `deck-${c.id}` === over.id
        );
        if (oldIndex !== -1 && newIndex !== -1) {
          setCurrentDeck((prev: Deck) => ({
            ...prev,
            cards: arrayMove(prev.cards, oldIndex, newIndex),
            updatedAt: new Date().toISOString(),
          }));
        }
        return;
      }

      if (String(active.id).startsWith('deck-') && over.id !== 'deck-area') {
        const cardId = String(active.id).replace('deck-', '');
        setCurrentDeck((prev: Deck) => ({
          ...prev,
          cards: prev.cards.filter((c) => c.id !== cardId),
          updatedAt: new Date().toISOString(),
        }));
      }
    },
    [currentDeck, setCurrentDeck]
  );

  const handleDragCancel = useCallback(() => {
    setActiveDragCard(null);
  }, []);

  // ---- 构筑区回调 ----
  const handleRemoveCard = useCallback(
    (cardId: string) => {
      setCurrentDeck((prev: Deck) => ({
        ...prev,
        cards: prev.cards.filter((c) => c.id !== cardId),
        updatedAt: new Date().toISOString(),
      }));
    },
    [setCurrentDeck]
  );

  const handleUpdateDeckInfo = useCallback(
    (info: { name?: string; diseaseName?: string; description?: string }) => {
      setCurrentDeck((prev: Deck) => ({
        ...prev,
        ...info,
        updatedAt: new Date().toISOString(),
      }));
    },
    [setCurrentDeck]
  );

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div className="deck-builder">
        <header className="deck-builder__header">
          <h1 className="deck-builder__heading">卡牌构筑器</h1>
          <p className="deck-builder__subtitle">
            从左侧卡牌池拖拽卡牌到右侧构筑区，选择模板后自动运行合规检查
          </p>
        </header>

        {/* 工具栏：模板选择 + 保存 + 状态 */}
        <div className="deck-builder__toolbar">
          <TemplateSelector
            templates={templates}
            selectedTemplateId={selectedTemplateId}
            onSelectTemplate={handleSelectTemplate}
            onApplyTemplate={handleApplyTemplate}
            loading={templates.length === 0}
          />
          <div className="deck-builder__toolbar-actions">
            {/* 规则编辑按钮 */}
            {selectedTemplateId && (
              <button
                className={`deck-builder__rule-btn ${modifiedRules ? 'deck-builder__rule-btn--active' : ''}`}
                onClick={() => setShowRuleEditor(true)}
                title="查看和编辑规则（假设分析）"
              >
                📋 规则编辑
                {modifiedRules && <span className="deck-builder__rule-btn-dot" />}
              </button>
            )}
            {/* 自动保存状态 */}
            {autoSaveStatus === 'saving' && (
              <span className="deck-builder__save-status deck-builder__save-status--saving">
                保存中…
              </span>
            )}
            {autoSaveStatus === 'saved' && (
              <span className="deck-builder__save-status deck-builder__save-status--saved">
                ✓ 已保存
              </span>
            )}
            <button
              className="deck-builder__save-btn"
              onClick={handleSaveDeck}
              title="手动保存卡组"
            >
              💾 保存
            </button>
            {/* 导出 JSON */}
            {currentDeck && !currentDeck.id.startsWith('local-') && (
              <button
                className="deck-builder__export-btn"
                onClick={handleExportJSON}
                title="导出卡组为 JSON 文件"
              >
                📤 导出 JSON
              </button>
            )}
            {/* 导出 CSV（需要模板） */}
            {currentDeck && !currentDeck.id.startsWith('local-') && selectedTemplateId && (
              <button
                className="deck-builder__export-btn"
                onClick={handleExportCSV}
                title="导出合规报告为 CSV 文件"
              >
                📊 导出 CSV
              </button>
            )}
            {/* 导入 */}
            <button
              className="deck-builder__import-btn"
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
              title="从 JSON 文件导入卡组"
            >
              📥 {importing ? '导入中…' : '导入'}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              style={{ display: 'none' }}
              onChange={handleImportDeck}
            />
          </div>
          {/* 假设规则标记 */}
          {modifiedRules && (
            <span className="deck-builder__hyp-indicator">
              ⚡ 假设规则
            </span>
          )}
          <div className="deck-builder__check-indicator">
            {checkResult && (
              <>
                <span
                  className={`deck-builder__check-badge ${
                    checkResult.passed
                      ? 'deck-builder__check-badge--pass'
                      : 'deck-builder__check-badge--fail'
                  }`}
                >
                  {checkResult.passed ? '✓ 合规' : '✕ 违规'}
                </span>
                <button
                  className="deck-builder__report-btn"
                  onClick={() => setShowReport(true)}
                  title="生成合规检查报告"
                >
                  📋 生成报告
                </button>
              </>
            )}
          </div>
        </div>

        <div className="deck-builder__layout">
          <div className="deck-builder__pool">
            <CardPool
              selectedCardIds={selectedCardIds}
              onSelectCard={handleSelectCard}
            />
          </div>
          <div className="deck-builder__deck">
            <DeckArea
              deck={currentDeck}
              onUpdateDeckInfo={handleUpdateDeckInfo}
              onRemoveCard={handleRemoveCard}
              highlightedCardIds={highlightedCardIds}
            />
          </div>
        </div>

        {/* 合规检查结果面板 */}
        <div className="deck-builder__panel">
          <RulePanel
            result={checkResult}
            loading={checkLoading}
            error={checkError}
            templateName={selectedTemplateName}
            cardCount={currentDeck.cards.length}
            onHighlightCards={highlightCards}
            onClearHighlight={clearHighlight}
            onRecheck={handleRecheck}
          />
        </div>
      </div>

      {/* 合规检查报告弹窗 */}
      {showReport && checkResult && (
        <ComplianceReport
          deck={currentDeck}
          result={checkResult}
          templateName={selectedTemplateName}
          onClose={() => setShowReport(false)}
        />
      )}

      {/* 规则编辑 & 假设分析弹窗 */}
      {showRuleEditor && selectedTemplateId && (
        <RuleEditor
          templateId={selectedTemplateId}
          cards={currentDeck.cards}
          diseaseName={currentDeck.diseaseName}
          originalRules={null}
          currentModifiedRules={modifiedRules}
          onApplyModifiedRules={setModifiedRules}
          onClose={() => setShowRuleEditor(false)}
        />
      )}

      {/* 拖拽视觉覆盖层 */}
      <DragOverlay dropAnimation={null}>
        {activeDragCard ? (
          <div className="drag-overlay">
            <CardFace card={activeDragCard} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

export default BuilderPage;
