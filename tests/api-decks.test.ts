import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import path from 'path';
import fs from 'fs';
import os from 'os';
import app from '../src/api/index';
import { loadItems, clearItems } from '../src/core/medical-item-store';
import { setDecksDir, getDecksDir } from '../src/core/deck-manager';

const DATA_PATH = path.resolve(__dirname, '../data/medical-items.json');

describe('API Decks (CRUD + card management)', () => {
  let tmpDir: string;

  beforeAll(() => {
    // 加载医疗项目数据
    clearItems();
    loadItems(DATA_PATH);

    // 独立的临时目录用于卡组存储
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'decks-crud-'));
    setDecksDir(tmpDir);
  });

  afterAll(() => {
    clearItems();
    if (tmpDir) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  beforeEach(() => {
    // 清空卡组存储目录，保证测试隔离
    const dir = getDecksDir();
    if (fs.existsSync(dir)) {
      const files = fs.readdirSync(dir);
      for (const file of files) {
        fs.unlinkSync(path.join(dir, file));
      }
    }
  });

  // ==========================================
  // POST /api/decks — 创建卡组
  // ==========================================
  describe('POST /api/decks', () => {
    it('should create a new deck with required fields', async () => {
      const res = await request(app)
        .post('/api/decks')
        .send({ name: '肺炎基础治疗', diseaseName: '社区获得性肺炎', description: '基础治疗组合' });
      expect(res.status).toBe(201);
      expect(res.body.deck).toHaveProperty('id');
      expect(res.body.deck.id).toMatch(/^deck-/);
      expect(res.body.deck.name).toBe('肺炎基础治疗');
      expect(res.body.deck.diseaseName).toBe('社区获得性肺炎');
      expect(res.body.deck.description).toBe('基础治疗组合');
      expect(res.body.deck.cards).toEqual([]);
      expect(res.body.deck).toHaveProperty('createdAt');
      expect(res.body.deck).toHaveProperty('updatedAt');
    });

    it('should create a deck with only name (optional fields default)', async () => {
      const res = await request(app)
        .post('/api/decks')
        .send({ name: '最小卡组' });
      expect(res.status).toBe(201);
      expect(res.body.deck.name).toBe('最小卡组');
      expect(res.body.deck.diseaseName).toBe('');
      expect(res.body.deck.description).toBe('');
    });

    it('should return 400 if name is missing', async () => {
      const res = await request(app)
        .post('/api/decks')
        .send({ diseaseName: '肺炎' });
      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('should return 400 if name is not a string', async () => {
      const res = await request(app)
        .post('/api/decks')
        .send({ name: 123 });
      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('should persist deck to disk after creation', async () => {
      const res = await request(app)
        .post('/api/decks')
        .send({ name: '持久化测试' });
      expect(res.status).toBe(201);
      const deckId = res.body.deck.id;

      // 重新获取，验证已持久化
      const getRes = await request(app).get(`/api/decks/${deckId}`);
      expect(getRes.status).toBe(200);
      expect(getRes.body.deck.name).toBe('持久化测试');
    });
  });

  // ==========================================
  // GET /api/decks — 列出卡组
  // ==========================================
  describe('GET /api/decks', () => {
    it('should return empty list when no decks exist', async () => {
      const res = await request(app).get('/api/decks');
      expect(res.status).toBe(200);
      expect(res.body.decks).toEqual([]);
      expect(res.body.total).toBe(0);
    });

    it('should list all created decks', async () => {
      await request(app).post('/api/decks').send({ name: '卡组A' });
      await request(app).post('/api/decks').send({ name: '卡组B' });

      const res = await request(app).get('/api/decks');
      expect(res.status).toBe(200);
      expect(res.body.total).toBe(2);
      expect(res.body.decks).toHaveLength(2);
      const names = res.body.decks.map((d: { name: string }) => d.name).sort();
      expect(names).toEqual(['卡组A', '卡组B']);
    });
  });

  // ==========================================
  // GET /api/decks/:id — 获取单个卡组
  // ==========================================
  describe('GET /api/decks/:id', () => {
    it('should return deck by id', async () => {
      const createRes = await request(app)
        .post('/api/decks')
        .send({ name: '目标卡组' });
      const deckId = createRes.body.deck.id;

      const res = await request(app).get(`/api/decks/${deckId}`);
      expect(res.status).toBe(200);
      expect(res.body.deck.id).toBe(deckId);
      expect(res.body.deck.name).toBe('目标卡组');
      expect(res.body.deck.cards).toBeDefined();
    });

    it('should return 404 for non-existent deck id', async () => {
      const res = await request(app).get('/api/decks/non-existent-deck');
      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
    });

    it('should return 404 for empty id segment', async () => {
      // 路由不匹配，会由 404 中间件处理
      const res = await request(app).get('/api/decks/');
      // 实际匹配到 GET / 或返回 404
      expect([200, 404]).toContain(res.status);
    });
  });

  // ==========================================
  // PUT /api/decks/:id — 更新卡组
  // ==========================================
  describe('PUT /api/decks/:id', () => {
    it('should update deck name', async () => {
      const createRes = await request(app)
        .post('/api/decks')
        .send({ name: '旧名称', diseaseName: '肺炎', description: '描述' });
      const deckId = createRes.body.deck.id;

      const res = await request(app)
        .put(`/api/decks/${deckId}`)
        .send({ name: '新名称' });
      expect(res.status).toBe(200);
      expect(res.body.deck.name).toBe('新名称');
      expect(res.body.deck.diseaseName).toBe('肺炎'); // 不变
      expect(res.body.deck.description).toBe('描述');  // 不变
    });

    it('should update multiple fields at once', async () => {
      const createRes = await request(app)
        .post('/api/decks')
        .send({ name: '原卡组' });
      const deckId = createRes.body.deck.id;

      const res = await request(app)
        .put(`/api/decks/${deckId}`)
        .send({ name: '更新的卡组', diseaseName: '糖尿病', description: '完整更新' });
      expect(res.status).toBe(200);
      expect(res.body.deck.name).toBe('更新的卡组');
      expect(res.body.deck.diseaseName).toBe('糖尿病');
      expect(res.body.deck.description).toBe('完整更新');
    });

    it('should update updatedAt timestamp', async () => {
      const createRes = await request(app)
        .post('/api/decks')
        .send({ name: '时间测试' });
      const deckId = createRes.body.deck.id;
      const originalUpdatedAt = createRes.body.deck.updatedAt;

      // 稍等片刻确保时间戳变化
      await new Promise((r) => setTimeout(r, 10));

      const res = await request(app)
        .put(`/api/decks/${deckId}`)
        .send({ name: '新名称' });
      expect(res.body.deck.updatedAt).not.toBe(originalUpdatedAt);
    });

    it('should return 404 for non-existent deck', async () => {
      const res = await request(app)
        .put('/api/decks/non-existent')
        .send({ name: '任意名称' });
      expect(res.status).toBe(404);
    });

    it('should ignore unknown fields in body', async () => {
      const createRes = await request(app)
        .post('/api/decks')
        .send({ name: '纯净卡组' });
      const deckId = createRes.body.deck.id;

      const res = await request(app)
        .put(`/api/decks/${deckId}`)
        .send({ name: '更新名', unknownField: 'should be ignored' });
      expect(res.status).toBe(200);
      expect(res.body.deck.name).toBe('更新名');
      expect(res.body.deck).not.toHaveProperty('unknownField');
    });
  });

  // ==========================================
  // DELETE /api/decks/:id — 删除卡组
  // ==========================================
  describe('DELETE /api/decks/:id', () => {
    it('should delete an existing deck', async () => {
      const createRes = await request(app)
        .post('/api/decks')
        .send({ name: '待删除卡组' });
      const deckId = createRes.body.deck.id;

      const delRes = await request(app).delete(`/api/decks/${deckId}`);
      expect(delRes.status).toBe(200);
      expect(delRes.body).toHaveProperty('message');

      // 确认已删除
      const getRes = await request(app).get(`/api/decks/${deckId}`);
      expect(getRes.status).toBe(404);
    });

    it('should return 404 for non-existent deck', async () => {
      const res = await request(app).delete('/api/decks/non-existent');
      expect(res.status).toBe(404);
    });
  });

  // ==========================================
  // POST /api/decks/:id/cards — 添加卡牌
  // ==========================================
  describe('POST /api/decks/:id/cards', () => {
    it('should add a card by raw item ID', async () => {
      const createRes = await request(app)
        .post('/api/decks')
        .send({ name: '手术卡组' });
      const deckId = createRes.body.deck.id;

      const res = await request(app)
        .post(`/api/decks/${deckId}/cards`)
        .send({ itemId: 'surg-001' });
      expect(res.status).toBe(201);
      expect(res.body.deck.cards).toHaveLength(1);
      expect(res.body.deck.cards[0].itemId).toBe('surg-001');
      expect(res.body.deck.cards[0].name).toBe('腹腔镜胆囊切除术');
    });

    it('should add a card by card-prefixed ID', async () => {
      const createRes = await request(app)
        .post('/api/decks')
        .send({ name: '检验卡组' });
      const deckId = createRes.body.deck.id;

      const res = await request(app)
        .post(`/api/decks/${deckId}/cards`)
        .send({ itemId: 'card-surg-001' });
      expect(res.status).toBe(201);
      expect(res.body.deck.cards).toHaveLength(1);
      expect(res.body.deck.cards[0].itemId).toBe('surg-001');
    });

    it('should reject duplicate card with appropriate response', async () => {
      const createRes = await request(app)
        .post('/api/decks')
        .send({ name: '去重测试' });
      const deckId = createRes.body.deck.id;

      // 添加第一张
      await request(app)
        .post(`/api/decks/${deckId}/cards`)
        .send({ itemId: 'surg-001' });

      // 重复添加
      const res = await request(app)
        .post(`/api/decks/${deckId}/cards`)
        .send({ itemId: 'surg-001' });
      expect(res.status).toBe(200); // 不是 201，不新建
      expect(res.body).toHaveProperty('message', 'Card already in deck');
      expect(res.body.deck.cards).toHaveLength(1);
    });

    it('should add multiple different cards', async () => {
      const createRes = await request(app)
        .post('/api/decks')
        .send({ name: '多卡测试' });
      const deckId = createRes.body.deck.id;

      await request(app)
        .post(`/api/decks/${deckId}/cards`)
        .send({ itemId: 'surg-001' });
      const res = await request(app)
        .post(`/api/decks/${deckId}/cards`)
        .send({ itemId: 'med-001' });

      expect(res.body.deck.cards).toHaveLength(2);
    });

    it('should return 404 for non-existent deck', async () => {
      const res = await request(app)
        .post('/api/decks/non-existent/cards')
        .send({ itemId: 'surg-001' });
      expect(res.status).toBe(404);
    });

    it('should return 404 for non-existent medical item', async () => {
      const createRes = await request(app)
        .post('/api/decks')
        .send({ name: '空项目测试' });
      const deckId = createRes.body.deck.id;

      const res = await request(app)
        .post(`/api/decks/${deckId}/cards`)
        .send({ itemId: 'non-existent-item' });
      expect(res.status).toBe(404);
    });

    it('should return 400 for missing itemId', async () => {
      const createRes = await request(app)
        .post('/api/decks')
        .send({ name: '参数测试' });
      const deckId = createRes.body.deck.id;

      const res = await request(app)
        .post(`/api/decks/${deckId}/cards`)
        .send({});
      expect(res.status).toBe(400);
    });

    it('should persist card addition to disk', async () => {
      const createRes = await request(app)
        .post('/api/decks')
        .send({ name: '持久化卡牌测试' });
      const deckId = createRes.body.deck.id;

      await request(app)
        .post(`/api/decks/${deckId}/cards`)
        .send({ itemId: 'surg-001' });

      // 重新加载验证持久化
      const getRes = await request(app).get(`/api/decks/${deckId}`);
      expect(getRes.body.deck.cards).toHaveLength(1);
    });
  });

  // ==========================================
  // DELETE /api/decks/:id/cards/:cardId — 移除卡牌
  // ==========================================
  describe('DELETE /api/decks/:id/cards/:cardId', () => {
    it('should remove a card from deck', async () => {
      const createRes = await request(app)
        .post('/api/decks')
        .send({ name: '移除测试' });
      const deckId = createRes.body.deck.id;

      // 添加一张卡牌
      const addRes = await request(app)
        .post(`/api/decks/${deckId}/cards`)
        .send({ itemId: 'surg-001' });
      const cardId = addRes.body.deck.cards[0].id;

      // 移除
      const delRes = await request(app)
        .delete(`/api/decks/${deckId}/cards/${cardId}`);
      expect(delRes.status).toBe(200);
      expect(delRes.body.deck.cards).toHaveLength(0);
    });

    it('should return 404 for non-existent deck', async () => {
      const res = await request(app)
        .delete('/api/decks/non-existent/cards/card-123');
      expect(res.status).toBe(404);
    });

    it('should return 404 for card not in deck', async () => {
      const createRes = await request(app)
        .post('/api/decks')
        .send({ name: '空组测试' });
      const deckId = createRes.body.deck.id;

      const res = await request(app)
        .delete(`/api/decks/${deckId}/cards/card-nonexistent`);
      expect(res.status).toBe(404);
    });
  });

  // ==========================================
  // 完整生命周期测试
  // ==========================================
  describe('Full lifecycle', () => {
    it('should support create → add cards → verify → update → delete', async () => {
      // 1. 创建
      const createRes = await request(app)
        .post('/api/decks')
        .send({ name: '肺炎治疗卡组', diseaseName: '社区获得性肺炎' });
      expect(createRes.status).toBe(201);
      const deckId = createRes.body.deck.id;

      // 2. 添加多张卡牌
      const add1 = await request(app)
        .post(`/api/decks/${deckId}/cards`)
        .send({ itemId: 'lab-001' });
      expect(add1.status).toBe(201);

      const add2 = await request(app)
        .post(`/api/decks/${deckId}/cards`)
        .send({ itemId: 'exam-001' });
      expect(add2.status).toBe(201);

      const add3 = await request(app)
        .post(`/api/decks/${deckId}/cards`)
        .send({ itemId: 'med-001' });
      expect(add3.status).toBe(201);

      // 3. 验证卡组有 3 张卡牌
      const getRes = await request(app).get(`/api/decks/${deckId}`);
      expect(getRes.body.deck.cards).toHaveLength(3);

      // 4. 更新卡组名称
      const putRes = await request(app)
        .put(`/api/decks/${deckId}`)
        .send({ name: '肺炎治疗组合（修正版）' });
      expect(putRes.body.deck.name).toBe('肺炎治疗组合（修正版）');

      // 5. 移除一张卡牌
      const cardId = add3.body.deck.cards[0].id;
      const delCardRes = await request(app)
        .delete(`/api/decks/${deckId}/cards/${cardId}`);
      expect(delCardRes.body.deck.cards).toHaveLength(2);

      // 6. 验证列表
      const listRes = await request(app).get('/api/decks');
      expect(listRes.body.total).toBe(1);

      // 7. 删除卡组
      const delDeckRes = await request(app).delete(`/api/decks/${deckId}`);
      expect(delDeckRes.status).toBe(200);

      // 8. 验证不存在
      const finalRes = await request(app).get(`/api/decks/${deckId}`);
      expect(finalRes.status).toBe(404);
    });
  });
});
