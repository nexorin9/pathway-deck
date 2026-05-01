import { describe, it, expect } from 'vitest';
import {
  createCard,
  createCardDeck,
  getColorForType,
  getTypeLabel,
  getTypeIcon,
  getGroupName,
} from '../src/core/card-factory';
import { MedicalItemType, CardColor } from '../src/types';

// ============================================================
// CardFactory 单元测试
// ============================================================

describe('getColorForType', () => {
  it('手术类型应返回红色', () => {
    expect(getColorForType(MedicalItemType.SURGERY)).toBe(CardColor.SURGERY);
  });

  it('检查类型应返回蓝色', () => {
    expect(getColorForType(MedicalItemType.EXAMINATION)).toBe(CardColor.EXAMINATION);
  });

  it('药品类型应返回绿色', () => {
    expect(getColorForType(MedicalItemType.MEDICATION)).toBe(CardColor.MEDICATION);
  });

  it('耗材类型应返回橙色', () => {
    expect(getColorForType(MedicalItemType.CONSUMABLE)).toBe(CardColor.CONSUMABLE);
  });

  it('所有类型都有对应的颜色映射', () => {
    const types = Object.values(MedicalItemType);
    for (const type of types) {
      const color = getColorForType(type);
      expect(color).toBeDefined();
      expect(color).toMatch(/^card-/);
    }
  });
});

describe('getTypeLabel', () => {
  it('应返回正确的中文标签', () => {
    expect(getTypeLabel(MedicalItemType.SURGERY)).toBe('手术');
    expect(getTypeLabel(MedicalItemType.LAB_TEST)).toBe('检验');
    expect(getTypeLabel(MedicalItemType.TREATMENT)).toBe('诊疗');
    expect(getTypeLabel(MedicalItemType.NURSING)).toBe('护理');
    expect(getTypeLabel(MedicalItemType.CONSULTATION)).toBe('会诊');
  });

  it('所有类型都有中文标签', () => {
    const types = Object.values(MedicalItemType);
    for (const type of types) {
      expect(getTypeLabel(type)).toBeTruthy();
    }
  });
});

describe('getTypeIcon', () => {
  it('所有类型都有图标映射', () => {
    const types = Object.values(MedicalItemType);
    for (const type of types) {
      expect(getTypeIcon(type)).toBeTruthy();
    }
  });
});

describe('getGroupName', () => {
  it('短类别应直接返回', () => {
    expect(getGroupName('护理')).toBe('护理');
    expect(getGroupName('会诊')).toBe('会诊');
  });

  it('长类别应截取前 4 个字符', () => {
    expect(getGroupName('普通外科')).toBe('普通外科');
    expect(getGroupName('心血管内科')).toBe('心血管内');
    expect(getGroupName('医学影像科')).toBe('医学影像');
  });
});

describe('createCard', () => {
  const mockItem = {
    id: 'surg-001',
    name: '腹腔镜胆囊切除术',
    category: '普通外科',
    type: MedicalItemType.SURGERY,
    price: 12000,
    department: '普外科',
    tags: ['手术', '腹腔镜', '胆囊'],
    description: '腹腔镜下胆囊切除手术',
  };

  it('应生成以 card- 为前缀的唯一标识', () => {
    const card = createCard(mockItem);
    expect(card.id).toBe('card-surg-001');
  });

  it('应保留 itemId 引用原始项目', () => {
    const card = createCard(mockItem);
    expect(card.itemId).toBe('surg-001');
  });

  it('应继承项目基本属性', () => {
    const card = createCard(mockItem);
    expect(card.name).toBe('腹腔镜胆囊切除术');
    expect(card.type).toBe(MedicalItemType.SURGERY);
    expect(card.price).toBe(12000);
    expect(card.department).toBe('普外科');
    expect(card.description).toBe('腹腔镜下胆囊切除手术');
  });

  it('应复制 tags 数组（非引用）', () => {
    const card = createCard(mockItem);
    expect(card.tags).toEqual(['手术', '腹腔镜', '胆囊']);
    // 验证是独立副本
    card.tags.push('新标签');
    expect(mockItem.tags).toEqual(['手术', '腹腔镜', '胆囊']);
  });

  it('手术类型卡牌颜色应为红色', () => {
    const card = createCard(mockItem);
    expect(card.color).toBe(CardColor.SURGERY);
  });

  it('检查类型卡牌颜色应为蓝色', () => {
    const examItem = { ...mockItem, id: 'exam-001', name: '胸部CT', type: MedicalItemType.EXAMINATION, category: '影像检查' };
    const card = createCard(examItem);
    expect(card.color).toBe(CardColor.EXAMINATION);
  });

  it('药品类型卡牌颜色应为绿色', () => {
    const medItem = { ...mockItem, id: 'med-001', name: '阿莫西林', type: MedicalItemType.MEDICATION, category: '抗生素' };
    const card = createCard(medItem);
    expect(card.color).toBe(CardColor.MEDICATION);
  });

  it('耗材类型卡牌颜色应为橙色', () => {
    const consItem = { ...mockItem, id: 'cons-001', name: '穿刺器', type: MedicalItemType.CONSUMABLE, category: '手术耗材' };
    const card = createCard(consItem);
    expect(card.color).toBe(CardColor.CONSUMABLE);
  });

  it('诊疗类型卡牌颜色应为紫色', () => {
    const treatItem = { ...mockItem, id: 'treat-001', name: '针灸', type: MedicalItemType.TREATMENT, category: '中医治疗' };
    const card = createCard(treatItem);
    expect(card.color).toBe(CardColor.TREATMENT);
  });

  it('检验类型卡牌颜色应为青色', () => {
    const labItem = { ...mockItem, id: 'lab-001', name: '血常规', type: MedicalItemType.LAB_TEST, category: '血液检验' };
    const card = createCard(labItem);
    expect(card.color).toBe(CardColor.LAB_TEST);
  });

  it('护理类型卡牌颜色应为粉色', () => {
    const nurseItem = { ...mockItem, id: 'nur-001', name: '特级护理', type: MedicalItemType.NURSING, category: '护理' };
    const card = createCard(nurseItem);
    expect(card.color).toBe(CardColor.NURSING);
  });

  it('会诊类型卡牌颜色应为灰色', () => {
    const consultItem = { ...mockItem, id: 'consult-001', name: '多学科会诊', type: MedicalItemType.CONSULTATION, category: '会诊' };
    const card = createCard(consultItem);
    expect(card.color).toBe(CardColor.CONSULTATION);
  });

  it('groupName 应从 category 派生（短类别）', () => {
    const itemShort = { ...mockItem, category: '护理' };
    expect(createCard(itemShort).groupName).toBe('护理');
  });

  it('groupName 应从 category 派生（长类别截取）', () => {
    const itemLong = { ...mockItem, category: '心血管内科' };
    expect(createCard(itemLong).groupName).toBe('心血管内');
  });
});

describe('createCardDeck', () => {
  const mockItems = [
    {
      id: 'surg-001',
      name: '腹腔镜胆囊切除术',
      category: '普通外科',
      type: MedicalItemType.SURGERY,
      price: 12000,
      department: '普外科',
      tags: ['手术', '腹腔镜'],
      description: '腹腔镜下胆囊切除手术',
    },
    {
      id: 'exam-001',
      name: '胸部CT平扫',
      category: '影像检查',
      type: MedicalItemType.EXAMINATION,
      price: 380,
      department: '放射科',
      tags: ['检查', 'CT'],
      description: '胸部CT平扫',
    },
    {
      id: 'med-001',
      name: '头孢曲松钠',
      category: '抗生素',
      type: MedicalItemType.MEDICATION,
      price: 35,
      department: '药房',
      tags: ['药品', '抗生素'],
      description: '头孢曲松钠注射液',
    },
  ];

  it('应返回与输入等长的卡牌数组', () => {
    const cards = createCardDeck(mockItems);
    expect(cards).toHaveLength(3);
  });

  it('每个元素都应为有效的 Card 对象', () => {
    const cards = createCardDeck(mockItems);
    for (const card of cards) {
      expect(card.id).toMatch(/^card-/);
      expect(card.color).toMatch(/^card-/);
      expect(card.itemId).toBeTruthy();
      expect(card.name).toBeTruthy();
      expect(card.type).toBeDefined();
    }
  });

  it('各卡牌颜色应与其类型对应', () => {
    const cards = createCardDeck(mockItems);
    expect(cards[0].color).toBe(CardColor.SURGERY);   // 手术
    expect(cards[1].color).toBe(CardColor.EXAMINATION); // 检查
    expect(cards[2].color).toBe(CardColor.MEDICATION);  // 药品
  });

  it('空数组应返回空数组', () => {
    const cards = createCardDeck([]);
    expect(cards).toEqual([]);
  });
});
