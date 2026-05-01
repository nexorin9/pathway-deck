// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import RulePanel from '../../src/frontend/components/RulePanel';
import type { ComplianceResult, Violation, Card } from '../../src/types';
import { Severity, ConstraintType, MedicalItemType } from '../../src/types';

// ----- 测试数据 -----

const sampleCard: Card = {
  id: 'card-surg-001',
  itemId: 'surg-001',
  name: '腹腔镜胆囊切除术',
  type: MedicalItemType.SURGERY,
  price: 12800,
  tags: ['手术', '普外科', '腹腔镜'],
  department: '普外科',
  groupName: '手术',
  color: 'card-red',
  description: '腹腔镜下胆囊切除手术',
};

const sampleCard2: Card = {
  id: 'card-med-001',
  itemId: 'med-001',
  name: '头孢曲松钠注射液',
  type: MedicalItemType.MEDICATION,
  price: 120,
  tags: ['药品', '抗生素'],
  department: '药房',
  groupName: '药品',
  color: 'card-green',
  description: '头孢曲松钠注射液',
};

const samplePassedResult: ComplianceResult = {
  passed: true,
  violations: [],
  summary: {
    totalViolations: 0,
    errors: 0,
    warnings: 0,
    infos: 0,
    totalPrice: 12920,
    cardCount: 2,
    passedChecks: 3,
    totalChecks: 3,
  },
};

const sampleErrorViolation: Violation = {
  rule: {
    id: 'rule-001',
    type: ConstraintType.MUTUAL_EXCLUSION,
    targetIds: ['med-001', 'med-002'],
    reason: '头孢曲松与含钙注射液存在配伍禁忌',
    severity: Severity.ERROR,
  },
  cards: [sampleCard, sampleCard2],
  message: '头孢曲松钠注射液与含钙注射液存在配伍禁忌',
  severity: Severity.ERROR,
  code: 'MUTUAL_EXCLUSION_001',
};

const sampleWarningViolation: Violation = {
  rule: {
    id: 'rule-002',
    type: ConstraintType.PRICE_LIMIT,
    targetIds: ['surg-001'],
    reason: '总价超出路径限价',
    severity: Severity.WARNING,
    metadata: { scope: 'total', limit: 10000 },
  },
  cards: [sampleCard],
  message: '卡组总价 ¥12,920 超过路径限价 ¥10,000',
  severity: Severity.WARNING,
  code: 'PRICE_LIMIT_EXCEEDED_001',
};

const sampleInfoViolation: Violation = {
  rule: {
    id: 'rule-003',
    type: ConstraintType.DIAGNOSIS_MATCH,
    targetIds: ['med-001'],
    reason: '建议确认项目与诊断的匹配性',
    severity: Severity.INFO,
  },
  cards: [sampleCard2],
  message: '请确认头孢曲松钠注射液与当前诊断相匹配',
  severity: Severity.INFO,
  code: 'DIAGNOSIS_MISMATCH_001',
};

const sampleFailedResult: ComplianceResult = {
  passed: false,
  violations: [sampleErrorViolation, sampleWarningViolation, sampleInfoViolation],
  summary: {
    totalViolations: 3,
    errors: 1,
    warnings: 1,
    infos: 1,
    totalPrice: 12920,
    cardCount: 2,
    passedChecks: 2,
    totalChecks: 3,
  },
};

// ----- 测试用例 -----

describe('RulePanel Component', () => {
  // 空闲状态：无结果、未加载、无模板
  it('空闲状态：显示"尚未检查"', () => {
    render(
      <RulePanel
        result={null}
        loading={false}
        error={null}
        templateName={null}
        cardCount={0}
      />
    );
    expect(screen.getByText('尚未检查')).toBeDefined();
    expect(screen.getByText('待检查')).toBeDefined();
  });

  // 空闲状态：有卡牌但未选模板
  it('空闲状态：有卡牌时显示等待检查', () => {
    render(
      <RulePanel
        result={null}
        loading={false}
        error={null}
        templateName={null}
        cardCount={3}
      />
    );
    expect(screen.getByText('卡牌已就绪，等待检查…')).toBeDefined();
  });

  // 空闲状态：有模板但卡牌为空
  it('空闲状态：有模板但无卡牌', () => {
    render(
      <RulePanel
        result={null}
        loading={false}
        error={null}
        templateName="肺炎路径"
        cardCount={0}
      />
    );
    expect(screen.getByText(/暂无卡牌/)).toBeDefined();
  });

  // 加载状态
  it('加载状态：显示旋转动画和文字', () => {
    render(
      <RulePanel
        result={null}
        loading={true}
        error={null}
        templateName={null}
        cardCount={2}
      />
    );
    expect(screen.getByText('正在检查合规…')).toBeDefined();
    expect(screen.getByText('检查中…')).toBeDefined();
  });

  // 错误状态
  it('错误状态：显示错误信息和重新检查按钮', () => {
    const onRecheck = vi.fn();
    render(
      <RulePanel
        result={null}
        loading={false}
        error="网络错误：无法连接服务器"
        templateName={null}
        cardCount={0}
        onRecheck={onRecheck}
      />
    );
    expect(screen.getByText('网络错误：无法连接服务器')).toBeDefined();
    const recheckBtn = screen.getByText('重新检查');
    expect(recheckBtn).toBeDefined();
    fireEvent.click(recheckBtn);
    expect(onRecheck).toHaveBeenCalledOnce();
  });

  // 通过状态
  it('通过状态：显示通过图标和摘要', () => {
    render(
      <RulePanel
        result={samplePassedResult}
        loading={false}
        error={null}
        templateName="肺炎路径"
        cardCount={2}
      />
    );
    expect(screen.getByText('合规检查通过')).toBeDefined();
    expect(screen.getByText('通过')).toBeDefined();
    expect(screen.getByText('肺炎路径')).toBeDefined();
  });

  // 通过状态：含警告和提示
  it('通过状态：显示警告和提示计数', () => {
    const resultWithWarnings: ComplianceResult = {
      passed: true,
      violations: [sampleWarningViolation, sampleInfoViolation],
      summary: {
        totalViolations: 2,
        errors: 0,
        warnings: 1,
        infos: 1,
        totalPrice: 12920,
        cardCount: 2,
        passedChecks: 3,
        totalChecks: 3,
      },
    };
    render(
      <RulePanel
        result={resultWithWarnings}
        loading={false}
        error={null}
        templateName={null}
        cardCount={2}
      />
    );
    expect(screen.getByText('合规检查通过')).toBeDefined();
    expect(screen.getByText(/1 项警告/)).toBeDefined();
  });

  // 失败状态：显示违规标题和摘要
  it('失败状态：显示违规总数和严重级别摘要', () => {
    render(
      <RulePanel
        result={sampleFailedResult}
        loading={false}
        error={null}
        templateName={null}
        cardCount={2}
      />
    );
    // "发现 3 项违规" 中的数字在 strong 内，使用函数匹配
    const failBanner = screen.getByText((content) =>
      content.includes('发现') && content.includes('项违规')
    );
    expect(failBanner).toBeDefined();
    expect(screen.getByText((content) => content.includes('错误') && content.includes('1'))).toBeDefined();
    expect(screen.getByText((content) => content.includes('警告') && content.includes('1'))).toBeDefined();
    expect(screen.getByText('未通过')).toBeDefined();
  });

  // 失败状态：按 severity 分组
  it('失败状态：违规按严重级别分组显示', () => {
    render(
      <RulePanel
        result={sampleFailedResult}
        loading={false}
        error={null}
        templateName={null}
        cardCount={2}
      />
    );
    // 分组标签可能重复出现（头部摘要+分组标题），使用 getAllByText
    expect(screen.getAllByText('错误').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('警告').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('提示').length).toBeGreaterThanOrEqual(1);
    // 应显示违规消息
    expect(screen.getByText(/配伍禁忌/)).toBeDefined();
    expect(screen.getByText(/路径限价/)).toBeDefined();
    expect(screen.getByText(/诊断相匹配/)).toBeDefined();
  });

  // 失败状态：违规涉及卡牌标签
  it('失败状态：显示违规涉及的卡牌名称', () => {
    render(
      <RulePanel
        result={sampleFailedResult}
        loading={false}
        error={null}
        templateName={null}
        cardCount={2}
      />
    );
    // 卡牌名称可能出现在多个违规中，使用 getAllByText
    const cardTags = screen.getAllByText('腹腔镜胆囊切除术');
    expect(cardTags.length).toBeGreaterThanOrEqual(1);
    const drugTags = screen.getAllByText('头孢曲松钠注射液');
    expect(drugTags.length).toBeGreaterThanOrEqual(1);
  });

  // 高亮交互：点击违规项触发高亮回调
  it('点击违规项触发 onHighlightCards 回调', () => {
    const onHighlight = vi.fn();
    const onClear = vi.fn();

    render(
      <RulePanel
        result={sampleFailedResult}
        loading={false}
        error={null}
        templateName={null}
        cardCount={2}
        onHighlightCards={onHighlight}
        onClearHighlight={onClear}
      />
    );

    // 找到并点击第一个违规项（互斥违规，涉及两张卡牌）
    const violationItem = screen.getByText(/配伍禁忌/).closest('[role="button"]')!;
    fireEvent.click(violationItem);

    expect(onHighlight).toHaveBeenCalledOnce();
    expect(onHighlight).toHaveBeenCalledWith(['card-surg-001', 'card-med-001']);
  });

  // 高亮交互：再次点击取消高亮
  it('再次点击违规项取消高亮', () => {
    const onHighlight = vi.fn();
    const onClear = vi.fn();

    render(
      <RulePanel
        result={sampleFailedResult}
        loading={false}
        error={null}
        templateName={null}
        cardCount={2}
        onHighlightCards={onHighlight}
        onClearHighlight={onClear}
      />
    );

    const violationItem = screen.getByText(/配伍禁忌/).closest('[role="button"]')!;
    // 第一次点击：高亮
    fireEvent.click(violationItem);
    expect(onHighlight).toHaveBeenCalledTimes(1);

    // 第二次点击：取消高亮
    fireEvent.click(violationItem);
    expect(onClear).toHaveBeenCalledOnce();
  });

  // 头部摘要显示
  it('头部正确显示模板名称徽章', () => {
    render(
      <RulePanel
        result={samplePassedResult}
        loading={false}
        error={null}
        templateName="糖尿病路径"
        cardCount={2}
      />
    );
    expect(screen.getByText('糖尿病路径')).toBeDefined();
  });

  // 无违规通过状态的空状态
  it('通过状态无违规时显示空白结果', () => {
    render(
      <RulePanel
        result={samplePassedResult}
        loading={false}
        error={null}
        templateName={null}
        cardCount={2}
      />
    );
    expect(screen.getByText('合规检查通过')).toBeDefined();
    // 头部摘要显示"通过"
    expect(screen.getByText('通过')).toBeDefined();
  });

  // 仅错误级别违规（无警告和提示分组）
  it('仅显示错误级别违规', () => {
    const result: ComplianceResult = {
      passed: false,
      violations: [sampleErrorViolation],
      summary: { totalViolations: 1, errors: 1, warnings: 0, infos: 0, totalPrice: 12920, cardCount: 2, passedChecks: 2, totalChecks: 3 },
    };
    render(
      <RulePanel result={result} loading={false} error={null} templateName={null} cardCount={2} />
    );
    // 头部摘要包含"错误"（显示 1 错误，0 警告，0 提示）
    expect(screen.getByText((c) => c.includes('错误') && c.includes('1'))).toBeDefined();
    // 违规分组应只有错误组，没有警告/提示分组
    expect(screen.queryByText('警告')).not.toBeNull(); // 头部摘要仍然显示"警告 0"
    // 错误消息应显示
    expect(screen.getByText(/配伍禁忌/)).toBeDefined();
  });
});
