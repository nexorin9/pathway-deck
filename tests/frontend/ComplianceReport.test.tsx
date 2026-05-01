// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import ComplianceReport from '../../src/frontend/components/ComplianceReport';
import type { Deck, ComplianceResult, Card, Violation } from '../../src/types';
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

const sampleCard3: Card = {
  id: 'card-exam-001',
  itemId: 'exam-001',
  name: '胸部X线检查',
  type: MedicalItemType.EXAMINATION,
  price: 200,
  tags: ['检查', '影像'],
  department: '放射科',
  groupName: '检查',
  color: 'card-blue',
  description: '胸部X线摄影检查',
};

const sampleViolationError: Violation = {
  rule: {
    id: 'rule-001',
    type: ConstraintType.MUTUAL_EXCLUSION,
    targetIds: ['med-001', 'med-002'],
    reason: '头孢曲松与含钙注射液存在配伍禁忌',
    severity: Severity.ERROR,
  },
  cards: [sampleCard2],
  message: '头孢曲松钠注射液与含钙注射液存在配伍禁忌',
  severity: Severity.ERROR,
  code: 'MUTUAL_EXCLUSION_001',
};

const sampleViolationWarning: Violation = {
  rule: {
    id: 'rule-002',
    type: ConstraintType.PRICE_LIMIT,
    targetIds: [],
    reason: '总费用超出路径限价',
    severity: Severity.WARNING,
    metadata: { limit: 15000, scope: 'total' },
  },
  cards: [sampleCard, sampleCard2, sampleCard3],
  message: '卡组总价 13120 元，超出路径限价 15000 元的 87%',
  severity: Severity.WARNING,
  code: 'PRICE_LIMIT_TOTAL_001',
};

const sampleDeck: Deck = {
  id: 'deck-test-001',
  name: '测试卡组-胆囊切除',
  diseaseName: '胆囊结石伴慢性胆囊炎',
  description: '测试用卡组',
  cards: [sampleCard, sampleCard2, sampleCard3],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const samplePassedResult: ComplianceResult = {
  passed: true,
  violations: [],
  summary: {
    totalViolations: 0,
    errors: 0,
    warnings: 0,
    infos: 0,
    totalPrice: 13120,
    cardCount: 3,
    passedChecks: 3,
    totalChecks: 3,
  },
};

const sampleFailedResult: ComplianceResult = {
  passed: false,
  violations: [sampleViolationError, sampleViolationWarning],
  summary: {
    totalViolations: 2,
    errors: 1,
    warnings: 1,
    infos: 0,
    totalPrice: 13120,
    cardCount: 3,
    passedChecks: 1,
    totalChecks: 3,
  },
};

// ============================================================
// 测试
// ============================================================

describe('ComplianceReport Component', () => {
  // ---- 报告标题和元数据 ----
  it('渲染报告标题', () => {
    render(
      <ComplianceReport
        deck={sampleDeck}
        result={samplePassedResult}
        templateName={null}
        onClose={() => {}}
      />
    );
    expect(screen.getByText('临床路径合规检查报告')).toBeDefined();
  });

  it('渲染卡组名称', () => {
    render(
      <ComplianceReport
        deck={sampleDeck}
        result={samplePassedResult}
        templateName={null}
        onClose={() => {}}
      />
    );
    expect(screen.getByText('测试卡组-胆囊切除')).toBeDefined();
  });

  it('渲染关联病种', () => {
    render(
      <ComplianceReport
        deck={sampleDeck}
        result={samplePassedResult}
        templateName={null}
        onClose={() => {}}
      />
    );
    expect(screen.getByText('胆囊结石伴慢性胆囊炎')).toBeDefined();
  });

  it('渲染模板名称（传入时）', () => {
    render(
      <ComplianceReport
        deck={sampleDeck}
        result={samplePassedResult}
        templateName="测试模板-肺炎"
        onClose={() => {}}
      />
    );
    // 使用非精确匹配获取 span 中的模板名称
    expect(screen.getByText(/测试模板-肺炎/)).toBeDefined();
  });

  // ---- 概览信息 ----
  it('渲染卡牌数量', () => {
    render(
      <ComplianceReport
        deck={sampleDeck}
        result={samplePassedResult}
        templateName={null}
        onClose={() => {}}
      />
    );
    // "3 项" 在概览和费用汇总中可能多次出现
    const items = screen.getAllByText(/3\s*项/);
    expect(items.length).toBeGreaterThan(0);
  });

  it('渲染总金额', () => {
    render(
      <ComplianceReport
        deck={sampleDeck}
        result={samplePassedResult}
        templateName={null}
        onClose={() => {}}
      />
    );
    // "13,120" 在概览、违规消息、费用汇总中多次出现
    const items = screen.getAllByText(/13,120/);
    expect(items.length).toBeGreaterThan(0);
  });

  // ---- 合规状态 ----
  it('渲染「通过」状态（无违规）', () => {
    render(
      <ComplianceReport
        deck={sampleDeck}
        result={samplePassedResult}
        templateName={null}
        onClose={() => {}}
      />
    );
    expect(screen.getByText('通过')).toBeDefined();
  });

  it('渲染「未通过」状态（有违规）', () => {
    render(
      <ComplianceReport
        deck={sampleDeck}
        result={sampleFailedResult}
        templateName={null}
        onClose={() => {}}
      />
    );
    expect(screen.getByText('未通过')).toBeDefined();
  });

  // ---- 违规详情 ----
  it('渲染空违规状态（无违规）', () => {
    render(
      <ComplianceReport
        deck={sampleDeck}
        result={samplePassedResult}
        templateName={null}
        onClose={() => {}}
      />
    );
    expect(screen.getByText(/未发现任何违规/)).toBeDefined();
  });

  it('渲染违规分组（有违规时）', () => {
    render(
      <ComplianceReport
        deck={sampleDeck}
        result={sampleFailedResult}
        templateName={null}
        onClose={() => {}}
      />
    );
    expect(screen.getByText('错误（1 项）')).toBeDefined();
    expect(screen.getByText('警告（1 项）')).toBeDefined();
  });

  it('渲染违规消息', () => {
    render(
      <ComplianceReport
        deck={sampleDeck}
        result={sampleFailedResult}
        templateName={null}
        onClose={() => {}}
      />
    );
    // "配伍禁忌" 在违规详情表 + 卡牌违规标签中均出现
    const items1 = screen.getAllByText(/配伍禁忌/);
    expect(items1.length).toBeGreaterThan(0);
    // "超出路径限价" 同样在多处出现
    const items2 = screen.getAllByText(/超出路径限价/);
    expect(items2.length).toBeGreaterThan(0);
  });

  it('渲染涉及卡牌名', () => {
    render(
      <ComplianceReport
        deck={sampleDeck}
        result={sampleFailedResult}
        templateName={null}
        onClose={() => {}}
      />
    );
    const items = screen.getAllByText('头孢曲松钠注射液');
    expect(items.length).toBeGreaterThan(0);
  });

  // ---- 卡牌清单 ----
  it('渲染卡牌清单分组', () => {
    render(
      <ComplianceReport
        deck={sampleDeck}
        result={samplePassedResult}
        templateName={null}
        onClose={() => {}}
      />
    );
    expect(screen.getByText('手术')).toBeDefined();
    expect(screen.getByText('药品')).toBeDefined();
    expect(screen.getByText('检查')).toBeDefined();
  });

  it('渲染卡牌清单中的卡牌名', () => {
    render(
      <ComplianceReport
        deck={sampleDeck}
        result={sampleFailedResult}
        templateName={null}
        onClose={() => {}}
      />
    );
    const items0 = screen.getAllByText('腹腔镜胆囊切除术');
    expect(items0.length).toBeGreaterThan(0);
    const items1 = screen.getAllByText('头孢曲松钠注射液');
    expect(items1.length).toBeGreaterThan(0);
    const items2 = screen.getAllByText('胸部X线检查');
    expect(items2.length).toBeGreaterThan(0);
  });

  it('卡牌清单显示分类小计', () => {
    render(
      <ComplianceReport
        deck={sampleDeck}
        result={samplePassedResult}
        templateName={null}
        onClose={() => {}}
      />
    );
    // 使用 getByText（精确查找）匹配 span 的 textContent
    // textContent 会合并子文本节点，所以 "小计：¥12,800" 是合并后的内容
    const subtotals = screen.getAllByText(/12,800/);
    expect(subtotals.length).toBeGreaterThan(0);
  });

  // ---- 费用汇总 ----
  it('渲染费用汇总合计', () => {
    render(
      <ComplianceReport
        deck={sampleDeck}
        result={samplePassedResult}
        templateName={null}
        onClose={() => {}}
      />
    );
    const totals = screen.getAllByText(/13,120/);
    expect(totals.length).toBeGreaterThan(0);
  });

  // ---- 打印/关闭按钮 ----
  it('渲染打印按钮', () => {
    render(
      <ComplianceReport
        deck={sampleDeck}
        result={samplePassedResult}
        templateName={null}
        onClose={() => {}}
      />
    );
    expect(screen.getByText('🖨 打印报告')).toBeDefined();
  });

  it('渲染关闭按钮', () => {
    render(
      <ComplianceReport
        deck={sampleDeck}
        result={samplePassedResult}
        templateName={null}
        onClose={() => {}}
      />
    );
    expect(screen.getByText('✕ 关闭')).toBeDefined();
  });

  it('点击关闭按钮触发 onClose', () => {
    const onClose = vi.fn();
    render(
      <ComplianceReport
        deck={sampleDeck}
        result={samplePassedResult}
        templateName={null}
        onClose={onClose}
      />
    );
    fireEvent.click(screen.getByText('✕ 关闭'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('点击遮罩层触发 onClose', () => {
    const onClose = vi.fn();
    const { container } = render(
      <ComplianceReport
        deck={sampleDeck}
        result={samplePassedResult}
        templateName={null}
        onClose={onClose}
      />
    );
    const overlay = container.querySelector('.compliance-report-overlay');
    if (overlay) fireEvent.click(overlay);
    expect(onClose).toHaveBeenCalled();
  });

  // ---- 空卡组 ----
  it('空卡组显示「空卡组」提示', () => {
    const emptyDeck: Deck = {
      ...sampleDeck,
      cards: [],
    };
    render(
      <ComplianceReport
        deck={emptyDeck}
        result={{
          ...samplePassedResult,
          summary: { ...samplePassedResult.summary, totalPrice: 0, cardCount: 0 },
        }}
        templateName={null}
        onClose={() => {}}
      />
    );
    expect(screen.getByText(/空卡组/)).toBeDefined();
    expect(screen.getByText(/暂无卡牌/)).toBeDefined();
  });

  // ---- 违规统计文字 ----
  it('错误违规显示数量统计', () => {
    render(
      <ComplianceReport
        deck={sampleDeck}
        result={sampleFailedResult}
        templateName={null}
        onClose={() => {}}
      />
    );
    // "2 项" 可能在违规统计和费用汇总中两次出现
    const items = screen.getAllByText(/2\s*项/);
    expect(items.length).toBeGreaterThan(0);
    expect(screen.getByText(/错误 1/)).toBeDefined();
    expect(screen.getByText(/警告 1/)).toBeDefined();
  });

  // ---- 违规卡牌在清单中标记 ----
  it('违规卡牌行显示违规标签', () => {
    render(
      <ComplianceReport
        deck={sampleDeck}
        result={sampleFailedResult}
        templateName={null}
        onClose={() => {}}
      />
    );
    const vioTags = screen.getAllByText(/配伍禁忌/);
    expect(vioTags.length).toBeGreaterThan(0);
  });

  // ---- 页面脚 ----
  it('渲染页脚声明', () => {
    render(
      <ComplianceReport
        deck={sampleDeck}
        result={samplePassedResult}
        templateName={null}
        onClose={() => {}}
      />
    );
    expect(screen.getByText(/仅供培训参考/)).toBeDefined();
  });
});
