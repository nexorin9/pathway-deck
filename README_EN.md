# Pathway-Deck: Clinical Pathway Card Builder

Pathway-Deck is a **clinical pathway training tool** designed for hospital insurance offices and clinical department training personnel. It abstracts clinical pathway诊疗 items (examinations, lab tests, medications, surgeries, consumables, treatments, etc.) into **interactive cards**. Using the metaphor of collectible card building, it helps trainees intuitively understand:

- Which诊疗 items are **mutually exclusive** and cannot be selected together
- Which items are **mandatory** — omitting them constitutes a violation
- **Cost limits** and insurance payment rules for each disease pathway
- **Item collaboration relationships** across different departments

**Core features:** Deterministic rule engine (no LLM) + interactive card web interface + printable compliant deck reports, suitable for insurance office training, clinical pathway education, and onboarding new physicians.

---

## Features

- **Card-based medical items**: Represent surgeries, examinations, lab tests, medications, consumables, treatments, and 8 categories of诊疗 items as visual cards with type-specific color coding for at-a-glance recognition
- **Deterministic rule engine**: Built-in mutual exclusion, mandatory item, price limit, and diagnosis-item matching checkers that provide real-time violation feedback
- **Drag-and-drop deck building**: Drag items from the card pool to the build area, with support for sorting, removal, and one-click template filling
- **What-if analysis mode**: Temporarily modify rule parameters to compare violation differences before and after rule changes — ideal for training demonstrations
- **Pre-built clinical pathway templates**: 6 built-in common disease pathways (pneumonia, diabetes, hip replacement, appendicitis, cesarean section, coronary intervention) — ready to use out of the box
- **Compliance reports**: Violation details grouped by severity, card inventory, cost summaries — supports browser print / save as PDF
- **Deck import/export**: Full JSON format import/export, plus CSV compliance summary export (compatible with Excel/WPS)
- **CLI tool**: Complete template viewing, deck checking, and report generation without launching the web interface

---

## Quick Start

### Prerequisites

- Node.js >= 18
- npm >= 9

### Installation & Running

```bash
# Enter the project directory
cd pathway-deck

# Install dependencies
npm install

# Start full development environment (API + frontend simultaneously)
npm run dev

# Start API backend only (listens on http://localhost:3001)
npm run dev:api

# Start frontend dev server only (listens on http://localhost:5173, auto-proxies /api requests to backend)
npm run dev:frontend
```

Open http://localhost:5173 in your browser.

### Running Tests

```bash
# Run all tests
npm test

# With coverage report
npx vitest run --coverage

# Watch mode (continuous running during development)
npm run test:watch
```

Current test coverage: **395+ test cases**, rule engine core statement coverage **100%**.

### Production Build

```bash
npm run build
```

Output goes to `src/frontend/dist/` (frontend) and `dist/` (backend).

### Lint

```bash
npm run lint
```

---

## User Guide

### Full Workflow: Select Template → Build Deck → Compliance Check → Generate Report

#### Step 1: Select Template

1. Open the app homepage and browse the 6 disease templates in the "Preset Templates" section
2. Click any template card to view full rule details (mandatory items, mutual exclusion combinations, price limit info)
3. Click "Apply Template" to load the template content into the build area

Or click "Blank Deck" to start from scratch.

#### Step 2: Build the Deck

1. **Add cards**: Drag诊疗 items from the left card pool to the right build area
   - Use the filter bar to filter cards by department, category, or keyword
   - Category tabs allow quick switching between 8 medical types
2. **Reorder**: Drag cards within the build area to adjust order
3. **Remove cards**: Hover over a card and click the × button, or drag it out of the build area
4. **Edit info**: Edit the deck name, associated disease, and description at the top of the build area
5. **Save deck**: Click the "Save Deck" button to persist the current deck

#### Step 3: Compliance Check

1. After any deck change, the rule check panel **automatically** performs a compliance check after a 500ms debounce
2. The panel displays in real time:
   - ✅ Pass status (with warning/info counts)
   - ❌ Violation details grouped by severity (error / warning / info)
3. Click a violation item to highlight the involved cards with a blinking orange pulse animation
4. Violating cards automatically receive a red badge

**What-if Analysis Mode**: Click the "Rule Editor" button, temporarily modify price limits or mandatory items in the dialog, run what-if analysis, and compare violation differences between the baseline and hypothetical rules.

#### Step 4: View Report

1. After the compliance check completes, click the "Generate Report" button
2. The report includes:
   - **Deck Overview**: name, disease, template, card count, total cost, compliance status
   - **Violation Details**: violation table grouped by severity (with severity color coding, violation code, involved cards)
   - **Card Inventory**: all cards grouped by type (with category subtotals, violation-highlighted rows)
   - **Cost Summary**: cost subtotals and totals by category
3. Click "Print Report" to use the browser's print function (can save as PDF)
4. Click "Close" to return to the build interface

### Deck Management

- **My Decks**: View all saved decks on the "My Decks" page in the navigation bar
- **Open**: Click a deck card to open it in the builder
- **Delete**: Click the delete button, confirm to remove
- **Export JSON**: After saving in the builder, click export to download the full deck data
- **Export CSV**: Export a compliance summary (openable in Excel/WPS)
- **Import**: Import a previously exported JSON deck file

---

## Architecture

```
pathway-deck/
├── src/
│   ├── types/                        # Core TypeScript type definitions
│   │   └── index.ts                  # MedicalItem, Card, Deck, Template, ComplianceResult etc.
│   ├── core/                         # Core business logic
│   │   ├── medical-item-store.ts     # Medical item data layer (JSON loading, multi-condition query, filtering)
│   │   ├── card-factory.ts           # Card presentation layer (MedicalItem → Card mapping, colors/icons/labels)
│   │   ├── deck-manager.ts           # Deck lifecycle management (CRUD, clone, persistence)
│   │   ├── seed.ts                   # Seed data loader (loads templates + item data into storage)
│   │   └── rule-engine/              # Deterministic rule engine
│   │       ├── orchestrator.ts       # Orchestrator: integrates all checkers, sorting, dedup, result formatting
│   │       ├── mutual-exclusion.ts   # Mutual exclusion checker: detects conflicting item combinations
│   │       ├── mandatory-check.ts    # Mandatory item checker: strict mandatory / flexible / choose-one
│   │       ├── price-limit.ts        # Price limit checker: total cost / category limits / insurance share ratio
│   │       └── diagnosis-match.ts    # Diagnosis matching checker: Allow / Disallow modes
│   ├── api/                          # Express REST API
│   │   ├── index.ts                  # App entry (CORS, route mounting, error handling)
│   │   ├── middleware/
│   │   │   └── error-handler.ts      # Error handling middleware (AppError + generic Error)
│   │   └── routes/
│   │       ├── cards.ts              # Card endpoints (paginated query, category stats, single card)
│   │       ├── decks.ts              # Deck CRUD endpoints + import/export
│   │       ├── check.ts              # Compliance check endpoint + what-if preview
│   │       └── templates.ts          # Template query and apply endpoints
│   ├── frontend/                     # React frontend (Vite)
│   │   ├── main.tsx                  # Frontend entry
│   │   ├── App.tsx                   # Route configuration
│   │   ├── api.ts                    # Frontend API client
│   │   ├── context/
│   │   │   └── AppContext.tsx        # Global state management (Toast, builder state, auto-save)
│   │   ├── components/               # UI components
│   │   │   ├── Card.tsx              # Card component (front/back, flip animation, violation highlight)
│   │   │   ├── CardPool.tsx          # Card pool component (grid display, filtering, category tabs)
│   │   │   ├── DeckArea.tsx          # Build area component (drag-sort, deck editing)
│   │   │   ├── RulePanel.tsx         # Rule check result panel (violation list, highlight interaction)
│   │   │   ├── ComplianceReport.tsx  # Compliance report component (fullscreen modal, print)
│   │   │   ├── RuleEditor.tsx        # Rule editor component (what-if analysis mode)
│   │   │   ├── TemplateSelector.tsx  # Template selector component (card browsing, detail modal)
│   │   │   ├── Navbar.tsx            # Navbar component
│   │   │   └── Toast.tsx             # Toast notification component
│   │   ├── pages/                    # Page components
│   │   │   ├── HomePage.tsx          # Home page (welcome banner, quick start, template grid, recent decks)
│   │   │   ├── BuilderPage.tsx       # Builder page (card pool + build area + check panel)
│   │   │   └── DeckListPage.tsx      # Deck list page
│   │   ├── styles/                   # Global style system
│   │   │   ├── variables.css         # CSS custom properties (colors, spacing, typography, dark theme)
│   │   │   └── global.css            # CSS Reset, base typography, utility classes
│   │   └── utils/
│   │       └── retry.ts              # API retry utility (exponential backoff + jitter)
│   ├── cli.ts                        # CLI entry (commander)
│   └── types/index.ts                # Shared type definitions across the project
├── data/
│   ├── medical-items.json            # 82 medical item records (8 categories, covering 6+ departments)
│   └── templates/                    # Pre-built clinical pathway templates (JSON)
│       ├── pneumonia.json            # Community-acquired pneumonia
│       ├── diabetes.json             # Type 2 diabetes
│       ├── hip-replacement.json      # Total hip arthroplasty
│       ├── appendicitis.json         # Acute appendicitis (laparoscopic)
│       ├── cesarean.json             # Cesarean section
│       └── coronary-pci.json         # Coronary intervention (PCI)
├── tests/                            # Unit and integration tests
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
│   └── pathway-deck.js               # CLI entry wrapper
├── package.json
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
├── .eslintrc.cjs
└── .env.example
```

### Module Description

| Module | Path | Responsibility |
|--------|------|----------------|
| Type Definitions | `src/types/index.ts` | Project-wide data contracts (MedicalItem, Card, Deck, Template, ConstraintRule, ComplianceResult) |
| Medical Item Store | `src/core/medical-item-store.ts` | JSON file loading, multi-condition AND filtering, category/department dedup lists |
| Card Factory | `src/core/card-factory.ts` | Item → card mapping, category color coding (8 colors), Chinese labels, Emoji icons |
| Deck Manager | `src/core/deck-manager.ts` | Deck CRUD, cloning, JSON file persistence |
| Rule Engine Orchestrator | `src/core/rule-engine/orchestrator.ts` | Integrates all checkers, violation sorting/dedup, summary statistics |
| Mutual Exclusion Checker | `src/core/rule-engine/mutual-exclusion.ts` | Dual-index mapping to detect conflicting item combinations |
| Mandatory Checker | `src/core/rule-engine/mandatory-check.ts` | Three modes: strict mandatory / flexible / choose-one |
| Price Limit Checker | `src/core/rule-engine/price-limit.ts` | Total/category price limits, insurance share ratio calculation |
| Diagnosis Match Checker | `src/core/rule-engine/diagnosis-match.ts` | Allow/Disallow mode matching |
| API Service | `src/api/index.ts` | Express app entry, CORS, middleware chain |
| Cards API | `src/api/routes/cards.ts` | Paginated query, filtering, category statistics |
| Decks API | `src/api/routes/decks.ts` | Full CRUD + add/remove cards |
| Compliance Check API | `src/api/routes/check.ts` | Compliance check + what-if analysis preview |
| Templates API | `src/api/routes/templates.ts` | Template list/details/apply |
| Frontend Components | `src/frontend/components/` | React UI components (Card, CardPool, DeckArea, RulePanel, ComplianceReport, RuleEditor, etc.) |
| Frontend State | `src/frontend/context/AppContext.tsx` | Global state management (Toast, auto-save, compliance check) |
| CLI | `src/cli.ts` | CLI tool (commander, 4 commands) |

---

## Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Runtime | **Node.js >= 18** | Execution environment |
| Language | **TypeScript 5.3** (strict mode) | Full-stack type safety |
| Backend | **Express.js 4** | REST API server |
| Frontend | **React 18** + TypeScript | Interactive UI |
| Build Tool | **Vite 5** | Frontend dev server and build |
| Rule Engine | **Pure TypeScript** (deterministic rules) | Mutual exclusion / mandatory / price limit / diagnosis-match checks, no LLM dependency |
| Drag & Drop | **@dnd-kit** (core + sortable) | Card drag-and-drop building and sorting |
| Routing | **react-router-dom 6** | Frontend page routing |
| Testing | **Vitest** + **Testing Library** | Unit and component tests |
| API Testing | **supertest** | API endpoint integration tests |
| CLI | **commander** | Command-line argument parsing |
| Parallel Dev | **concurrently** | Run API + frontend dev servers simultaneously |
| Hot Reload | **tsx** (watch mode) | Backend TypeScript hot reload |
| Lint | **ESLint** + **typescript-eslint** | Code quality and style |
| Styling | **CSS Custom Properties** | Design system variables, dark theme |

---

## CLI Tool

```bash
# List all preset pathway templates
npx pathway-deck template:list
npx pathway-deck template:list --json    # JSON format output

# Create a deck JSON file from a template
npx pathway-deck template:apply pneumonia -o ./my-deck.json

# Run compliance check from a JSON file
npx pathway-deck deck:check ./my-deck.json -t pneumonia
npx pathway-deck deck:check ./my-deck.json -t pneumonia -j   # JSON format output

# Generate a Markdown compliance report
npx pathway-deck report:generate ./my-deck.json -t pneumonia -o ./report.md
```

---

## Preset Templates

| Disease | Department | Mandatory Items | Rules | Price Limit |
|---------|-----------|-----------------|-------|-------------|
| Community-acquired pneumonia | Respiratory Medicine | 3 | 6 | ¥8,000 |
| Type 2 diabetes | Endocrinology | 4 | 5 | ¥5,000 |
| Total hip arthroplasty | Orthopedics | 5 | 6 | ¥50,000 |
| Acute appendicitis (laparoscopic) | General Surgery | 3 | 7 | ¥15,000 |
| Cesarean section | Obstetrics & Gynecology | 4 | 8 | ¥12,000 |
| Coronary intervention (PCI) | Cardiology | 7 | 8 | ¥55,000 |

Template rules are designed with reference to the National Health Commission's clinical pathways, medical insurance negative lists, DRG/DIP payment standards, and antimicrobial clinical application guidelines.

---

## Rule Engine

Pathway-Deck's rule engine is **purely deterministic** (no LLM dependency), comprising four checkers:

### Mutual Exclusion Check
Detects whether the deck contains item combinations defined as mutually exclusive. For example, in total hip arthroplasty, different brands of hip prostheses cannot be used simultaneously; in coronary intervention, drug-eluting stents from different brands cannot be mixed.

### Mandatory Check
Detects whether the deck is missing items required by the pathway template. Three modes:
- **Strict Mandatory**: All specified items must appear
- **Flexible Mandatory**: At least N items must be selected (e.g., "at least one antibiotic")
- **Choose One**: At least 1 item must be selected

### Price Limit Check
Detects whether the deck's total or category prices exceed template limits. Supports:
- Total price limit: Sum of all items in the deck must not exceed the cap
- Category limit: Items of a specific category (e.g., consumables) must not exceed a category cap
- Insurance share ratio: Calculates out-of-pocket amount based on reimbursement rate to determine if the limit is exceeded

### Diagnosis-Item Match Check
Detects whether items in the deck are consistent with the disease diagnosis. Supports Allow (only specified items permitted) and Disallow (exclude non-recommended items) modes.

---

## Development Guide

### Contributing

Contributions, bug reports, and feature suggestions are welcome!

1. Fork this repository
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Commit your changes (`git commit -m 'feat: add some feature'`)
4. Push to the branch (`git push origin feature/your-feature`)
5. Open a Pull Request

**Coding Standards**:
- TypeScript strict mode — type safety first
- camelCase for functions, PascalCase for types/interfaces
- All rule engine checkers follow the `checkXxx(deck, rules): Violation[]` function signature
- New features must include unit tests
- ESLint checks must pass

### Dev Commands

```bash
npm run dev          # Start full development environment
npm run build        # Production build
npm test             # Run all tests
npm run lint         # ESLint code check
npx vitest run --coverage  # Test with coverage
```

---

## License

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
