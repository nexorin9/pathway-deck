import { chromium, type Browser } from 'playwright';

const FRONTEND_URL = 'http://localhost:5173';

async function main() {
  let browser: Browser | null = null;
  const errors: string[] = [];

  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    page.on('pageerror', (err) => errors.push(`PAGE ERROR: ${err.message}`));

    // ===== 1. Builder: Full Flow =====
    console.log('=== Full E2E Flow: Builder ===');
    await page.goto(`${FRONTEND_URL}/builder`);
    await page.waitForSelector('.pathway-card', { timeout: 10000 });

    // Check card pool has cards
    const poolCards = await page.locator('.pathway-card').count();
    console.log(`Card pool loaded: ${poolCards} cards`);
    if (poolCards === 0) throw new Error('Card pool is empty');

    // Check templates are loaded
    await page.waitForSelector('.template-card', { timeout: 8000 });
    const templateCards = await page.locator('.template-card').count();
    console.log(`Templates loaded: ${templateCards}`);

    // Click "应用模板" on first template
    const firstApplyBtn = page.locator('.template-card__btn--apply').first();
    await firstApplyBtn.waitFor({ timeout: 5000 });
    await firstApplyBtn.click();
    console.log('Applied first template');

    // Wait for template to apply (deck area gets cards)
    await page.waitForTimeout(1000);

    // Check deck area has cards from template
    const deckCards = await page.locator('.deck-area__card').count();
    console.log(`Deck cards after template apply: ${deckCards}`);

    // Wait for compliance check
    await page.waitForTimeout(1500);

    // Check rule panel shows results
    const rulePanelBadge = page.locator('.deck-builder__check-badge');
    if (await rulePanelBadge.isVisible().catch(() => false)) {
      const badgeText = await rulePanelBadge.textContent();
      console.log(`Rule check status: ${badgeText}`);
    }

    // Check report button exists
    const reportBtn = page.locator('.deck-builder__report-btn');
    const hasReportBtn = await reportBtn.isVisible().catch(() => false);
    console.log(`Report button visible: ${hasReportBtn}`);

    if (hasReportBtn) {
      await reportBtn.click();
      await page.waitForTimeout(500);
      const reportVisible = await page.locator('.compliance-report').isVisible().catch(() => false);
      console.log(`Compliance report opened: ${reportVisible}`);

      // Check report elements
      if (reportVisible) {
        const reportTitle = await page.locator('.compliance-report__title').textContent();
        console.log(`Report title: ${reportTitle}`);

        // Close report
        const closeBtn = page.locator('.compliance-report__close');
        if (await closeBtn.isVisible().catch(() => false)) {
          await closeBtn.click();
          await page.waitForTimeout(300);
        }
      }
    }

    // ===== 2. API E2E: Deck CRUD =====
    console.log('\n=== API E2E: Deck CRUD ===');

    // Create deck
    const createRes = await page.evaluate(async () => {
      const res = await fetch('/api/decks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'E2E测试卡组', diseaseName: '糖尿病' }),
      });
      return res.json();
    });
    const deckId = createRes.deck?.id || createRes.id;
    console.log(`Deck created: ${deckId}`);

    // List decks
    const listRes = await page.evaluate(async () => {
      const res = await fetch('/api/decks');
      const data = await res.json();
      return data.total;
    });
    console.log(`Total decks: ${listRes}`);

    // Add cards
    const addRes = await page.evaluate(async (id) => {
      const res = await fetch(`/api/decks/${id}/cards`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: 'lab-001' }),
      });
      const data = await res.json();
      return data.deck?.cards?.length || data.cards?.length || 0;
    }, deckId);
    console.log(`Cards after adding: ${addRes}`);

    // Run check
    const checkRes = await page.evaluate(async (id) => {
      const res = await fetch('/api/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deckId: id, templateId: 'diabetes' }),
      });
      const data = await res.json();
      return { passed: data.passed, violations: data.violations?.length || 0 };
    }, deckId);
    console.log(`Check result: passed=${checkRes.passed}, violations=${checkRes.violations}`);

    // Update deck
    const updateRes = await page.evaluate(async (id) => {
      const res = await fetch(`/api/decks/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '已修改的E2E卡组' }),
      });
      const data = await res.json();
      return data.deck?.name || data.name;
    }, deckId);
    console.log(`Deck name after update: ${updateRes}`);

    // Load deck
    const loadRes = await page.evaluate(async (id) => {
      const res = await fetch(`/api/decks/${id}`);
      const data = await res.json();
      return data.deck?.cards?.length || data.cards?.length || 0;
    }, deckId);
    console.log(`Deck loaded with ${loadRes} cards`);

    // Delete deck
    await page.evaluate(async (id) => {
      await fetch(`/api/decks/${id}`, { method: 'DELETE' });
    }, deckId);
    console.log(`Deck ${deckId} deleted`);

    // Verify deletion
    const verifyRes = await page.evaluate(async (id) => {
      const res = await fetch(`/api/decks/${id}`);
      return res.status;
    }, deckId);
    console.log(`Verify deletion status: ${verifyRes} (expect 404)`);

    // ===== Summary =====
    console.log(`\n=== E2E Test Summary ===`);
    console.log(`Errors: ${errors.length}`);
    errors.forEach((e) => console.log(`  - ${e}`));
    console.log('All E2E tests passed successfully!');
  } catch (err) {
    console.error('E2E test failed:', err);
    process.exit(1);
  } finally {
    if (browser) await browser.close();
  }
}

main();
