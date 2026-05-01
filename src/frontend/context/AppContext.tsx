/**
 * Pathway-Deck: 全局应用上下文
 *
 * 集中管理：
 * - Toast 通知系统（全页面通用）
 * - 构建器状态（卡组、模板、合规检查、高亮）
 * - 自动保存（本地编辑 → 延时同步到 API）
 * - 全局加载 / 错误状态
 */
import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import type { Deck, ComplianceResult, ConstraintRule } from '../../types';
import { checkDeck, fetchTemplates, applyTemplate, createDeckAPI, updateDeckAPI } from '../api';
import type { TemplateInfo } from '../api';

// ===== Toast 类型 =====

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

// ===== Context 值类型 =====

export interface AppContextValue {
  /** --- Toast --- */
  toasts: ToastItem[];
  addToast: (message: string, type: ToastItem['type']) => void;
  removeToast: (id: string) => void;

  /** --- 卡组 --- */
  currentDeck: Deck;
  setCurrentDeck: React.Dispatch<React.SetStateAction<Deck>>;
  /** 从 API 按 ID 加载卡组 */
  loadDeckById: (deckId: string) => Promise<void>;

  /** --- 模板 --- */
  templates: TemplateInfo[];
  selectedTemplateId: string;
  selectedTemplateName: string | null;
  setSelectedTemplateId: (id: string) => void;

  /** --- 合规检查 --- */
  checkResult: ComplianceResult | null;
  setCheckResult: (result: ComplianceResult | null) => void;
  checkLoading: boolean;
  checkError: string | null;
  runCheck: (deck: Deck, templateId: string) => Promise<void>;
  handleRecheck: () => void;

  /** --- 假设规则 --- */
  modifiedRules: ConstraintRule[] | null;
  setModifiedRules: (rules: ConstraintRule[] | null) => void;

  /** --- 高亮 --- */
  highlightedCardIds: Set<string>;
  highlightCards: (cardIds: string[]) => void;
  clearHighlight: () => void;

  /** --- 模板应用 --- */
  handleApplyTemplate: (templateId: string) => Promise<void>;

  /** --- 自动保存 --- */
  autoSaveStatus: 'idle' | 'saving' | 'saved' | 'error';
  handleSaveDeck: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used within AppProvider');
  }
  return ctx;
}

// ===== Provider =====

interface AppProviderProps {
  children: React.ReactNode;
}

function createEmptyDeck(): Deck {
  return {
    id: `local-${Date.now()}`,
    name: '新建卡组',
    diseaseName: '',
    description: '',
    cards: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export function AppProvider({ children }: AppProviderProps) {
  // ===== Toast =====
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const addToast = useCallback((message: string, type: ToastItem['type']) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // ===== 卡组状态 =====
  const [currentDeck, setCurrentDeck] = useState<Deck>(createEmptyDeck);

  const loadDeckById = useCallback(async (deckId: string) => {
    try {
      const { fetchDeckById } = await import('../api');
      const res = await fetchDeckById(deckId);
      setCurrentDeck(res.deck);
      addToast('卡组已加载', 'success');
    } catch {
      addToast('加载卡组失败', 'error');
    }
  }, [addToast]);

  // ===== 模板状态 =====
  const [templates, setTemplates] = useState<TemplateInfo[]>([]);
  const [selectedTemplateId, setSelectedTemplateIdState] = useState<string>('');

  const selectedTemplateName =
    templates.find((t) => t.id === selectedTemplateId)?.name || null;

  // 初始化：加载模板列表
  useEffect(() => {
    fetchTemplates()
      .then((data) => setTemplates(data.templates))
      .catch(() => {});
  }, []);

  // ===== 合规检查状态 =====
  const [checkResult, setCheckResult] = useState<ComplianceResult | null>(null);
  const [checkLoading, setCheckLoading] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);

  // ===== 假设规则状态 =====
  const [modifiedRules, setModifiedRules] = useState<ConstraintRule[] | null>(null);

  // 选模板时重置假设规则
  const handleSetSelectedTemplateId = useCallback((id: string) => {
    setSelectedTemplateIdState(id);
    setModifiedRules(null);
    lastCheckSnapshotRef.current = '';
  }, []);

  const lastCheckSnapshotRef = useRef<string>('');

  const runCheck = useCallback(
    async (deck: Deck, templateId: string) => {
      if (deck.cards.length === 0 || !templateId) {
        setCheckResult(null);
        setCheckLoading(false);
        return;
      }

      const snapshot = deck.cards.map((c) => c.id).sort().join(',');
      if (snapshot === lastCheckSnapshotRef.current && checkResult !== null) {
        return;
      }
      lastCheckSnapshotRef.current = snapshot;

      setCheckLoading(true);
      setCheckError(null);

      try {
        const result = await checkDeck({
          templateId,
          cards: deck.cards,
          diseaseName: deck.diseaseName || undefined,
          modifiedRules: modifiedRules || undefined,
        });
        setCheckResult(result);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '合规检查失败';
        setCheckError(msg);
        setCheckResult(null);
      } finally {
        setCheckLoading(false);
      }
    },
    [checkResult, modifiedRules]
  );

  const handleRecheck = useCallback(() => {
    if (selectedTemplateId) {
      lastCheckSnapshotRef.current = '';
      runCheck(currentDeck, selectedTemplateId);
    }
  }, [selectedTemplateId, currentDeck, runCheck]);

  // ----- 防抖触发合规检查 -----
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      if (selectedTemplateId) {
        runCheck(currentDeck, selectedTemplateId);
      }
    }, 500);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [currentDeck.cards, selectedTemplateId, currentDeck.diseaseName, runCheck]);

  // ===== 高亮状态 =====
  const [highlightedCardIds, setHighlightedCardIds] = useState<Set<string>>(new Set());

  const highlightCards = useCallback((cardIds: string[]) => {
    setHighlightedCardIds(new Set(cardIds));
  }, []);

  const clearHighlight = useCallback(() => {
    setHighlightedCardIds(new Set());
  }, []);

  // ===== 模板应用 =====
  const handleApplyTemplate = useCallback(
    async (templateId: string) => {
      try {
        const result = await applyTemplate(templateId);
        setCurrentDeck(result.deck);
        handleSetSelectedTemplateId(templateId);
        lastCheckSnapshotRef.current = '';
        setCheckResult(null);
        addToast('模板已应用', 'success');
      } catch (err) {
        const msg = err instanceof Error ? err.message : '应用模板失败';
        setCheckError(msg);
        addToast(msg, 'error');
      }
    },
    [addToast]
  );

  // ===== 自动保存 =====
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const deckRefForSave = useRef<Deck>(currentDeck);

  // 保持 ref 同步
  useEffect(() => {
    deckRefForSave.current = currentDeck;
  }, [currentDeck]);

  // 防抖自动保存：卡牌变化后 30 秒触发
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // 没有卡牌或没有模板时不需要保存
    if (currentDeck.cards.length === 0 && currentDeck.name === '新建卡组') {
      return;
    }
    // 如果卡组是空的 temp 卡组，不保存
    if (currentDeck.id.startsWith('local-') && currentDeck.cards.length === 0) {
      return;
    }

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    autoSaveTimerRef.current = setTimeout(async () => {
      setAutoSaveStatus('saving');
      try {
        const deck = deckRefForSave.current;
        if (deck.id.startsWith('local-')) {
          // 首次保存：创建卡组
          const res = await createDeckAPI(deck.name, deck.diseaseName, deck.description);
          const savedDeck = res.deck;
          // 追加卡牌
          for (const card of deck.cards) {
            await createDeckAPI(savedDeck.id, deck.name, deck.description);
            // 使用 addCard API
            const { addCardToDeckAPI: addCard } = await import('../api');
            await addCard(savedDeck.id, card.itemId);
          }
          // 重新加载最新版本
          const { fetchDeckById } = await import('../api');
          const finalDeck = await fetchDeckById(savedDeck.id);
          setCurrentDeck(finalDeck.deck);
        } else {
          // 更新已有卡组
          await updateDeckAPI(deck.id, {
            name: deck.name,
            diseaseName: deck.diseaseName,
            description: deck.description,
          });
        }
        setAutoSaveStatus('saved');
        setTimeout(() => setAutoSaveStatus('idle'), 2000);
      } catch {
        setAutoSaveStatus('error');
      }
    }, 30000);

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [currentDeck.cards?.length, currentDeck.name, currentDeck.id]);

  // ===== 手动保存 =====
  const handleSaveDeck = useCallback(async () => {
    setAutoSaveStatus('saving');
    try {
      const deck = deckRefForSave.current;
      if (deck.id.startsWith('local-')) {
        const res = await createDeckAPI(deck.name, deck.diseaseName, deck.description);
        const savedDeck = res.deck;
        for (const card of deck.cards) {
          const { addCardToDeckAPI: addCard } = await import('../api');
          await addCard(savedDeck.id, card.itemId);
        }
        const { fetchDeckById } = await import('../api');
        const finalDeck = await fetchDeckById(savedDeck.id);
        setCurrentDeck(finalDeck.deck);
      } else {
        await updateDeckAPI(deck.id, {
          name: deck.name,
          diseaseName: deck.diseaseName,
          description: deck.description,
        });
      }
      setAutoSaveStatus('saved');
      addToast('卡组已保存', 'success');
      setTimeout(() => setAutoSaveStatus('idle'), 2000);
    } catch {
      setAutoSaveStatus('error');
      addToast('保存卡组失败', 'error');
    }
  }, [addToast]);

  // ===== Context value =====
  const value: AppContextValue = {
    toasts,
    addToast,
    removeToast,

    currentDeck,
    setCurrentDeck,
    loadDeckById,

    templates,
    selectedTemplateId,
    selectedTemplateName,
    setSelectedTemplateId: handleSetSelectedTemplateId,

    checkResult,
    setCheckResult,
    checkLoading,
    checkError,
    runCheck,
    handleRecheck,

    modifiedRules,
    setModifiedRules,

    highlightedCardIds,
    highlightCards,
    clearHighlight,

    handleApplyTemplate,

    autoSaveStatus,
    handleSaveDeck,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
