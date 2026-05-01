#!/usr/bin/env node
// ============================================================
// Pathway-Deck CLI — 命令行卡组检查与模板管理工具
// ============================================================
// 使用方式：
//   pathway-deck template:list
//   pathway-deck template:apply <templateId> [-o <output>]
//   pathway-deck deck:check <file> -t <templateId> [-j]
//   pathway-deck report:generate <file> -t <templateId> [-o <output>]
// ============================================================

import { Command } from 'commander';
import fs from 'fs';
import path from 'path';
import { loadItems, getItemById } from './core/medical-item-store';
import { createCard } from './core/card-factory';
import { createDeck, addCardToDeck } from './core/deck-manager';
import { ComplianceChecker } from './core/rule-engine/orchestrator';
import { Deck, Template, ComplianceResult } from './types';

// ----- 路径常量 -----

/** 数据文件目录（相对 CWD，与 API 一致） */
function dataDir(): string {
  return path.resolve(process.cwd(), 'data');
}

function itemsPath(): string {
  return path.resolve(dataDir(), 'medical-items.json');
}

function templatesDir(): string {
  return path.resolve(dataDir(), 'templates');
}

// ----- 初始化 -----

let _loaded = false;

function ensureDataLoaded(): void {
  if (_loaded) return;
  const ip = itemsPath();
  if (!fs.existsSync(ip)) {
    console.error(`错误：诊疗项目数据文件不存在: ${ip}`);
    console.error(`请在工作目录（含 data/ 目录）下运行此命令。`);
    process.exit(1);
  }
  loadItems(ip);
  _loaded = true;
}

// ----- 模板加载 -----

function collectTemplateFiles(): string[] {
  const dir = templatesDir();
  if (!fs.existsSync(dir)) {
    console.error(`错误：模板目录不存在: ${dir}`);
    return [];
  }
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => path.join(dir, f));
}

function loadTemplate(filePath: string): Template {
  return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Template;
}

function loadTemplateById(id: string): Template | undefined {
  const files = collectTemplateFiles();
  for (const file of files) {
    const tpl = loadTemplate(file);
    if (tpl.id === id) return tpl;
  }
  return undefined;
}

function loadDeckFromFile(filePath: string): Deck {
  const absPath = path.resolve(filePath);
  if (!fs.existsSync(absPath)) {
    console.error(`错误：文件不存在: ${absPath}`);
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(absPath, 'utf-8')) as Deck;
}

// ----- 输出格式化 -----

function severityLabel(severity: string): string {
  switch (severity) {
    case 'error':
      return '⚠ 错误';
    case 'warning':
      return '◆ 警告';
    case 'info':
      return '◇ 提示';
    default:
      return severity;
  }
}

function printComplianceResult(result: ComplianceResult): void {
  console.log('');
  console.log('='.repeat(56));
  console.log('  合规检查结果');
  console.log('='.repeat(56));
  console.log('');
  console.log(`  状态:     ${result.passed ? '✓ 通过' : '✗ 未通过'}`);
  console.log(`  违规总数: ${result.summary.totalViolations}`);
  console.log(`  错误:     ${result.summary.errors}`);
  console.log(`  警告:     ${result.summary.warnings}`);
  console.log(`  提示:     ${result.summary.infos}`);
  console.log(`  卡牌数:   ${result.summary.cardCount}`);
  console.log(`  总价:     ¥${result.summary.totalPrice.toFixed(2)}`);
  console.log(`  规则通过: ${result.summary.passedChecks}/${result.summary.totalChecks}`);

  if (result.violations.length > 0) {
    console.log('');
    console.log('  ── 违规详情 ──');
    for (const v of result.violations) {
      console.log(`  ${severityLabel(v.severity)}  ${v.code}: ${v.message}`);
      if (v.cards.length > 0) {
        const cardNames = v.cards.map((c) => c.name).join(', ');
        console.log(`          涉及卡牌: ${cardNames}`);
      }
    }
  }
}

function printTemplateList(templates: Template[]): void {
  console.log('');
  console.log('='.repeat(70));
  console.log('  临床路径模板列表');
  console.log('='.repeat(70));
  console.log('');
  console.log(
    `  ${'ID'.padEnd(22)}${'病种'.padEnd(16)}${'科室'.padEnd(10)}${'必选'}  ${'可选'}  ${'限价'}`
  );
  console.log('  ' + '─'.repeat(64));
  for (const tpl of templates) {
    console.log(
      `  ${tpl.id.padEnd(20)} ${tpl.diseaseName.padEnd(14)} ${tpl.department.padEnd(8)} ` +
        `${String(tpl.requiredItemIds.length).padStart(4)}  ${String(tpl.optionalItemIds.length).padStart(4)}  ¥${tpl.priceLimit}`
    );
  }
  console.log('');
  console.log(`  共 ${templates.length} 个模板`);
}

function printDeckSummary(deck: Deck): void {
  console.log('');
  console.log('='.repeat(50));
  console.log('  卡组信息');
  console.log('='.repeat(50));
  console.log('');
  console.log(`  名称:     ${deck.name}`);
  console.log(`  ID:       ${deck.id}`);
  console.log(`  病种:     ${deck.diseaseName || '(未指定)'}`);
  console.log(`  说明:     ${deck.description || '(无)'}`);
  console.log(`  卡牌数:   ${deck.cards.length} 张`);
  const totalPrice = deck.cards.reduce((sum, c) => sum + c.price, 0);
  console.log(`  总价:     ¥${totalPrice.toFixed(2)}`);
  console.log(`  创建:     ${deck.createdAt}`);
  console.log(`  更新:     ${deck.updatedAt}`);
  if (deck.cards.length > 0) {
    console.log('');
    console.log('  卡牌清单:');
    for (const card of deck.cards) {
      console.log(`    ${card.name.padEnd(24)} ¥${String(card.price).padStart(8)}  ${card.department}`);
    }
  }
}

// ============================================================
// CLI 定义
// ============================================================

const program = new Command();

program
  .name('pathway-deck')
  .description('临床路径卡牌构筑器 — 命令行卡组检查与模板管理工具')
  .version('0.1.0');

// ----- template:list — 列出所有模板 -----

program
  .command('template:list')
  .description('列出所有预置临床路径模板')
  .option('-j, --json', '以 JSON 格式输出')
  .action((options: { json?: boolean }) => {
    ensureDataLoaded();
    const files = collectTemplateFiles();
    const templates = files.map(loadTemplate);

    if (options.json) {
      console.log(
        JSON.stringify(
          templates.map((t) => ({
            id: t.id,
            name: t.name,
            diseaseName: t.diseaseName,
            department: t.department,
            requiredCount: t.requiredItemIds.length,
            optionalCount: t.optionalItemIds.length,
            ruleCount: t.rules.length,
            priceLimit: t.priceLimit,
            description: t.description,
          })),
          null,
          2
        )
      );
    } else {
      printTemplateList(templates);
    }
  });

// ----- template:apply — 从模板创建卡组 JSON -----

program
  .command('template:apply')
  .description('从预置模板创建新卡组（含必选项目），输出 JSON 文件或到终端')
  .argument('<templateId>', '模板 ID（如 pneumonia, diabetes）')
  .option('-o, --output <path>', '输出文件路径（默认输出到终端）')
  .option('--name <name>', '卡组名称（默认："{病种} 卡组"）')
  .action((templateId: string, options: { output?: string; name?: string }) => {
    ensureDataLoaded();
    const tpl = loadTemplateById(templateId);
    if (!tpl) {
      console.error(`错误：未找到模板 "${templateId}"`);
      console.error('使用 "pathway-deck template:list" 查看可用模板');
      process.exit(1);
    }

    const deckName = options.name || `${tpl.diseaseName} 卡组`;
    let deck = createDeck(deckName, tpl.diseaseName, tpl.description);

    // 将必选项目转换为卡牌加入卡组
    for (const itemId of tpl.requiredItemIds) {
      const item = getItemById(itemId);
      if (item) {
        const card = createCard(item);
        deck = addCardToDeck(deck, card);
      } else {
        console.warn(`  警告：项目 ID "${itemId}" 未在数据中找到，已跳过`);
      }
    }

    if (options.output) {
      const outPath = path.resolve(options.output);
      // 确保输出目录存在
      const outDir = path.dirname(outPath);
      if (!fs.existsSync(outDir)) {
        fs.mkdirSync(outDir, { recursive: true });
      }
      fs.writeFileSync(outPath, JSON.stringify(deck, null, 2), 'utf-8');
      console.log(`卡组已保存到: ${outPath}`);
      console.log(`卡组名称: ${deck.name}`);
      console.log(`卡牌数量: ${deck.cards.length} 张（必选项目）`);
      console.log(`可选项目: ${tpl.optionalItemIds.length} 项`);
      console.log(`提示：使用 "pathway-deck deck:check ${outPath} -t ${templateId}" 进行合规检查`);
    } else {
      console.log(JSON.stringify(deck, null, 2));
    }
  });

// ----- deck:check — 从 JSON 文件加载卡组并运行合规检查 -----

program
  .command('deck:check')
  .description('从 JSON 文件加载卡组并运行合规检查')
  .argument('<file>', '卡组 JSON 文件路径')
  .option('-t, --template <id>', '指定模板 ID 进行合规检查')
  .option('-j, --json', '以 JSON 格式输出检查结果')
  .action((file: string, options: { template?: string; json?: boolean }) => {
    ensureDataLoaded();
    const deck = loadDeckFromFile(file);

    if (options.template) {
      const tpl = loadTemplateById(options.template);
      if (!tpl) {
        console.error(`错误：未找到模板 "${options.template}"`);
        console.error('使用 "pathway-deck template:list" 查看可用模板');
        process.exit(1);
      }

      const checker = new ComplianceChecker();
      const result = checker.check(deck, tpl);

      if (options.json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        printDeckSummary(deck);
        console.log(`\n  检查模板: ${tpl.name}（${tpl.diseaseName}）`);
        printComplianceResult(result);
      }
    } else {
      // 未指定模板，仅输出卡组信息
      if (options.json) {
        console.log(JSON.stringify({ deck }, null, 2));
      } else {
        printDeckSummary(deck);
        console.log('');
        console.log('  提示: 使用 -t <templateId> 指定模板进行合规检查');
      }
    }
  });

// ----- report:generate — 从卡组生成 Markdown 合规报告 -----

program
  .command('report:generate')
  .description('从卡组 JSON 文件生成 Markdown 格式的合规检查报告')
  .argument('<file>', '卡组 JSON 文件路径')
  .option('-t, --template <id>', '指定模板 ID 进行合规检查（必填）')
  .option('-o, --output <path>', '输出 Markdown 文件路径（默认输出到终端）')
  .action(
    (file: string, options: { template?: string; output?: string }) => {
      ensureDataLoaded();

      if (!options.template) {
        console.error('错误：必须使用 -t <templateId> 指定模板 ID');
        process.exit(1);
      }

      const deck = loadDeckFromFile(file);
      const tpl = loadTemplateById(options.template);

      if (!tpl) {
        console.error(`错误：未找到模板 "${options.template}"`);
        console.error('使用 "pathway-deck template:list" 查看可用模板');
        process.exit(1);
      }

      const checker = new ComplianceChecker();
      const result = checker.check(deck, tpl);
      const totalPrice = deck.cards.reduce((sum, c) => sum + c.price, 0);

      // ---- 构建 Markdown ----

      const lines: string[] = [];

      lines.push('# 合规检查报告');
      lines.push('');
      lines.push('## 卡组信息');
      lines.push('');
      lines.push('| 项目 | 内容 |');
      lines.push('|------|------|');
      lines.push(`| 卡组名称 | ${deck.name} |`);
      lines.push(`| 关联病种 | ${deck.diseaseName || '(未指定)'} |`);
      lines.push(`| 路径模板 | ${tpl.name}（${tpl.diseaseName}） |`);
      lines.push(`| 模板科室 | ${tpl.department} |`);
      lines.push(`| 卡牌数量 | ${deck.cards.length} 张 |`);
      lines.push(`| 卡组总价 | ¥${totalPrice.toFixed(2)} |`);
      lines.push(`| 合规状态 | ${result.passed ? '✅ 通过' : '❌ 未通过'} |`);
      lines.push(`| 生成时间 | ${new Date().toISOString().replace('T', ' ').slice(0, 19)} |`);
      lines.push('');
      lines.push('## 检查摘要');
      lines.push('');
      lines.push('| 指标 | 数值 |');
      lines.push('|------|------|');
      lines.push(`| 违规总数 | ${result.summary.totalViolations} |`);
      lines.push(`| 错误级别 | ${result.summary.errors} |`);
      lines.push(`| 警告级别 | ${result.summary.warnings} |`);
      lines.push(`| 提示级别 | ${result.summary.infos} |`);
      lines.push(`| 规则通过率 | ${result.summary.passedChecks} / ${result.summary.totalChecks} |`);
      lines.push('');

      // 违规详情
      lines.push('## 违规详情');
      lines.push('');

      if (result.violations.length === 0) {
        lines.push('✅ **未发现违规。**');
        lines.push('');
      } else {
        const sevLabel: Record<string, string> = {
          error: '🔴 错误',
          warning: '🟡 警告',
          info: '🔵 提示',
        };

        for (const v of result.violations) {
          lines.push(`### [${sevLabel[v.severity] || v.severity}] ${v.code}`);
          lines.push('');
          lines.push(`**说明**：${v.message}`);
          lines.push('');
          if (v.cards.length > 0) {
            lines.push('**涉及卡牌**：');
            for (const card of v.cards) {
              lines.push(`- ${card.name}（¥${card.price.toFixed(2)}）`);
            }
            lines.push('');
          }
        }
      }

      // 卡牌清单
      lines.push('## 卡牌清单');
      lines.push('');
      lines.push('| # | 名称 | 类型 | 价格 | 科室 |');
      lines.push('|---|------|------|------|------|');
      deck.cards.forEach((card, i) => {
        lines.push(
          `| ${i + 1} | ${card.name} | ${card.type} | ¥${card.price.toFixed(2)} | ${card.department} |`
        );
      });
      lines.push('');
      lines.push(`**合计**：${deck.cards.length} 张，¥${totalPrice.toFixed(2)}`);
      lines.push('');
      lines.push('---');
      lines.push('*报告由 Pathway-Deck CLI 自动生成*');

      const markdown = lines.join('\n');

      if (options.output) {
        const outPath = path.resolve(options.output);
        const outDir = path.dirname(outPath);
        if (!fs.existsSync(outDir)) {
          fs.mkdirSync(outDir, { recursive: true });
        }
        fs.writeFileSync(outPath, markdown, 'utf-8');
        console.log(`报告已保存到: ${outPath}`);
      } else {
        console.log(markdown);
      }
    }
  );

// ----- 启动 -----

program.parse(process.argv);
