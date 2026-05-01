// ============================================================
// Pathway-Deck: 核心类型定义
// 临床路径卡牌构筑器 — 全项目数据契约
// ============================================================

// ----- 枚举 -----

/** 医疗项目类别 */
export enum MedicalItemType {
  SURGERY = 'surgery',         // 手术
  EXAMINATION = 'examination',  // 检查
  LAB_TEST = 'lab_test',       // 检验
  MEDICATION = 'medication',   // 药品
  CONSUMABLE = 'consumable',   // 耗材
  TREATMENT = 'treatment',     // 诊疗
  NURSING = 'nursing',         // 护理
  CONSULTATION = 'consultation' // 会诊
}

/** 约束类型 */
export enum ConstraintType {
  MUTUAL_EXCLUSION = 'mutual_exclusion',   // 互斥
  MANDATORY = 'mandatory',                 // 必选
  PRICE_LIMIT = 'price_limit',             // 限价
  DEPARTMENT_LIMIT = 'department_limit',   // 科室限定
  DIAGNOSIS_MATCH = 'diagnosis_match'      // 诊断匹配
}

/** 违规严重级别 */
export enum Severity {
  ERROR = 'error',
  WARNING = 'warning',
  INFO = 'info'
}

/** 卡牌颜色（按类别） */
export enum CardColor {
  SURGERY = 'card-red',
  EXAMINATION = 'card-blue',
  LAB_TEST = 'card-cyan',
  MEDICATION = 'card-green',
  CONSUMABLE = 'card-orange',
  TREATMENT = 'card-purple',
  NURSING = 'card-pink',
  CONSULTATION = 'card-gray'
}

// ----- 基础数据接口 -----

/** 医疗项目（诊疗项目基本单元） */
export interface MedicalItem {
  id: string;
  name: string;
  category: string;
  type: MedicalItemType;
  price: number;
  department: string;
  tags: string[];
  description: string;
}

// ----- 约束接口 -----

/** 约束规则 */
export interface ConstraintRule {
  id: string;
  type: ConstraintType;
  targetIds: string[];
  reason: string;
  severity: Severity;
  /** 规则元数据（不同约束类型的附加参数） */
  metadata?: Record<string, unknown>;
}

/** 互斥规则（特定：两两互斥） */
export interface MutualExclusionRule extends ConstraintRule {
  type: ConstraintType.MUTUAL_EXCLUSION;
  /** 互斥对中的第 1 项 */
  itemAId: string;
  /** 互斥对中的第 2 项 */
  itemBId: string;
}

/** 必选规则 */
export interface MandatoryRule extends ConstraintRule {
  type: ConstraintType.MANDATORY;
  /** 最少需选数量（默认全部必选） */
  minCount?: number;
  /** 是否「多选一」模式 */
  isOptional?: boolean;
}

/** 限价规则 */
export interface PriceLimitRule extends ConstraintRule {
  type: ConstraintType.PRICE_LIMIT;
  /** 限价金额 */
  limit: number;
  /** 限价范围：total（总价）| category（分类价） */
  scope: 'total' | 'category';
  /** scope 为 category 时，限价的类别 */
  category?: string;
  /** 医保支付比例（0-1） */
  insuranceRatio?: number;
}

/** 科室限定规则 */
export interface DepartmentLimitRule extends ConstraintRule {
  type: ConstraintType.DEPARTMENT_LIMIT;
  /** 允许的科室列表 */
  allowedDepartments: string[];
}

/** 诊断匹配规则 */
export interface DiagnosisMatchRule extends ConstraintRule {
  type: ConstraintType.DIAGNOSIS_MATCH;
  /** 关联诊断代码/名称 */
  diagnosis: string;
  /** 允许的项目 ID 列表（为空则全部不允许） */
  allowedItemIds: string[];
}

// ----- 卡牌接口 -----

/** 卡牌（医疗项目的卡牌表示） */
export interface Card {
  id: string;
  itemId: string;
  name: string;
  type: MedicalItemType;
  price: number;
  tags: string[];
  department: string;
  groupName: string;
  /** 卡牌颜色类别 */
  color: string;
  /** 项目描述 */
  description: string;
}

// ----- 卡组接口 -----

/** 卡组（一组诊疗项目的集合） */
export interface Deck {
  id: string;
  name: string;
  diseaseName: string;
  description: string;
  cards: Card[];
  createdAt: string;
  updatedAt: string;
}

// ----- 模板接口 -----

/** 临床路径模板 */
export interface Template {
  id: string;
  name: string;
  diseaseName: string;
  description: string;
  requiredItemIds: string[];
  optionalItemIds: string[];
  forbiddenCombos: string[][];
  priceLimit: number;
  /** 分类限价（key = category, value = limit） */
  categoryPriceLimits?: Record<string, number>;
  /** 关联科室 */
  department: string;
  /** 完整约束规则列表 */
  rules: ConstraintRule[];
}

// ----- 合规检查接口 -----

/** 违规记录 */
export interface Violation {
  rule: ConstraintRule;
  cards: Card[];
  message: string;
  severity: Severity;
  /** 违规代码，用于前端分类和高亮 */
  code: string;
}

/** 合规检查摘要 */
export interface ComplianceSummary {
  totalViolations: number;
  errors: number;
  warnings: number;
  infos: number;
  totalPrice: number;
  cardCount: number;
  /** 通过项数 */
  passedChecks: number;
  /** 总检查项数 */
  totalChecks: number;
}

/** 合规检查结果 */
export interface ComplianceResult {
  passed: boolean;
  violations: Violation[];
  summary: ComplianceSummary;
  /** 是否使用了假设规则（通过 modifiedRules 替代模板默认规则） */
  hypothetical?: boolean;
}
