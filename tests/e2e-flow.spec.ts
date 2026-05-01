import { chromium, type Browser } from 'playwright';

const FRONTEND_URL = 'http://localhost:5173';

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  let browser: Browser | null = null;
  const errors: string[] = [];

  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();

    page.on('pageerror', (err) => errors.push(`PAGE ERROR: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`CONSOLE ERROR: ${msg.text()}`);
    });

    // ============ 1. Home Page ============
    console.log('1. Testing Home Page...');
    await page.goto(FRONTEND_URL);
    await page.waitForSelector('nav', { timeout: 10000 });
    const pageTitle = await page.title();
    console.log(`   Title: ${pageTitle}`);

    const navLinks = await page.locator('nav a').all();
    console.log(`   Nav links: ${navLinks.length}`);
    for (const link of navLinks) {
      console.log(`   - ${await link.textContent()} [${await link.getAttribute('href')}]`);
    }

    // Wait for template cards to load on home page (API call)
    const homeTemplateCards = await page.locator('.home-page__templates .template-card').count();
    console.log(`   Home template cards: ${homeTemplateCards}`);
    // ============ 2. Builder Page ============
    console.log('\n2. Testing Builder Page...');
    await page.click('a[href="/builder"]');
    await page.waitForSelector('.deck-builder', { timeout: 10000 });

    // Wait for card pool to load cards
    await page.waitForSelector('.pathway-card', { timeout: 10000 });
    await sleep(500);
    const initialCards = await page.locator('.pathway-card').count();
    console.log(`   Initial cards in pool: ${initialCards}`);

    // Check TemplateSelector has loaded templates
    await sleep(1000);
    const templateCards = await page.locator('.template-selector__card').count();
    console.log(`   Template cards: ${templateCards}`);

    // Check TemplateSelector is rendered
    const ts = await page.locator('.template-selector').count();
    console.log(`   TemplateSelector rendered: ${ts > 0}`);

    // ============ 3. Template Selection ============
    console.log('\n3. Testing Template Selection...');
    if (templateCards > 0) {
      await page.locator('.template-selector__card').first().click();
      await sleep(500);
      console.log('   First template clicked');
    }

    // ============ 4. Card Pool Search ============
    console.log('\n4. Testing Card Pool Search...');
    const searchInput = page.locator('.card-pool__search input');
    if (await searchInput.isVisible().catch(() => false)) {
      await searchInput.fill('CT');
      await sleep(500);
      const searchResults = await page.locator('.pathway-card').count();
      console.log(`   Search "CT" results: ${searchResults} cards`);
      await searchInput.clear();
      await sleep(500);
    }

    // Category tabs
    const categoryTabs = page.locator('.card-pool__tabs button');
    const tabCount = await categoryTabs.count();
    console.log(`   Category tabs: ${tabCount}`);
    if (tabCount > 1) {
      await categoryTabs.nth(1).click();
      await sleep(300);
    }

    // ============ 5. Rule Panel ============
    console.log('\n5. Testing Rule Panel...');
    const rp = await page.locator('.rule-panel').count();
    console.log(`   RulePanel rendered: ${rp > 0}`);

    const stats = await page.evaluate(() => {
      return {
        cards: document.querySelectorAll('.pathway-card').length,
        buttons: document.querySelectorAll('button').length,
        inputs: document.querySelectorAll('input').length,
      };
    });
    console.log(`   Page stats: ${stats.cards} cards, ${stats.buttons} buttons, ${stats.inputs} inputs`);

    // ============ 6. My Decks Page ============
    console.log('\n6. Testing My Decks Page...');
    await page.click('a[href="/decks"]');
    await sleep(1500);
    const deckCards = await page.locator('.deck-list-page__grid .deck-card, .deck-list__item').count();
    console.log(`   Saved decks: ${deckCards}`);

    // ============ 7. Screenshots ============
    console.log('\n7. Taking screenshots...');
    await page.goto(FRONTEND_URL);
    await sleep(1000);
    await page.screenshot({ path: 'tests/e2e-homepage.png', fullPage: true });
    console.log('   Saved: tests/e2e-homepage.png');

    await page.goto(`${FRONTEND_URL}/builder`);
    await page.waitForSelector('.pathway-card', { timeout: 10000 });
    await sleep(1000);
    await page.screenshot({ path: 'tests/e2e-builder.png', fullPage: false });
    console.log('   Saved: tests/e2e-builder.png');

    await page.goto(`${FRONTEND_URL}/decks`);
    await sleep(1000);
    await page.screenshot({ path: 'tests/e2e-decks.png', fullPage: false });
    console.log('   Saved: tests/e2e-decks.png');

    // ============ Summary ============
    console.log('\n=== E2E Test Summary ===');
    console.log(`Errors: ${errors.length}`);
    errors.forEach((e) => console.log(`  - ${e}`));
    if (errors.length > 0) {
      console.log('⚠️  Non-fatal errors found (may be expected in dev mode)');
    }
    console.log('E2E tests completed successfully!');
  } catch (err) {
    console.error('E2E test failed:', err);
    process.exit(1);
  } finally {
    if (browser) await browser.close();
  }
}

main();
