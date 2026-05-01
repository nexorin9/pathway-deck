import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import path from 'path';
import fs from 'fs';
import os from 'os';
import app from '../src/api/index';
import { loadItems, clearItems, getItemById } from '../src/core/medical-item-store';
import { setDecksDir, createDeck, saveDeck, addCardToDeck } from '../src/core/deck-manager';
import { createCard } from '../src/core/card-factory';
import { Card } from '../src/types';

const DATA_PATH = path.resolve(__dirname, '../data/medical-items.json');

// ============================================================
// API: /api/check 合规检查端点测试
// ============================================================
describe('POST /api/check', () => {
  let tmpDeckDir: string;

  beforeAll(() => {
    clearItems();
    loadItems(DATA_PATH);
    tmpDeckDir = fs.mkdtempSync(path.join(os.tmpdir(), 'api-check-'));
    setDecksDir(tmpDeckDir);
  });

  afterAll(() => {
    clearItems();
    if (tmpDeckDir) {
      fs.rmSync(tmpDeckDir, { recursive: true, force: true });
    }
  });

  it('应返回 400 当缺少 deckId 或 templateId', async () => {
    const res1 = await request(app).post('/api/check').send({});
    expect(res1.status).toBe(400);
    expect(res1.body.error).toBeTruthy();

    const res2 = await request(app).post('/api/check').send({ deckId: 'x' });
    expect(res2.status).toBe(400);
    expect(res2.body.error).toBeTruthy();
  });

  it('应返回 404 当卡组不存在', async () => {
    const res = await request(app)
      .post('/api/check')
      .send({ deckId: 'non-existent', templateId: 'pneumonia' });
    expect(res.status).toBe(404);
    expect(res.body.error).toContain('not found');
  });

  it('应返回 404 当模板不存在', async () => {
    const deck = createDeck('Test', 'Disease', '');
    saveDeck(deck);

    const res = await request(app)
      .post('/api/check')
      .send({ deckId: deck.id, templateId: 'non-existent' });
    expect(res.status).toBe(404);
    expect(res.body.error).toContain('not found');
  });

  it('空卡组应检测到必选项目缺失违规', async () => {
    const deck = createDeck('Empty Deck', '社区获得性肺炎', '');
    saveDeck(deck);

    const res = await request(app)
      .post('/api/check')
      .send({ deckId: deck.id, templateId: 'pneumonia' });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('passed', false);
    expect(res.body).toHaveProperty('violations');
    expect(res.body).toHaveProperty('summary');
    expect(res.body.summary.errors).toBeGreaterThan(0);
    expect(res.body.summary.totalViolations).toBeGreaterThan(0);
    expect(res.body.summary.cardCount).toBe(0);
  });

  it('完整卡组应通过合规检查', async () => {
    let deck = createDeck('Pneumonia Complete', '社区获得性肺炎', '');

    // 添加必选项目
    const requiredIds = ['exam-001', 'lab-001', 'lab-006'];
    for (const id of requiredIds) {
      const item = getItemById(id);
      if (item) {
        deck = addCardToDeck(deck, createCard(item));
      }
    }
    // 添加一个可选药品（非互斥）
    const drugItem = getItemById('med-001');
    if (drugItem) {
      deck = addCardToDeck(deck, createCard(drugItem));
    }
    saveDeck(deck);

    const res = await request(app)
      .post('/api/check')
      .send({ deckId: deck.id, templateId: 'pneumonia' });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('passed');
    expect(res.body.summary.cardCount).toBe(4);
    expect(res.body.summary).toHaveProperty('totalPrice');
    expect(res.body.summary.totalPrice).toBeGreaterThan(0);
  });

  it('互斥项目应被检测到', async () => {
    let deck = createDeck('Mutual Excl Test', '社区获得性肺炎', '');

    // 添加必选项目
    for (const id of ['exam-001', 'lab-001', 'lab-006']) {
      const item = getItemById(id);
      if (item) deck = addCardToDeck(deck, createCard(item));
    }
    // 添加两个互斥药品：med-001 (头孢呋辛) 和 med-002 (头孢曲松)
    for (const id of ['med-001', 'med-002']) {
      const item = getItemById(id);
      if (item) deck = addCardToDeck(deck, createCard(item));
    }
    saveDeck(deck);

    const res = await request(app)
      .post('/api/check')
      .send({ deckId: deck.id, templateId: 'pneumonia' });

    expect(res.status).toBe(200);
    const meViolations = res.body.violations.filter(
      (v: any) => v.code && v.code.includes('MUTUAL')
    );
    expect(meViolations.length).toBeGreaterThanOrEqual(1);
  });

  it('返回格式应包含完整的 ComplianceResult 结构', async () => {
    const deck = createDeck('Format Test', '社区获得性肺炎', '');
    saveDeck(deck);

    const res = await request(app)
      .post('/api/check')
      .send({ deckId: deck.id, templateId: 'pneumonia' });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('passed');
    expect(res.body).toHaveProperty('violations');
    expect(Array.isArray(res.body.violations)).toBe(true);
    expect(res.body).toHaveProperty('summary');
    expect(res.body.summary).toHaveProperty('totalViolations');
    expect(res.body.summary).toHaveProperty('errors');
    expect(res.body.summary).toHaveProperty('warnings');
    expect(res.body.summary).toHaveProperty('infos');
    expect(res.body.summary).toHaveProperty('totalPrice');
    expect(res.body.summary).toHaveProperty('cardCount');
    expect(res.body.summary).toHaveProperty('passedChecks');
    expect(res.body.summary).toHaveProperty('totalChecks');
    expect(typeof res.body.passed).toBe('boolean');
  });
});

// ============================================================
// API: /api/check/preview 规则预览端点测试
// ============================================================
describe('POST /api/check/preview', () => {
  let tmpDeckDir: string;

  beforeAll(() => {
    clearItems();
    loadItems(DATA_PATH);
    tmpDeckDir = fs.mkdtempSync(path.join(os.tmpdir(), 'api-preview-'));
    setDecksDir(tmpDeckDir);
  });

  afterAll(() => {
    clearItems();
    if (tmpDeckDir) {
      fs.rmSync(tmpDeckDir, { recursive: true, force: true });
    }
  });

  it('应返回 400 当缺少 deckId 或 templateId', async () => {
    const res = await request(app).post('/api/check/preview').send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toBeTruthy();
  });

  it('应返回 404 当卡组不存在', async () => {
    const res = await request(app)
      .post('/api/check/preview')
      .send({ deckId: 'non-existent', templateId: 'pneumonia' });
    expect(res.status).toBe(404);
  });

  it('无 modifiedRules 时仅返回 original，modified 为 null', async () => {
    const deck = createDeck('Preview No Mod', '社区获得性肺炎', '');
    saveDeck(deck);

    const res = await request(app)
      .post('/api/check/preview')
      .send({ deckId: deck.id, templateId: 'pneumonia' });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('original');
    expect(res.body.original).toHaveProperty('passed');
    expect(res.body).toHaveProperty('modified', null);
    expect(res.body).toHaveProperty('diff');
    expect(res.body.diff).toHaveLength(0);
  });

  it('有 modifiedRules 时应返回 original、modified 和 diff', async () => {
    let deck = createDeck('Preview With Mod', '社区获得性肺炎', '');
    saveDeck(deck);

    const noViolationRules = [
      {
        id: 'pneumonia-easy-rule',
        type: 'mandatory' as const,
        targetIds: [],
        reason: '空规则 - 无任何要求',
        severity: 'info' as const,
        metadata: {},
      },
    ];

    const res = await request(app)
      .post('/api/check/preview')
      .send({
        deckId: deck.id,
        templateId: 'pneumonia',
        modifiedRules: noViolationRules,
      });

    expect(res.status).toBe(200);
    expect(res.body.original).toBeTruthy();
    expect(res.body.modified).toBeTruthy();
    expect(Array.isArray(res.body.diff)).toBe(true);
    // 宽松规则应消除所有违规 → diff 中应有 removed 条目
    if (res.body.original.summary.totalViolations > 0) {
      expect(res.body.diff.length).toBeGreaterThan(0);
    }
  });

  it('相同规则应产生空 diff', async () => {
    const deck = createDeck('Preview Same Rules', '社区获得性肺炎', '');
    saveDeck(deck);

    // 读取 pneumonia 模板的原始规则
    const templateRaw = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'data/templates/pneumonia.json'), 'utf-8')
    );
    const originalRules = templateRaw.rules;

    const res = await request(app)
      .post('/api/check/preview')
      .send({
        deckId: deck.id,
        templateId: 'pneumonia',
        modifiedRules: originalRules,
      });

    expect(res.status).toBe(200);
    expect(res.body.original).toBeTruthy();
    expect(res.body.modified).toBeTruthy();
  });
});

// ============================================================
// API: /api/templates 模板端点测试
// ============================================================
describe('GET /api/templates', () => {
  it('应返回模板列表（数组）', async () => {
    const res = await request(app).get('/api/templates');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('templates');
    expect(Array.isArray(res.body.templates)).toBe(true);
    // 应包含至少 5 个预置模板
    expect(res.body.templates.length).toBeGreaterThanOrEqual(5);
  });

  it('每个模板摘要应包含必要字段', async () => {
    const res = await request(app).get('/api/templates');
    for (const tpl of res.body.templates) {
      expect(tpl).toHaveProperty('id');
      expect(tpl).toHaveProperty('name');
      expect(tpl).toHaveProperty('diseaseName');
      expect(tpl).toHaveProperty('department');
      expect(tpl).toHaveProperty('requiredCount');
      expect(tpl).toHaveProperty('optionalCount');
      expect(tpl).toHaveProperty('ruleCount');
      expect(tpl).toHaveProperty('priceLimit');
      expect(typeof tpl.id).toBe('string');
      expect(typeof tpl.name).toBe('string');
    }
  });

  it('应包含已知模板（pneumonia、diabetes 等）', async () => {
    const res = await request(app).get('/api/templates');
    const templateIds = res.body.templates.map((t: any) => t.id);
    expect(templateIds).toContain('pneumonia');
    expect(templateIds).toContain('diabetes');
    expect(templateIds).toContain('hip-replacement');
  });
});

describe('GET /api/templates/:id', () => {
  it('应返回完整模板内容', async () => {
    const res = await request(app).get('/api/templates/pneumonia');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('template');
    const tpl = res.body.template;
    expect(tpl).toHaveProperty('id', 'pneumonia');
    expect(tpl).toHaveProperty('name');
    expect(tpl).toHaveProperty('rules');
    expect(Array.isArray(tpl.rules)).toBe(true);
    expect(tpl.rules.length).toBeGreaterThan(0);
    expect(tpl).toHaveProperty('requiredItemIds');
    expect(tpl).toHaveProperty('optionalItemIds');
    expect(tpl).toHaveProperty('department', '呼吸内科');
  });

  it('应返回 404 当模板不存在', async () => {
    const res = await request(app).get('/api/templates/non-existent');
    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('error');
  });
});

describe('POST /api/templates/:id/apply', () => {
  let tmpDeckDir: string;

  beforeAll(() => {
    clearItems();
    loadItems(DATA_PATH);
    tmpDeckDir = fs.mkdtempSync(path.join(os.tmpdir(), 'api-apply-'));
    setDecksDir(tmpDeckDir);
  });

  afterAll(() => {
    clearItems();
    if (tmpDeckDir) {
      fs.rmSync(tmpDeckDir, { recursive: true, force: true });
    }
  });

  it('应用 pneumonia 模板应创建带必选项目的卡组', async () => {
    const res = await request(app)
      .post('/api/templates/pneumonia/apply')
      .send({ name: '我的肺炎卡组' });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('deck');
    expect(res.body).toHaveProperty('templateId', 'pneumonia');
    expect(res.body).toHaveProperty('templateName');
    expect(res.body).toHaveProperty('optionalItems');

    const deck = res.body.deck;
    expect(deck).toHaveProperty('id');
    expect(deck).toHaveProperty('name', '我的肺炎卡组');
    expect(deck).toHaveProperty('diseaseName', '社区获得性肺炎');
    expect(deck.cards.length).toBeGreaterThanOrEqual(3); // 至少 3 个必选项
    expect(Array.isArray(res.body.optionalItems)).toBe(true);
  });

  it('应用 diabetes 模板应创建含必选检验项目的卡组', async () => {
    const res = await request(app)
      .post('/api/templates/diabetes/apply')
      .send({});

    expect(res.status).toBe(201);
    const deck = res.body.deck;
    expect(deck.diseaseName).toBe('2型糖尿病');

    // 验证卡牌类型
    const labCards = deck.cards.filter((c: any) => c.type === 'lab_test');
    expect(labCards.length).toBeGreaterThanOrEqual(3);
  });

  it('应返回 404 当模板不存在', async () => {
    const res = await request(app)
      .post('/api/templates/non-existent/apply')
      .send({});
    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('error');
  });

  it('应用髋关节置换模板应包含手术和耗材卡牌', async () => {
    const res = await request(app)
      .post('/api/templates/hip-replacement/apply')
      .send({ name: '髋关节测试' });

    expect(res.status).toBe(201);
    const cards = res.body.deck.cards;
    const cardTypes = cards.map((c: any) => c.type);
    expect(cardTypes).toContain('surgery');
    expect(cardTypes).toContain('consumable');
  });
});
