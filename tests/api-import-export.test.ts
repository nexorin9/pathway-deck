import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import path from 'path';
import fs from 'fs';
import os from 'os';
import app from '../src/api/index';
import { loadItems, clearItems } from '../src/core/medical-item-store';
import { setDecksDir, getDecksDir } from '../src/core/deck-manager';

const DATA_PATH = path.resolve(__dirname, '../data/medical-items.json');

describe('API Import/Export', () => {
  let tmpDir: string;
  let deckId: string;

  beforeAll(() => {
    clearItems();
    loadItems(DATA_PATH);

    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'decks-import-export-'));
    setDecksDir(tmpDir);
  });

  afterAll(() => {
    clearItems();
    if (tmpDir) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  beforeEach(() => {
    const dir = getDecksDir();
    if (fs.existsSync(dir)) {
      const files = fs.readdirSync(dir);
      for (const file of files) {
        fs.unlinkSync(path.join(dir, file));
      }
    }
  });

  // 创建测试卡组（辅助函数）
  async function createTestDeck(): Promise<string> {
    const createRes = await request(app)
      .post('/api/decks')
      .send({ name: '肺炎治疗卡组', diseaseName: '社区获得性肺炎', description: '基础治疗' });
    const id = createRes.body.deck.id;

    await request(app).post(`/api/decks/${id}/cards`).send({ itemId: 'exam-001' });
    await request(app).post(`/api/decks/${id}/cards`).send({ itemId: 'med-001' });
    await request(app).post(`/api/decks/${id}/cards`).send({ itemId: 'lab-001' });

    return id;
  }

  // ==========================================
  // GET /api/decks/:id/export — 导出 JSON
  // ==========================================
  describe('GET /api/decks/:id/export (JSON export)', () => {
    it('should export deck with format marker and version', async () => {
      const id = await createTestDeck();

      const res = await request(app).get(`/api/decks/${id}/export`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('format', 'pathway-deck-export');
      expect(res.body).toHaveProperty('version', 1);
      expect(res.body).toHaveProperty('exportedAt');
      expect(res.body).toHaveProperty('deck');
    });

    it('should include deck data in export', async () => {
      const id = await createTestDeck();

      const res = await request(app).get(`/api/decks/${id}/export`);
      expect(res.body.deck.name).toBe('肺炎治疗卡组');
      expect(res.body.deck.diseaseName).toBe('社区获得性肺炎');
      expect(res.body.deck.cards).toHaveLength(3);
    });

    it('should include check result when templateId is provided', async () => {
      const id = await createTestDeck();

      const res = await request(app).get(`/api/decks/${id}/export?templateId=pneumonia`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('checkResult');
      expect(res.body).toHaveProperty('templateInfo');
      expect(res.body.templateInfo.id).toBe('pneumonia');
      expect(res.body.checkResult).toHaveProperty('passed');
      expect(res.body.checkResult).toHaveProperty('violations');
    });

    it('should not include check result when template does not exist', async () => {
      const id = await createTestDeck();

      const res = await request(app).get(`/api/decks/${id}/export?templateId=nonexistent`);
      expect(res.status).toBe(200);
      expect(res.body).not.toHaveProperty('checkResult');
    });

    it('should return 404 for non-existent deck', async () => {
      const res = await request(app).get('/api/decks/non-existent/export');
      expect(res.status).toBe(404);
    });
  });

  // ==========================================
  // POST /api/decks/import — 导入 JSON
  // ==========================================
  describe('POST /api/decks/import (JSON import)', () => {
    it('should import a valid export JSON', async () => {
      const id = await createTestDeck();

      // 先导出
      const exportRes = await request(app).get(`/api/decks/${id}/export`);
      const exportData = exportRes.body;

      // 导入
      const importRes = await request(app)
        .post('/api/decks/import')
        .send(exportData);
      expect(importRes.status).toBe(201);
      expect(importRes.body).toHaveProperty('message', '卡组已成功导入');
      expect(importRes.body).toHaveProperty('deck');
      expect(importRes.body).toHaveProperty('importedCards', 3);
      expect(importRes.body.deck.name).toBe('肺炎治疗卡组');
      expect(importRes.body.deck.diseaseName).toBe('社区获得性肺炎');
    });

    it('should import via exportData wrapper format', async () => {
      const id = await createTestDeck();
      const exportRes = await request(app).get(`/api/decks/${id}/export`);

      // 使用 { exportData: ... } 包裹格式
      const importRes = await request(app)
        .post('/api/decks/import')
        .send({ exportData: exportRes.body });
      expect(importRes.status).toBe(201);
      expect(importRes.body.deck.cards).toHaveLength(3);
    });

    it('should reject data without format marker', async () => {
      const res = await request(app)
        .post('/api/decks/import')
        .send({ deck: { name: '无效卡组', cards: [] } });
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('格式标记');
    });

    it('should reject data with empty name', async () => {
      const res = await request(app)
        .post('/api/decks/import')
        .send({
          format: 'pathway-deck-export',
          version: 1,
          deck: { name: '', cards: [] },
        });
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('名称');
    });

    it('should reject data without deck field', async () => {
      const res = await request(app)
        .post('/api/decks/import')
        .send({
          format: 'pathway-deck-export',
          version: 1,
        });
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('deck');
    });

    it('should reject data with invalid version', async () => {
      const res = await request(app)
        .post('/api/decks/import')
        .send({
          format: 'pathway-deck-export',
          version: 0,
          deck: { name: '测试卡组', cards: [] },
        });
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('版本号');
    });

    it('should reject data with cards missing required fields', async () => {
      const res = await request(app)
        .post('/api/decks/import')
        .send({
          format: 'pathway-deck-export',
          version: 1,
          deck: {
            name: '不完整卡组',
            cards: [{ id: 'card-1' }], // 缺少 name 和 price
          },
        });
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('缺少必要字段');
    });

    it('should reject data when cards is not an array', async () => {
      const res = await request(app)
        .post('/api/decks/import')
        .send({
          format: 'pathway-deck-export',
          version: 1,
          deck: { name: '测试', cards: 'not-array' },
        });
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('数组');
    });

    it('should reject completely empty object', async () => {
      const res = await request(app)
        .post('/api/decks/import')
        .send({});
      expect(res.status).toBe(400);
    });

    it('should persist imported deck to disk', async () => {
      const id = await createTestDeck();
      const exportRes = await request(app).get(`/api/decks/${id}/export`);

      const importRes = await request(app)
        .post('/api/decks/import')
        .send(exportRes.body);
      const importedDeckId = importRes.body.deck.id;

      // 验证持久化
      const getRes = await request(app).get(`/api/decks/${importedDeckId}`);
      expect(getRes.status).toBe(200);
      expect(getRes.body.deck.name).toBe('肺炎治疗卡组');
      expect(getRes.body.deck.cards).toHaveLength(3);
    });
  });

  // ==========================================
  // GET /api/decks/:id/export/csv — 导出 CSV
  // ==========================================
  describe('GET /api/decks/:id/export/csv (CSV export)', () => {
    it('should export CSV with correct headers and deck info', async () => {
      const id = await createTestDeck();

      const res = await request(app).get(`/api/decks/${id}/export/csv?templateId=pneumonia`);
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');

      const csvContent = res.text;
      expect(csvContent).toContain('项目名称');
      expect(csvContent).toContain('类别');
      expect(csvContent).toContain('价格');
      expect(csvContent).toContain('科室');
      expect(csvContent).toContain('肺炎治疗卡组');
      expect(csvContent).toContain('社区获得性肺炎');
    });

    it('should return 400 when templateId is missing', async () => {
      const id = await createTestDeck();

      const res = await request(app).get(`/api/decks/${id}/export/csv`);
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('templateId');
    });

    it('should return 404 for non-existent deck', async () => {
      const res = await request(app).get('/api/decks/non-existent/export/csv?templateId=pneumonia');
      expect(res.status).toBe(404);
    });

    it('should return 404 for non-existent template', async () => {
      const id = await createTestDeck();

      const res = await request(app).get(`/api/decks/${id}/export/csv?templateId=nonexistent`);
      expect(res.status).toBe(404);
    });

    it('should include card data and violation info in CSV', async () => {
      const id = await createTestDeck();

      const res = await request(app).get(`/api/decks/${id}/export/csv?templateId=pneumonia`);
      const csvContent = res.text;

      // 应该包含卡牌名称
      expect(csvContent).toContain('胸部CT平扫');
      expect(csvContent).toContain('头孢曲松钠注射液');
      expect(csvContent).toContain('血常规');

      // 应该包含违规汇总行（因为缺少必选项目肺炎模板会报违规）
      expect(csvContent).toContain('违规分类汇总');
    });
  });
});
