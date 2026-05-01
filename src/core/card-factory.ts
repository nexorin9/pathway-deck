import { MedicalItem, Card, MedicalItemType, CardColor } from '@/types';

// ============================================================
// CardFactory — 医疗项目 → 卡牌映射
// ============================================================

/**
 * MedicalItemType → CardColor 映射表。
 * 用于根据项目类别为卡牌赋予不同颜色（前端可视化区分）。
 */
const TYPE_TO_COLOR: Record<MedicalItemType, CardColor> = {
  [MedicalItemType.SURGERY]: CardColor.SURGERY,
  [MedicalItemType.EXAMINATION]: CardColor.EXAMINATION,
  [MedicalItemType.LAB_TEST]: CardColor.LAB_TEST,
  [MedicalItemType.MEDICATION]: CardColor.MEDICATION,
  [MedicalItemType.CONSUMABLE]: CardColor.CONSUMABLE,
  [MedicalItemType.TREATMENT]: CardColor.TREATMENT,
  [MedicalItemType.NURSING]: CardColor.NURSING,
  [MedicalItemType.CONSULTATION]: CardColor.CONSULTATION,
};

/**
 * MedicalItemType → 中文标签映射。
 * 用于卡牌显示和分类选项卡。
 */
const TYPE_LABEL: Record<MedicalItemType, string> = {
  [MedicalItemType.SURGERY]: '手术',
  [MedicalItemType.EXAMINATION]: '检查',
  [MedicalItemType.LAB_TEST]: '检验',
  [MedicalItemType.MEDICATION]: '药品',
  [MedicalItemType.CONSUMABLE]: '耗材',
  [MedicalItemType.TREATMENT]: '诊疗',
  [MedicalItemType.NURSING]: '护理',
  [MedicalItemType.CONSULTATION]: '会诊',
};

/**
 * MedicalItemType → Emoji/图标字符映射。
 * 用于卡牌正面展示直观图标（无需图片资源）。
 */
const TYPE_ICON: Record<MedicalItemType, string> = {
  [MedicalItemType.SURGERY]: '🔬',
  [MedicalItemType.EXAMINATION]: '📋',
  [MedicalItemType.LAB_TEST]: '💉',
  [MedicalItemType.MEDICATION]: '💊',
  [MedicalItemType.CONSUMABLE]: '🔧',
  [MedicalItemType.TREATMENT]: '🏥',
  [MedicalItemType.NURSING]: '👩‍⚕️',
  [MedicalItemType.CONSULTATION]: '👥',
};

/**
 * 获取 MedicalItemType 对应的卡牌颜色值。
 */
export function getColorForType(type: MedicalItemType): CardColor {
  return TYPE_TO_COLOR[type];
}

/**
 * 获取 MedicalItemType 的中文标签。
 */
export function getTypeLabel(type: MedicalItemType): string {
  return TYPE_LABEL[type];
}

/**
 * 获取 MedicalItemType 的图标字符。
 */
export function getTypeIcon(type: MedicalItemType): string {
  return TYPE_ICON[type];
}

/**
 * 获取类别（category）对应的默认分组名。
 * 当 category 较长时截取前 4 个字符作为视觉分组名。
 */
export function getGroupName(category: string): string {
  return category.length > 4 ? category.slice(0, 4) : category;
}

/**
 * 将单个 MedicalItem 转换为 Card 对象。
 *
 * - 卡牌 id 以 "card-" 为前缀拼接项目 id
 * - itemId 保留原始项目引用，便于反向查询
 * - 颜色根据项目类型从映射表获取
 * - groupName 从项目 category 派生
 */
export function createCard(item: MedicalItem): Card {
  return {
    id: `card-${item.id}`,
    itemId: item.id,
    name: item.name,
    type: item.type,
    price: item.price,
    tags: [...item.tags],
    department: item.department,
    groupName: getGroupName(item.category),
    color: TYPE_TO_COLOR[item.type],
    description: item.description,
  };
}

/**
 * 将多个 MedicalItem 批量转换为 Card 数组。
 */
export function createCardDeck(items: MedicalItem[]): Card[] {
  return items.map((item) => createCard(item));
}
