import { describe, it, expect, beforeEach } from 'vitest';
import path from 'path';
import {
  loadItems,
  getAllItems,
  getItemById,
  queryItems,
  getItemsByCategory,
  getItemsGroupedByCategory,
  clearItems,
  getDistinctDepartments,
  getDistinctCategories,
} from '../src/core/medical-item-store';
import { MedicalItemType } from '../src/types';

const DATA_FILE = path.resolve(__dirname, '../data/medical-items.json');

beforeEach(() => {
  clearItems();
});

describe('loadItems', () => {
  it('应从合法 JSON 文件加载数据并返回数组', () => {
    const result = loadItems(DATA_FILE);
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBeGreaterThan(0);
  });

  it('应正确解析项目字段', () => {
    const result = loadItems(DATA_FILE);
    const first = result[0];
    expect(first).toHaveProperty('id');
    expect(first).toHaveProperty('name');
    expect(first).toHaveProperty('type');
    expect(first).toHaveProperty('price');
    expect(first).toHaveProperty('department');
    expect(first).toHaveProperty('tags');
    expect(first).toHaveProperty('description');
  });

  it('应加载所有项目', () => {
    const result = loadItems(DATA_FILE);
    expect(result.length).toBeGreaterThan(0);
  });

  it('数据文件不存在时应抛出错误', () => {
    expect(() => loadItems('non-existent-file.json')).toThrow();
  });

  it('应设置内部 items 状态', () => {
    loadItems(DATA_FILE);
    const all = getAllItems();
    expect(all.length).toBeGreaterThan(0);
  });
});

describe('getAllItems', () => {
  it('无数据时应返回空数组', () => {
    expect(getAllItems()).toEqual([]);
  });

  it('加载后应返回所有项目副本（不可变）', () => {
    loadItems(DATA_FILE);
    const all = getAllItems();
    expect(all.length).toBeGreaterThan(0);
    const origLen = all.length;
    // 验证是副本
    all.pop();
    expect(getAllItems().length).toBe(origLen);
  });
});

describe('getItemById', () => {
  it('应通过 ID 找到项目', () => {
    loadItems(DATA_FILE);
    const item = getItemById('surg-001');
    expect(item).toBeDefined();
    expect(item!.name).toBe('腹腔镜胆囊切除术');
  });

  it('不存在的 ID 应返回 undefined', () => {
    loadItems(DATA_FILE);
    expect(getItemById('non-existent')).toBeUndefined();
  });

  it('空数据时应返回 undefined', () => {
    expect(getItemById('surg-001')).toBeUndefined();
  });
});

describe('queryItems', () => {
  beforeEach(() => {
    loadItems(DATA_FILE);
  });

  it('无过滤条件应返回所有项目', () => {
    const result = queryItems({});
    expect(result.length).toBeGreaterThan(0);
  });

  it('应按科室过滤', () => {
    const result = queryItems({ department: '普外科' });
    expect(result).toHaveLength(3); // surg-001, surg-005, treat-003
    expect(result.every((item) => item.department === '普外科')).toBe(true);
  });

  it('应按类型过滤', () => {
    const result = queryItems({ type: MedicalItemType.MEDICATION });
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((item) => item.type === 'medication')).toBe(true);
  });

  it('应按类别过滤', () => {
    const result = queryItems({ category: '抗生素' });
    expect(result.length).toBeGreaterThanOrEqual(2);
    expect(result.every((item) => item.category === '抗生素')).toBe(true);
  });

  it('应按标签过滤（AND 逻辑）', () => {
    const result = queryItems({ tags: ['糖尿病'] });
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((item) => item.tags.includes('糖尿病'))).toBe(true);
  });

  it('多标签过滤应要求全部匹配', () => {
    // 筛选同时含有"药品"和"降糖"标签的项目
    const result = queryItems({ tags: ['药品', '降糖'] });
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((item) => item.tags.includes('药品') && item.tags.includes('降糖'))).toBe(true);
  });

  it('应按关键词检索', () => {
    const result = queryItems({ keyword: '腹腔镜' });
    expect(result.length).toBeGreaterThan(0);
    // 关键词应匹配名称、描述、标签、类别
    const names = result.map((item) => item.name);
    expect(names).toContain('腹腔镜胆囊切除术');
    expect(names).toContain('腹腔镜阑尾切除术');
  });

  it('关键词应大小写不敏感', () => {
    const result = queryItems({ keyword: 'MRI' });
    expect(result.length).toBeGreaterThan(0);
  });

  it('空关键词不产生过滤效果', () => {
    const all = getAllItems();
    const result = queryItems({ keyword: '' });
    expect(result).toHaveLength(all.length);
  });

  it('多条件组合过滤', () => {
    // 外科手术且价格 > 10000
    // 先用类型过滤手术，再用关键词过滤
    const result = queryItems({
      type: MedicalItemType.SURGERY,
      keyword: '腹腔镜',
    });
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((item) => item.type === 'surgery')).toBe(true);
  });

  it('无匹配条件应返回空数组', () => {
    const result = queryItems({ keyword: '不可能匹配的XXXX' });
    expect(result).toEqual([]);
  });
});

describe('getItemsByCategory', () => {
  beforeEach(() => {
    loadItems(DATA_FILE);
  });

  it('应按类别返回项目', () => {
    const result = getItemsByCategory('抗生素');
    expect(result.length).toBeGreaterThanOrEqual(2);
    expect(result.every((item) => item.category === '抗生素')).toBe(true);
  });

  it('不存在的类别应返回空数组', () => {
    const result = getItemsByCategory('不存在类别');
    expect(result).toEqual([]);
  });
});

describe('getItemsGroupedByCategory', () => {
  beforeEach(() => {
    loadItems(DATA_FILE);
  });

  it('应按类别分组项目', () => {
    const grouped = getItemsGroupedByCategory();
    expect(Object.keys(grouped).length).toBeGreaterThan(0);
    // 验证每个组内类别一致
    for (const [category, items] of Object.entries(grouped)) {
      expect(items.every((item) => item.category === category)).toBe(true);
    }
  });

  it('普通外科应包含手术项目', () => {
    const grouped = getItemsGroupedByCategory();
    const surgeryItems = grouped['普通外科'];
    expect(surgeryItems).toBeDefined();
    expect(surgeryItems.length).toBe(2); // 腹腔镜胆囊 + 腹腔镜阑尾
  });
});

describe('getDistinctDepartments', () => {
  beforeEach(() => {
    loadItems(DATA_FILE);
  });

  it('应返回不重复的科室列表', () => {
    const departments = getDistinctDepartments();
    expect(Array.isArray(departments)).toBe(true);
    // 验证无重复
    expect(new Set(departments).size).toBe(departments.length);
    expect(departments.length).toBeGreaterThan(0);
    // 应包含几个主要科室
    expect(departments).toContain('普外科');
    expect(departments).toContain('检验科');
    expect(departments).toContain('药房');
  });
});

describe('getDistinctCategories', () => {
  beforeEach(() => {
    loadItems(DATA_FILE);
  });

  it('应返回不重复的类别列表', () => {
    const categories = getDistinctCategories();
    expect(Array.isArray(categories)).toBe(true);
    expect(new Set(categories).size).toBe(categories.length);
    expect(categories.length).toBeGreaterThan(0);
    expect(categories).toContain('抗生素');
    expect(categories).toContain('影像检查');
  });
});

describe('clearItems', () => {
  it('应清空已加载的数据', () => {
    loadItems(DATA_FILE);
    expect(getAllItems().length).toBeGreaterThan(0);
    clearItems();
    expect(getAllItems()).toEqual([]);
  });
});
