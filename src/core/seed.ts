import fs from 'fs';
import path from 'path';
import { MedicalItem, Template } from '@/types';
import { loadItems, getItemById } from '@/core/medical-item-store';

// ============================================================
// Seed — 初始数据加载与验证
// 用途：加载诊疗项目数据和预置临床路径模板，验证引用完整性
// 运行：npx tsx src/core/seed.ts
// ============================================================

/** 模板 JSON 文件所在目录 */
const TEMPLATES_DIR = path.resolve(process.cwd(), 'data/templates');
const ITEMS_SOURCE = path.resolve(process.cwd(), 'data/medical-items.json');

/**
 * 收集所有位于 TEMPLATES_DIR 下的一级 JSON 文件作为模板。
 * 跳过索引文件和非 JSON 文件。
 */
function collectTemplateFiles(): string[] {
  if (!fs.existsSync(TEMPLATES_DIR)) {
    console.warn(`[Seed] 警告：模板目录不存在: ${TEMPLATES_DIR}`);
    return [];
  }
  return fs
    .readdirSync(TEMPLATES_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => path.join(TEMPLATES_DIR, f));
}

/**
 * 加载并解析单个模板 JSON 文件。
 */
function loadTemplate(filePath: string): Template {
  const raw = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(raw) as Template;
}

/**
 * 收集模板中引用的所有项目 ID（去重）。
 */
function collectReferencedIds(templates: Template[]): Set<string> {
  const ids = new Set<string>();
  for (const tpl of templates) {
    for (const id of tpl.requiredItemIds) ids.add(id);
    for (const id of tpl.optionalItemIds) ids.add(id);
    for (const combo of tpl.forbiddenCombos) {
      for (const id of combo) ids.add(id);
    }
    for (const rule of tpl.rules) {
      for (const id of rule.targetIds) ids.add(id);
      // mutual_exclusion 额外查询 metadata
      if (rule.metadata) {
        const meta = rule.metadata as Record<string, unknown>;
        if (typeof meta.itemAId === 'string') ids.add(meta.itemAId);
        if (typeof meta.itemBId === 'string') ids.add(meta.itemBId);
      }
    }
  }
  return ids;
}

/**
 * 生成种子数据概览报告。
 */
function printSummary(items: MedicalItem[], templates: Template[]): void {
  const categories = [...new Set(items.map((i) => i.category))];
  const departments = [...new Set(items.map((i) => i.department))];
  const typeCounts: Record<string, number> = {};
  for (const item of items) {
    typeCounts[item.type] = (typeCounts[item.type] || 0) + 1;
  }

  console.log('');
  console.log('========================================');
  console.log('  Pathway-Deck Seed Data Summary');
  console.log('========================================');
  console.log('');
  console.log(`  项目总数:     ${items.length}`);
  console.log(`  类别数:       ${categories.length}`);
  console.log(`  科室数:       ${departments.length}`);
  console.log('');
  console.log('  按类型分布:');
  for (const [type, count] of Object.entries(typeCounts).sort()) {
    console.log(`    ${type.padEnd(16)} ${count}`);
  }
  console.log('');
  console.log(`  模板数量:     ${templates.length}`);
  for (const tpl of templates) {
    const totalRefs = tpl.requiredItemIds.length + tpl.optionalItemIds.length;
    console.log(`    - ${tpl.diseaseName}（${tpl.id}）: ${tpl.department}，${totalRefs} 项关联项目`);
  }
  console.log('');
  console.log(`  类别列表:     ${categories.join(', ')}`);
  console.log(`  科室列表:     ${departments.join(', ')}`);
  console.log('');
  console.log('  种子数据加载完成。');
  console.log('========================================');
}

function main(): void {
  console.log('[Seed] 开始加载种子数据...\n');

  // 1. 加载诊疗项目数据
  console.log(`[Seed] 加载项目数据: ${ITEMS_SOURCE}`);
  const items = loadItems(ITEMS_SOURCE);
  console.log(`[Seed] 已加载 ${items.length} 个诊疗项目\n`);

  // 2. 加载所有模板
  const templateFiles = collectTemplateFiles();
  console.log(`[Seed] 发现 ${templateFiles.length} 个模板文件`);
  const templates: Template[] = [];
  const errors: string[] = [];

  for (const file of templateFiles) {
    try {
      const tpl = loadTemplate(file);
      templates.push(tpl);
      console.log(`  [OK]   ${path.basename(file)} → ${tpl.name}`);
    } catch (err) {
      const msg = `模板文件 ${path.basename(file)} 解析失败: ${(err as Error).message}`;
      errors.push(msg);
      console.error(`  [ERR]  ${msg}`);
    }
  }

  // 3. 验证引用完整性
  console.log('\n[Seed] 验证模板引用完整性...');
  const referencedIds = collectReferencedIds(templates);
  let missingCount = 0;
  for (const id of referencedIds) {
    if (!getItemById(id)) {
      console.warn(`  [WARN] 模板引用的项目 ID 不存在: ${id}`);
      missingCount++;
    }
  }
  if (missingCount === 0) {
    console.log('  [OK]   所有模板引用的项目 ID 均有效');
  } else {
    console.warn(`  [WARN] 共 ${missingCount} 个引用 ID 在项目数据中未找到`);
  }

  // 4. 输出概览
  printSummary(items, templates);

  // 5. 汇总
  if (errors.length > 0) {
    console.error(`\n[Seed] 完成，但存在 ${errors.length} 个错误`);
    process.exit(1);
  }
  console.log('\n[Seed] 种子数据加载与验证通过。');
}

main();
