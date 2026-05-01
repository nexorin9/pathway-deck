import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import request from 'supertest';
import path from 'path';
import fs from 'fs';
import os from 'os';
import type { Response } from 'express';
import app from '../src/api/index';
import { loadItems, clearItems } from '../src/core/medical-item-store';
import { setDecksDir } from '../src/core/deck-manager';
import { errorHandler, AppError } from '../src/api/middleware/error-handler';

const DATA_PATH = path.resolve(__dirname, '../data/medical-items.json');

describe('API Server', () => {
  let tmpDeckDir: string;

  beforeAll(() => {
    // 加载真实测试数据
    clearItems();
    loadItems(DATA_PATH);

    // 使用临时目录隔离卡组文件写入
    tmpDeckDir = fs.mkdtempSync(path.join(os.tmpdir(), 'deck-api-test-'));
    setDecksDir(tmpDeckDir);
  });

  afterAll(() => {
    clearItems();
    // 清理卡组测试数据
    if (tmpDeckDir) {
      fs.rmSync(tmpDeckDir, { recursive: true, force: true });
    }
  });

  describe('GET /api/health', () => {
    it('should return 200 with status ok', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('status', 'ok');
      expect(res.body).toHaveProperty('timestamp');
    });
  });

  describe('CORS headers', () => {
    it('should include CORS headers', async () => {
      const res = await request(app).options('/api/health');
      expect(res.headers).toHaveProperty('access-control-allow-origin');
    });
  });

  describe('JSON body parsing', () => {
    it('should parse JSON request bodies and return structured response', async () => {
      const res = await request(app)
        .post('/api/check')
        .send({ deckId: 'test', templateId: 'test' });
      // 端点现在对不存在的卡组/模板返回结构化 JSON 错误
      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
      expect(typeof res.body.error).toBe('string');
    });
  });

  describe('GET /api/cards', () => {
    it('should return paginated card list with all items', async () => {
      const res = await request(app).get('/api/cards');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('items');
      expect(res.body).toHaveProperty('total');
      expect(res.body).toHaveProperty('page', 1);
      expect(res.body).toHaveProperty('pageSize', 20);
      expect(res.body).toHaveProperty('totalPages');
      expect(Array.isArray(res.body.items)).toBe(true);
      expect(res.body.total).toBeGreaterThan(0);
      // 验证卡牌结构
      if (res.body.items.length > 0) {
        const card = res.body.items[0];
        expect(card).toHaveProperty('id');
        expect(card).toHaveProperty('itemId');
        expect(card).toHaveProperty('name');
        expect(card).toHaveProperty('type');
        expect(card).toHaveProperty('price');
        expect(card).toHaveProperty('color');
        expect(card).toHaveProperty('department');
      }
    });

    it('should filter by category', async () => {
      const res = await request(app).get('/api/cards?category=' + encodeURIComponent('抗生素'));
      expect(res.status).toBe(200);
      for (const card of res.body.items) {
        expect(card.tags).toContain('药品');
      }
    });

    it('should filter by department', async () => {
      const res = await request(app).get('/api/cards?department=' + encodeURIComponent('检验科'));
      expect(res.status).toBe(200);
      expect(res.body.total).toBeGreaterThan(0);
      for (const card of res.body.items) {
        expect(card.department).toBe('检验科');
      }
    });

    it('should filter by type', async () => {
      const res = await request(app).get('/api/cards?type=surgery');
      expect(res.status).toBe(200);
      expect(res.body.total).toBeGreaterThan(0);
      for (const card of res.body.items) {
        expect(card.type).toBe('surgery');
      }
    });

    it('should search by keyword', async () => {
      const res = await request(app).get('/api/cards?keyword=' + encodeURIComponent('血糖'));
      expect(res.status).toBe(200);
      expect(res.body.total).toBeGreaterThan(0);
    });

    it('should paginate correctly', async () => {
      const res = await request(app).get('/api/cards?page=1&pageSize=5');
      expect(res.status).toBe(200);
      expect(res.body.items.length).toBeLessThanOrEqual(5);
      expect(res.body.page).toBe(1);
      expect(res.body.pageSize).toBe(5);
    });

    it('should handle page 2 correctly', async () => {
      const res = await request(app).get('/api/cards?page=2&pageSize=10');
      expect(res.status).toBe(200);
      expect(res.body.page).toBe(2);
    });

    it('should clamp page to minimum 1', async () => {
      const res = await request(app).get('/api/cards?page=0');
      expect(res.status).toBe(200);
      expect(res.body.page).toBe(1);
    });

    it('should clamp pageSize to maximum 100', async () => {
      const res = await request(app).get('/api/cards?pageSize=999');
      expect(res.status).toBe(200);
      expect(res.body.pageSize).toBe(100);
    });

    it('return empty items for non-matching filter', async () => {
      const res = await request(app).get('/api/cards?keyword=ZZZZNOTEXIST');
      expect(res.status).toBe(200);
      expect(res.body.items).toHaveLength(0);
      expect(res.body.total).toBe(0);
    });
  });

  describe('GET /api/cards/:id', () => {
    it('should return card by item ID (surg-001)', async () => {
      const res = await request(app).get('/api/cards/surg-001');
      expect(res.status).toBe(200);
      expect(res.body.card).toHaveProperty('itemId', 'surg-001');
      expect(res.body.card).toHaveProperty('name', '腹腔镜胆囊切除术');
      expect(res.body.card).toHaveProperty('color');
    });

    it('should return card by card- prefixed ID (card-surg-001)', async () => {
      const res = await request(app).get('/api/cards/card-surg-001');
      expect(res.status).toBe(200);
      expect(res.body.card).toHaveProperty('itemId', 'surg-001');
    });

    it('should return 404 for non-existent card', async () => {
      const res = await request(app).get('/api/cards/non-existent');
      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
    });
  });

  describe('GET /api/cards/categories', () => {
    it('should return categories with counts', async () => {
      const res = await request(app).get('/api/cards/categories');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('categories');
      expect(Array.isArray(res.body.categories)).toBe(true);
      expect(res.body.categories.length).toBeGreaterThan(0);
      // 验证类别结构
      const cat = res.body.categories[0];
      expect(cat).toHaveProperty('name');
      expect(cat).toHaveProperty('count');
      expect(typeof cat.count).toBe('number');
      expect(cat.count).toBeGreaterThan(0);
    });
  });

  describe('GET /api/cards/stats', () => {
    it('should return stats with correct structure', async () => {
      const res = await request(app).get('/api/cards/stats');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('totalCards');
      expect(typeof res.body.totalCards).toBe('number');
      expect(res.body.totalCards).toBeGreaterThan(0);

      // 类型分布
      expect(res.body).toHaveProperty('typeDistribution');
      expect(typeof res.body.typeDistribution).toBe('object');

      // 价格范围
      expect(res.body).toHaveProperty('priceRange');
      expect(res.body.priceRange).toHaveProperty('min');
      expect(res.body.priceRange).toHaveProperty('max');
      expect(res.body.priceRange.max).toBeGreaterThanOrEqual(res.body.priceRange.min);

      // 科室列表
      expect(res.body).toHaveProperty('departments');
      expect(Array.isArray(res.body.departments)).toBe(true);
    });
  });

  describe('Route stubs (other modules)', () => {
    it('GET /api/decks should return 200', async () => {
      const res = await request(app).get('/api/decks');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('decks');
    });

    it('POST /api/decks should return 201', async () => {
      const res = await request(app)
        .post('/api/decks')
        .send({ name: 'Test Deck' });
      expect(res.status).toBe(201);
    });

    it('POST /api/check should return 400 when body is empty (now validates)', async () => {
      const res = await request(app).post('/api/check').send({});
      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('POST /api/check/preview should return 400 when body is empty (now validates)', async () => {
      const res = await request(app).post('/api/check/preview').send({});
      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('GET /api/templates should return 200', async () => {
      const res = await request(app).get('/api/templates');
      expect(res.status).toBe(200);
    });
  });

  describe('Error handling', () => {
    it('should return 404 for unknown routes', async () => {
      const res = await request(app).get('/api/unknown');
      expect(res.status).toBe(404);
    });

    it('should handle malformed JSON gracefully', async () => {
      const res = await request(app)
        .post('/api/check')
        .set('Content-Type', 'application/json')
        .send('not-json');
      expect(res.status).toBe(400);
    });

    it('should return 500 for unhandled errors via errorHandler middleware', async () => {
      const mockReq = {} as any;
      const mockRes = {
        status: vi.fn().mockReturnThis() as unknown,
        json: vi.fn() as unknown,
      } as Response;
      const mockNext = vi.fn();
      const testError = new Error('Something unexpected broke');

      errorHandler(testError, mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Internal server error',
      });
    });

    it('should handle AppError with custom status via errorHandler', async () => {
      const mockReq = {} as any;
      const mockRes = {
        status: vi.fn().mockReturnThis() as unknown,
        json: vi.fn() as unknown,
      } as Response;
      const mockNext = vi.fn();
      const appError = new AppError(429, 'Too many requests');

      errorHandler(appError, mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(429);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Too many requests',
        details: undefined,
      });
    });

    it('should handle AppError with details', async () => {
      const mockReq = {} as any;
      const mockRes = {
        status: vi.fn().mockReturnThis() as unknown,
        json: vi.fn() as unknown,
      } as Response;
      const mockNext = vi.fn();
      const appError = new AppError(422, 'Validation failed', { field: 'name', reason: 'required' });

      errorHandler(appError, mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(422);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Validation failed',
        details: { field: 'name', reason: 'required' },
      });
    });
  });
});
