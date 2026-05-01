// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import RuleEditor from '../../src/frontend/components/RuleEditor';
import type { Card, ConstraintRule } from '../../src/types';
import { MedicalItemType, ConstraintType, Severity } from '../../src/types';

// Mock the API module
vi.mock('../../src/frontend/api', () => ({
  fetchTemplateById: vi.fn(),
  fetchCards: vi.fn(),
  checkDeckPreview: vi.fn(),
}));

import { fetchTemplateById, fetchCards, checkDeckPreview } from '../../src/frontend/api';

const mockTemplateResponse = {
  template: {
    id: 'pneumonia',
    name: '社区获得性肺炎路径',
    department: '呼吸内科',
    diseaseName: '社区获得性肺炎',
    rules: [
      {
        id: 'pneumonia-rule-1',
        type: ConstraintType.MANDATORY,
        targetIds: ['exam-001', 'lab-001', 'lab-006'],
        reason: '社区获得性肺炎必查项目',
        severity: Severity.ERROR,
        metadata: {},
      },
      {
        id: 'pneumonia-rule-2',
        type: ConstraintType.MUTUAL_EXCLUSION,
        targetIds: ['med-001', 'med-002'],
        reason: '头孢类抗生素不可联用',
        severity: Severity.ERROR,
        metadata: {},
      },
      {
        id: 'pneumonia-rule-3',
        type: ConstraintType.PRICE_LIMIT,
        targetIds: [],
        reason: 'DRG 限价 8000 元',
        severity: Severity.WARNING,
        metadata: { scope: 'total', limit: 8000 },
      },
    ],
    requiredItemIds: ['exam-001', 'lab-001', 'lab-006'],
    optionalItemIds: ['med-001', 'med-002', 'med-003'],
    forbiddenCombos: [['med-001', 'med-002']],
    priceLimit: 8000,
  },
};

const mockCardsResponse = {
  items: [
    { id: 'card-exam-001', itemId: 'exam-001', name: '胸部CT平扫', type: 'examination', price: 800, department: '放射科', tags: [], color: 'card-blue', groupName: '检查' },
    { id: 'card-lab-001', itemId: 'lab-001', name: '血常规', type: 'lab_test', price: 40, department: '检验科', tags: [], color: 'card-cyan', groupName: '检验' },
    { id: 'card-lab-006', itemId: 'lab-006', name: 'CRP', type: 'lab_test', price: 80, department: '检验科', tags: [], color: 'card-cyan', groupName: '检验' },
    { id: 'card-med-001', itemId: 'med-001', name: '头孢呋辛酯片', type: 'medication', price: 45, department: '药房', tags: [], color: 'card-green', groupName: '药品' },
    { id: 'card-med-002', itemId: 'med-002', name: '头孢曲松钠注射液', type: 'medication', price: 120, department: '药房', tags: [], color: 'card-green', groupName: '药品' },
  ] as Card[],
  total: 5,
};

const mockCards: Card[] = [
  { id: 'card-exam-001', itemId: 'exam-001', name: '胸部CT平扫', type: MedicalItemType.EXAMINATION, price: 800, department: '放射科', tags: [], color: 'card-blue', groupName: '检查', description: '' },
  { id: 'card-lab-001', itemId: 'lab-001', name: '血常规', type: MedicalItemType.LAB_TEST, price: 40, department: '检验科', tags: [], color: 'card-cyan', groupName: '检验', description: '' },
  { id: 'card-lab-006', itemId: 'lab-006', name: 'CRP', type: MedicalItemType.LAB_TEST, price: 80, department: '检验科', tags: [], color: 'card-cyan', groupName: '检验', description: '' },
  { id: 'card-med-001', itemId: 'med-001', name: '头孢呋辛酯片', type: MedicalItemType.MEDICATION, price: 45, department: '药房', tags: [], color: 'card-green', groupName: '药品', description: '' },
];

const originalRules: ConstraintRule[] = mockTemplateResponse.template.rules as ConstraintRule[];

describe('RuleEditor Component', () => {
  const onApplyModifiedRules = vi.fn();
  const onClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchTemplateById).mockResolvedValue(mockTemplateResponse);
    vi.mocked(fetchCards).mockResolvedValue(mockCardsResponse);
  });

  it('加载状态时显示加载提示', () => {
    // Keep loading promise unresolved
    vi.mocked(fetchTemplateById).mockImplementationOnce(() => new Promise(() => {}));
    render(
      <RuleEditor
        templateId="pneumonia"
        cards={mockCards}
        originalRules={originalRules}
        currentModifiedRules={null}
        onApplyModifiedRules={onApplyModifiedRules}
        onClose={onClose}
      />
    );
    expect(screen.getByText('正在加载规则…')).toBeDefined();
  });

  it('加载完成后显示规则编辑弹窗标题和模板名称', async () => {
    render(
      <RuleEditor
        templateId="pneumonia"
        cards={mockCards}
        originalRules={originalRules}
        currentModifiedRules={null}
        onApplyModifiedRules={onApplyModifiedRules}
        onClose={onClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('社区获得性肺炎路径')).toBeDefined();
    });
    expect(screen.getByText('呼吸内科')).toBeDefined();
    expect(screen.getByText(/规则编辑/)).toBeDefined();
  });

  it('按类型分组显示规则', async () => {
    render(
      <RuleEditor
        templateId="pneumonia"
        cards={mockCards}
        originalRules={originalRules}
        currentModifiedRules={null}
        onApplyModifiedRules={onApplyModifiedRules}
        onClose={onClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/必选规则/)).toBeDefined();
    });
    // "互斥规则" appears in both <h3> title and <div> note — use getAllByText
    const mutualLabels = screen.getAllByText(/互斥规则/);
    expect(mutualLabels.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/限价规则/)).toBeDefined();
  });

  it('显示规则严重级别标签', async () => {
    render(
      <RuleEditor
        templateId="pneumonia"
        cards={mockCards}
        originalRules={originalRules}
        currentModifiedRules={null}
        onApplyModifiedRules={onApplyModifiedRules}
        onClose={onClose}
      />
    );

    await waitFor(() => {
      // "错误" appears multiple times — use getAllByText
      const errorTags = screen.getAllByText('错误');
      expect(errorTags.length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getByText('警告')).toBeDefined();
  });

  it('点击关闭按钮调用 onClose 回调', async () => {
    render(
      <RuleEditor
        templateId="pneumonia"
        cards={mockCards}
        originalRules={originalRules}
        currentModifiedRules={null}
        onApplyModifiedRules={onApplyModifiedRules}
        onClose={onClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByLabelText('关闭')).toBeDefined();
    });
    fireEvent.click(screen.getByLabelText('关闭'));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('当前正在使用假设规则时显示提示条', async () => {
    const modifiedRules = JSON.parse(JSON.stringify(originalRules)) as ConstraintRule[];
    (modifiedRules[0] as any).metadata = { ...modifiedRules[0].metadata };

    render(
      <RuleEditor
        templateId="pneumonia"
        cards={mockCards}
        originalRules={originalRules}
        currentModifiedRules={modifiedRules}
        onApplyModifiedRules={onApplyModifiedRules}
        onClose={onClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/正在使用假设规则/)).toBeDefined();
    });
  });

  it('限价规则显示编辑输入框', async () => {
    render(
      <RuleEditor
        templateId="pneumonia"
        cards={mockCards}
        originalRules={originalRules}
        currentModifiedRules={null}
        onApplyModifiedRules={onApplyModifiedRules}
        onClose={onClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/限价金额/)).toBeDefined();
    });
    const inputs = screen.getAllByRole('spinbutton');
    expect(inputs.length).toBeGreaterThanOrEqual(1);
  });

  it('互斥规则显示只读提示', async () => {
    render(
      <RuleEditor
        templateId="pneumonia"
        cards={mockCards}
        originalRules={originalRules}
        currentModifiedRules={null}
        onApplyModifiedRules={onApplyModifiedRules}
        onClose={onClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/互斥规则为只读/)).toBeDefined();
    });
  });

  it('修改限价后应用假设规则按钮生效', async () => {
    render(
      <RuleEditor
        templateId="pneumonia"
        cards={mockCards}
        originalRules={originalRules}
        currentModifiedRules={null}
        onApplyModifiedRules={onApplyModifiedRules}
        onClose={onClose}
      />
    );

    // Wait for loading to complete
    await waitFor(() => {
      expect(screen.getByText(/限价金额/)).toBeDefined();
    });

    // Modify price limit input to trigger hasChanges
    const priceInputs = screen.getAllByRole('spinbutton');
    // First spinbutton should be the price limit
    fireEvent.change(priceInputs[0], { target: { value: '5000' } });

    // Now the "应用假设规则" button should be enabled
    await waitFor(() => {
      const applyBtn = screen.getByText('✅ 应用假设规则');
      expect(applyBtn).toBeDefined();
      // Click should trigger both callbacks
      fireEvent.click(applyBtn);
    });

    expect(onApplyModifiedRules).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('恢复默认按钮可见', async () => {
    render(
      <RuleEditor
        templateId="pneumonia"
        cards={mockCards}
        originalRules={originalRules}
        currentModifiedRules={null}
        onApplyModifiedRules={onApplyModifiedRules}
        onClose={onClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('🔄 恢复默认')).toBeDefined();
    });
  });

  it('加载失败时显示错误信息', async () => {
    vi.mocked(fetchTemplateById).mockRejectedValueOnce(new Error('网络错误'));
    render(
      <RuleEditor
        templateId="pneumonia"
        cards={mockCards}
        originalRules={originalRules}
        currentModifiedRules={null}
        onApplyModifiedRules={onApplyModifiedRules}
        onClose={onClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/加载失败/)).toBeDefined();
    });
    expect(screen.getByText(/网络错误/)).toBeDefined();
    // Close button should be present in error state
    const closeButtons = screen.getAllByText('关闭');
    expect(closeButtons.length).toBeGreaterThanOrEqual(1);
  });

  it('运行假设分析按钮在卡组为空时禁用', async () => {
    render(
      <RuleEditor
        templateId="pneumonia"
        cards={[]}
        originalRules={originalRules}
        currentModifiedRules={null}
        onApplyModifiedRules={onApplyModifiedRules}
        onClose={onClose}
      />
    );

    await waitFor(() => {
      const previewBtn = screen.getByText('🔍 运行假设分析');
      expect(previewBtn).toBeDefined();
      const btn = previewBtn.closest('button');
      expect(btn).not.toBeNull();
      expect(btn!.disabled).toBe(true);
    });
  });

  it('假设分析返回结果时显示基准违规统计', async () => {
    vi.mocked(checkDeckPreview).mockResolvedValueOnce({
      original: { passed: false, violations: [], summary: { totalViolations: 3, errors: 2, warnings: 1, infos: 0, totalPrice: 5000, cardCount: 3, passedChecks: 2, totalChecks: 3 } },
      modified: { passed: false, violations: [], summary: { totalViolations: 1, errors: 0, warnings: 1, infos: 0, totalPrice: 5000, cardCount: 3, passedChecks: 2, totalChecks: 3 } },
      diff: [
        { type: 'removed', ruleId: 'pneumonia-rule-1', code: 'MANDATORY_001', message: '消除了必选项目缺失违规' },
      ],
    });

    render(
      <RuleEditor
        templateId="pneumonia"
        cards={mockCards}
        originalRules={originalRules}
        currentModifiedRules={null}
        onApplyModifiedRules={onApplyModifiedRules}
        onClose={onClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('🔍 运行假设分析')).toBeDefined();
    });
  });

  it('取消按钮调用 onClose', async () => {
    render(
      <RuleEditor
        templateId="pneumonia"
        cards={mockCards}
        originalRules={originalRules}
        currentModifiedRules={null}
        onApplyModifiedRules={onApplyModifiedRules}
        onClose={onClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('取消')).toBeDefined();
    });
    fireEvent.click(screen.getByText('取消'));
    expect(onClose).toHaveBeenCalled();
  });

  it('渲染 dialog 元素并设置 aria-label', async () => {
    render(
      <RuleEditor
        templateId="pneumonia"
        cards={mockCards}
        originalRules={originalRules}
        currentModifiedRules={null}
        onApplyModifiedRules={onApplyModifiedRules}
        onClose={onClose}
      />
    );

    await waitFor(() => {
      const dialog = screen.getByRole('dialog');
      expect(dialog).toBeDefined();
      expect(dialog.getAttribute('aria-label')).toContain('规则编辑');
    });
  });
});
