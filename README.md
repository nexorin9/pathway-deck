# Pathway-Deck：临床路径卡牌构筑器

Pathway-Deck 是一款面向医院医保办和临床科室培训人员的**临床路径培训工具**。它将临床路径中的诊疗项目（检查、检验、药品、手术、耗材、诊疗等）抽象为**可交互的卡牌**，通过集换式卡牌构筑的隐喻，帮助培训对象直观理解：

- 哪些诊疗项目**互斥**，不能同时选择
- 哪些项目**必选**，缺少会违规
- 各病种路径的**费用限制**和医保支付规则
- 不同科室之间的**项目协作关系**

**核心特色：** 确定性规则引擎（非 LLM）+ 交互式卡牌 Web 界面 + 可打印合规卡组报告，适合医保办培训、临床路径宣教、新入科医师带教等场景。

---

## 功能特性

- **卡牌化医疗项目**：将手术、检查、检验、药品、耗材、诊疗等 8 类诊疗项目表现为视觉化卡牌，按类型赋予不同色标，一目了然
- **确定性规则引擎**：内置互斥检查、必选检查、限价检查、诊断-项目匹配检查四大检查器，实时反馈违规信息
- **拖拽构筑卡组**：从卡牌池拖拽项目到构筑区，支持排序、移除、模板一键填充
- **假设分析模式**：临时修改规则参数，对比规则变更前后的违规差异，用于培训演示
- **预置临床路径模板**：内置 6 个常见病种路径（肺炎、糖尿病、髋关节置换、阑尾炎、剖宫产、冠心病介入），开箱即用
- **合规报告**：按严重度分组的违规详情、卡牌清单、费用汇总，支持浏览器打印/另存为 PDF
- **卡组导入导出**：JSON 格式完整导入导出，支持 CSV 合规摘要导出（兼容 Excel/WPS）
- **命令行工具**：无需启动 Web 界面，CLI 即可完成模板查看、卡组检查、报告生成

---

## 快速开始

### 环境要求

- Node.js >= 18
- npm >= 9

### 安装与运行

```bash
# 进入项目目录
cd pathway-deck

# 安装依赖
npm install

# 启动完整开发环境（API + 前端同时启动）
npm run dev

# 仅启动 API 后端（监听 http://localhost:3001）
npm run dev:api

# 仅启动前端开发服务器（监听 http://localhost:5173，自动代理 /api 请求到后端）
npm run dev:frontend
```

启动后访问 http://localhost:5173 进入应用。

### 运行测试

```bash
# 运行全部测试
npm test

# 带覆盖率报告
npx vitest run --coverage

# 监听模式（开发时持续运行）
npm run test:watch
```

当前测试覆盖：**395+ 测试用例**，规则引擎核心语句覆盖率 **100%**。

### 构建生产版本

```bash
npm run build
```

产物输出到 `src/frontend/dist/`（前端）和 `dist/`（后端）。

### 代码检查

```bash
npm run lint
```

---

## 使用指南

### 完整流程：选择模板 → 构筑卡组 → 合规检查 → 生成报告

#### 第一步：选择模板

1. 打开应用首页，在「预置模板」区域浏览 6 个病种模板
2. 点击任一模板卡片可查看完整规则详情（必选项目、互斥组合、限价信息）
3. 点击「应用模板」将模板内容加载到构筑区

或者点击「空白卡组」从零开始构筑。

#### 第二步：构筑卡组

1. **添加卡牌**：从左侧卡牌池拖拽诊疗项目到右侧构筑区
   - 使用过滤栏按科室、类别、关键词筛选卡牌
   - 分类选项卡可快速切换 8 种医疗类型
2. **排序调整**：在构筑区内拖拽卡牌调整顺序
3. **移除卡牌**：悬浮卡牌后点击右上角 × 按钮，或拖出构筑区
4. **编辑信息**：在构筑区顶部编辑卡组名称、关联病种和描述
5. **保存卡组**：点击「保存卡组」按钮将当前卡组持久化

#### 第三步：合规检查

1. 卡组变化后，规则检查面板**自动**在 500ms 后执行合规检查
2. 面板会实时显示：
   - ✅ 通过状态（含警告/提示计数）
   - ❌ 违规详情按严重度分组（error / warning / info）
3. 点击违规项，涉及卡牌会高亮闪烁（橘色脉冲动画）
4. 违规卡牌自动添加红色角标

**假设分析模式**：点击「规则编辑」按钮，在弹窗中临时修改限价金额、必选项目后运行假设分析，对比基准规则与假设规则的违规差异。

#### 第四步：查看报告

1. 合规检查完成后，点击「生成报告」按钮
2. 报告包含：
   - **卡组概览**：名称、病种、模板、卡牌数、总价、合规状态
   - **违规详情**：按严重度分组的违规表格（含级别色标、违规代码、涉及卡牌）
   - **卡牌清单**：按类型分组的全部卡牌（含分类小计、违规高亮行）
   - **费用汇总**：各分类费用小计与合计
3. 点击「打印报告」使用浏览器打印功能（可另存为 PDF）
4. 点击「关闭」返回构筑界面

### 卡组管理

- **我的卡组**：在导航栏「我的卡组」页面查看所有已保存卡组
- **打开**：点击卡组卡片在构筑器中打开
- **删除**：点击删除按钮，确认后移除
- **导出 JSON**：在构筑器中保存后，点击导出下载完整卡组数据
- **导出 CSV**：导出合规摘要（可在 Excel/WPS 中打开）
- **导入**：导入之前导出的 JSON 卡组文件

---

## 架构

```
pathway-deck/
├── src/
│   ├── types/                        # 核心 TypeScript 类型定义
│   │   └── index.ts                  # MedicalItem、Card、Deck、Template、ComplianceResult 等
│   ├── core/                         # 核心业务逻辑
│   │   ├── medical-item-store.ts     # 医疗项目数据层（JSON 加载、多条件查询、过滤）
│   │   ├── card-factory.ts           # 卡牌表示层（MedicalItem → Card 映射、颜色/图标/标签）
│   │   ├── deck-manager.ts           # 卡组生命周期管理（CRUD、克隆、持久化）
│   │   ├── seed.ts                   # 种子数据加载脚本（加载模板+项目数据到存储）
│   │   └── rule-engine/              # 确定性规则引擎
│   │       ├── orchestrator.ts       # 协调器：整合所有检查器、排序、去重、结果格式化
│   │       ├── mutual-exclusion.ts   # 互斥检查器：检测冲突诊疗项目组合
│   │       ├── mandatory-check.ts    # 必选检查器：严格必选/柔性必选/多选一
│   │       ├── price-limit.ts        # 限价检查器：总价限制/分类限制/医保分担比例
│   │       └── diagnosis-match.ts    # 诊断匹配检查器：Allow/Disallow 模式
│   ├── api/                          # Express REST API
│   │   ├── index.ts                  # 应用入口（CORS、路由挂载、错误处理）
│   │   ├── middleware/
│   │   │   └── error-handler.ts      # 错误处理中间件（AppError + 通用 Error）
│   │   └── routes/
│   │       ├── cards.ts              # 卡牌端点（分页查询、分类统计、单卡查询）
│   │       ├── decks.ts              # 卡组 CRUD 端点 + 导入导出
│   │       ├── check.ts              # 合规检查端点 + 假设分析预览
│   │       └── templates.ts          # 模板查询与应用端点
│   ├── frontend/                     # React 前端（Vite）
│   │   ├── main.tsx                  # 前端入口
│   │   ├── App.tsx                   # 路由配置
│   │   ├── api.ts                    # 前端 API 客户端
│   │   ├── context/
│   │   │   └── AppContext.tsx        # 全局状态管理（Toast、构建器状态、自动保存）
│   │   ├── components/               # UI 组件
│   │   │   ├── Card.tsx              # 卡牌组件（正反面、翻转动画、违规高亮）
│   │   │   ├── CardPool.tsx          # 卡牌池组件（网格展示、过滤、分类选项卡）
│   │   │   ├── DeckArea.tsx          # 构筑区组件（拖拽排序、卡组编辑）
│   │   │   ├── RulePanel.tsx         # 规则检查结果面板（违规列表、高亮交互）
│   │   │   ├── ComplianceReport.tsx   # 合规报告组件（全屏弹窗、打印）
│   │   │   ├── RuleEditor.tsx        # 规则编辑组件（假设分析模式）
│   │   │   ├── TemplateSelector.tsx   # 模板选择组件（卡片浏览、详情弹窗）
│   │   │   ├── Navbar.tsx            # 导航栏组件
│   │   │   └── Toast.tsx             # Toast 通知组件
│   │   ├── pages/                    # 页面组件
│   │   │   ├── HomePage.tsx          # 首页（欢迎横幅、快速开始、模板网格、最近卡组）
│   │   │   ├── BuilderPage.tsx       # 构筑器页面（卡牌池+构筑区+检查面板）
│   │   │   └── DeckListPage.tsx      # 卡组列表页面
│   │   ├── styles/                   # 全局样式系统
│   │   │   ├── variables.css         # CSS 自定义属性（颜色、间距、字体、暗色主题）
│   │   │   └── global.css            # CSS Reset、基础排版、工具类
│   │   └── utils/
│   │       └── retry.ts              # API 重试工具（指数退避 + jitter）
│   ├── cli.ts                        # CLI 命令行入口（commander）
│   └── types/index.ts                # 全项目共享类型定义
├── data/
│   ├── medical-items.json            # 82 条诊疗项目数据（8 大类，覆盖 6+ 科室）
│   └── templates/                    # 预置临床路径模板（JSON）
│       ├── pneumonia.json            # 社区获得性肺炎
│       ├── diabetes.json             # 2 型糖尿病
│       ├── hip-replacement.json      # 人工髋关节置换术
│       ├── appendicitis.json         # 急性阑尾炎（腹腔镜）
│       ├── cesarean.json             # 剖宫产
│       └── coronary-pci.json         # 冠心病介入治疗
├── tests/                            # 单元测试与集成测试
│   ├── medical-item-store.test.ts
│   ├── card-factory.test.ts
│   ├── deck-manager.test.ts
│   ├── api.test.ts
│   ├── api-decks.test.ts
│   ├── api-check-templates.test.ts
│   ├── api-import-export.test.ts
│   ├── frontend/
│   │   ├── Card.test.tsx
│   │   ├── CardPool.test.tsx
│   │   ├── DeckArea.test.tsx
│   │   ├── RulePanel.test.tsx
│   │   ├── RuleEditor.test.tsx
│   │   ├── ComplianceReport.test.tsx
│   │   ├── Navbar.test.tsx
│   │   └── HomePage.test.tsx
│   └── rule-engine/
│       ├── mutual-exclusion.test.ts
│       ├── mandatory-check.test.ts
│       ├── price-limit.test.ts
│       ├── orchestrator.test.ts
│       └── diagnosis-match.test.ts
├── bin/
│   └── pathway-deck.js               # CLI 入口包装器
├── package.json
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
├── .eslintrc.cjs
└── .env.example
```

### 模块说明

| 模块 | 路径 | 职责 |
|------|------|------|
| 类型定义 | `src/types/index.ts` | 全项目数据契约（MedicalItem、Card、Deck、Template、ConstraintRule、ComplianceResult） |
| 医疗项目存储 | `src/core/medical-item-store.ts` | JSON 文件加载、多条件 AND 过滤、分类/科室去重列表 |
| 卡牌工厂 | `src/core/card-factory.ts` | 项目→卡牌映射、类别色标（8 色）、中文标签、Emoji 图标 |
| 卡组管理器 | `src/core/deck-manager.ts` | 卡组 CRUD、克隆、JSON 文件持久化 |
| 规则引擎协调器 | `src/core/rule-engine/orchestrator.ts` | 整合所有检查器、违规排序/去重、摘要统计 |
| 互斥检查器 | `src/core/rule-engine/mutual-exclusion.ts` | 双索引映射检测冲突项目组合 |
| 必选检查器 | `src/core/rule-engine/mandatory-check.ts` | 严格必选/柔性必选/多选一三种模式 |
| 限价检查器 | `src/core/rule-engine/price-limit.ts` | 总价/分类限价、医保分担比例计算 |
| 诊断匹配检查器 | `src/core/rule-engine/diagnosis-match.ts` | Allow/Disallow 模式匹配 |
| API 服务 | `src/api/index.ts` | Express 应用入口、CORS、中间件链 |
| 卡牌 API | `src/api/routes/cards.ts` | 分页查询、过滤、分类统计 |
| 卡组 API | `src/api/routes/decks.ts` | 完整 CRUD + 添加/移除卡牌 |
| 合规检查 API | `src/api/routes/check.ts` | 合规检查 + 假设分析预览 |
| 模板 API | `src/api/routes/templates.ts` | 模板列表/详情/应用 |
| 前端组件 | `src/frontend/components/` | React UI 组件（卡牌、卡牌池、构筑区、检查面板、报告、规则编辑等） |
| 前端状态 | `src/frontend/context/AppContext.tsx` | 全局状态管理（Toast、自动保存、合规检查） |
| CLI | `src/cli.ts` | 命令行工具（commander，4 个命令） |

---

## 技术栈

| 层级 | 技术 | 用途 |
|------|------|------|
| 运行时 | **Node.js >= 18** | 运行环境 |
| 语言 | **TypeScript 5.3** (strict mode) | 全栈类型安全 |
| 后端框架 | **Express.js 4** | REST API 服务 |
| 前端框架 | **React 18** + TypeScript | 交互式 UI |
| 构建工具 | **Vite 5** | 前端开发服务器与构建 |
| 规则引擎 | **纯 TypeScript**（确定性规则） | 互斥/必选/限价/诊断匹配检查，无 LLM 依赖 |
| 拖拽交互 | **@dnd-kit** (core + sortable) | 卡牌拖拽构筑与排序 |
| 路由 | **react-router-dom 6** | 前端页面路由 |
| 测试框架 | **Vitest** + **Testing Library** | 单元测试与组件测试 |
| API 测试 | **supertest** | API 端点集成测试 |
| CLI | **commander** | 命令行参数解析 |
| 并行开发 | **concurrently** | 同时启动 API + 前端开发服务器 |
| 热重载 | **tsx** (watch mode) | 后端 TypeScript 热重载 |
| 代码检查 | **ESLint** + **typescript-eslint** | 代码质量与风格检查 |
| 样式 | **CSS Custom Properties** | 设计系统变量、暗色主题 |

---

## CLI 命令行工具

```bash
# 列出所有预置路径模板
npx pathway-deck template:list
npx pathway-deck template:list --json    # JSON 格式输出

# 从模板创建卡组 JSON 文件
npx pathway-deck template:apply pneumonia -o ./my-deck.json

# 从 JSON 文件进行合规检查
npx pathway-deck deck:check ./my-deck.json -t pneumonia
npx pathway-deck deck:check ./my-deck.json -t pneumonia -j   # JSON 格式输出

# 生成 Markdown 合规报告
npx pathway-deck report:generate ./my-deck.json -t pneumonia -o ./report.md
```

---

## 预置模板

| 病种 | 科室 | 必选项目 | 规则数 | 限价 |
|------|------|---------|--------|------|
| 社区获得性肺炎 | 呼吸内科 | 3 | 6 | ¥8,000 |
| 2 型糖尿病 | 内分泌科 | 4 | 5 | ¥5,000 |
| 人工髋关节置换术 | 骨科 | 5 | 6 | ¥50,000 |
| 急性阑尾炎（腹腔镜） | 普外科 | 3 | 7 | ¥15,000 |
| 剖宫产 | 妇产科 | 4 | 8 | ¥12,000 |
| 冠心病介入治疗 | 心内科 | 7 | 8 | ¥55,000 |

模板规则设计参考了国家卫健委临床路径、医保负面清单、DRG/DIP 支付标准和抗菌药物临床应用指导原则。

---

## 规则引擎说明

Pathway-Deck 的规则引擎为**纯确定性逻辑**（不依赖 LLM），包含四种检查器：

### 互斥检查
检测卡组中是否存在被定义为互斥的诊疗项目组合。例如人工髋关节置换术中，不同品牌的人工髋关节假体不可同时使用；冠心病介入治疗中，不同品牌的药物支架不可混用。

### 必选检查
检测卡组是否缺少路径模板要求必须包含的项目。支持三种模式：
- **严格必选**：所有指定项目必须出现
- **柔性必选**：至少选择 N 项（如「至少选一种抗生素」）
- **多选一**：至少选择 1 项

### 限价检查
检测卡组总价或分类价格是否超过模板设定的限额。支持：
- 总价限制：卡组所有项目合计不超过上限
- 分类限制：某类项目（如耗材）合计不超过分类上限
- 医保分担比例：按报销比例计算自付金额后判断是否超限

### 诊断-项目匹配检查
检测卡组中的项目是否与病种诊断相符。支持 Allow（仅允许指定项目）和 Disallow（排除不推荐项目）两种模式。

---

## 开发指南

### 贡献指南

欢迎贡献代码、报告问题或提出新功能建议！

1. Fork 本仓库
2. 创建特性分支 (`git checkout -b feature/your-feature`)
3. 提交更改 (`git commit -m 'feat: add some feature'`)
4. 推送到分支 (`git push origin feature/your-feature`)
5. 创建 Pull Request

**代码规范**：
- TypeScript strict 模式，类型安全优先
- 函数命名采用 camelCase，类型/接口采用 PascalCase
- 所有规则引擎检查器遵循 `checkXxx(deck, rules): Violation[]` 函数签名
- 新增功能须附带单元测试
- ESLint 检查须通过

### 项目开发命令

```bash
npm run dev          # 启动完整开发环境
npm run build        # 构建生产版本
npm test             # 运行全部测试
npm run lint         # ESLint 代码检查
npx vitest run --coverage  # 带覆盖率测试
```

---

## 许可

MIT License

Copyright (c) 2026

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
