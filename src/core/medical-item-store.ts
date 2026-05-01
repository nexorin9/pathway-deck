import fs from 'fs';
import path from 'path';
import { MedicalItem } from '@/types';

// ============================================================
// MedicalItemStore — 医疗项目数据加载与查询
// ============================================================

let items: MedicalItem[] = [];

/**
 * 从 JSON 文件加载医疗项目数据。
 * @param source JSON 文件路径（绝对或相对于 CWD）
 * @returns 加载的 MedicalItem 数组
 */
export function loadItems(source: string): MedicalItem[] {
  const absolutePath = path.resolve(source);
  const raw = fs.readFileSync(absolutePath, 'utf-8');
  const parsed: MedicalItem[] = JSON.parse(raw);

  // 基础合法性校验
  if (!Array.isArray(parsed)) {
    throw new Error('数据文件格式错误：顶层必须为数组');
  }

  for (const item of parsed) {
    if (!item.id || !item.name || !item.type) {
      throw new Error(
        `数据项缺少必填字段（id, name, type）: ${JSON.stringify(item)}`
      );
    }
  }

  items = parsed;
  return items;
}

/**
 * 获取当前已加载的所有项目。
 */
export function getAllItems(): MedicalItem[] {
  return [...items];
}

/**
 * 根据 ID 查找单个项目。
 */
export function getItemById(id: string): MedicalItem | undefined {
  return items.find((item) => item.id === id);
}

/**
 * 多条件查询医疗项目。
 * 所有条件为 AND 关系，空值/空字符串条件被忽略。
 */
export function queryItems(filters: {
  category?: string;
  department?: string;
  type?: string;
  tags?: string[];
  keyword?: string;
}): MedicalItem[] {
  return items.filter((item) => {
    // 按类别过滤
    if (filters.category && filters.category.length > 0) {
      if (!item.category.includes(filters.category)) return false;
    }

    // 按科室过滤
    if (filters.department && filters.department.length > 0) {
      if (item.department !== filters.department) return false;
    }

    // 按类型过滤（MedicalItemType 枚举值）
    if (filters.type && filters.type.length > 0) {
      if (item.type !== filters.type) return false;
    }

    // 按标签过滤（要求所有指定标签都存在）
    if (filters.tags && filters.tags.length > 0) {
      const hasAllTags = filters.tags.every((tag) => item.tags.includes(tag));
      if (!hasAllTags) return false;
    }

    // 按关键词检索（匹配 name、description、tags、category）
    if (filters.keyword && filters.keyword.length > 0) {
      const kw = filters.keyword.toLowerCase();
      const matchesKeyword =
        item.name.toLowerCase().includes(kw) ||
        item.description.toLowerCase().includes(kw) ||
        item.tags.some((tag) => tag.toLowerCase().includes(kw)) ||
        item.category.toLowerCase().includes(kw);
      if (!matchesKeyword) return false;
    }

    return true;
  });
}

/**
 * 按类别分组获取项目。
 * @returns Record<category, MedicalItem[]>
 */
export function getItemsGroupedByCategory(): Record<string, MedicalItem[]> {
  const grouped: Record<string, MedicalItem[]> = {};
  for (const item of items) {
    if (!grouped[item.category]) {
      grouped[item.category] = [];
    }
    grouped[item.category].push(item);
  }
  return grouped;
}

/**
 * 获取指定类别的所有项目。
 */
export function getItemsByCategory(category: string): MedicalItem[] {
  return items.filter((item) => item.category === category);
}

/**
 * 获取所有出现的科室列表（去重）。
 */
export function getDistinctDepartments(): string[] {
  return [...new Set(items.map((item) => item.department))];
}

/**
 * 获取所有出现的类别列表（去重）。
 */
export function getDistinctCategories(): string[] {
  return [...new Set(items.map((item) => item.category))];
}

/**
 * 清空当前数据（主要用于测试）。
 */
export function clearItems(): void {
  items = [];
}
