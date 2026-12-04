// Run with: node capture_sop.js  (from hmi/ folder)
// Requires playwright to be installed: npm install playwright
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const outDir = path.join(__dirname, 'SOP_screenshots');
fs.mkdirSync(outDir, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

  const cap = async (name) => {
    await page.screenshot({ path: path.join(outDir, name + '.jpg'), type: 'jpeg', quality: 78 });
    console.log('Captured: ' + name);
  };

  await page.goto('http://localhost:3000/');
  await page.waitForTimeout(800);
  await cap('01_login');

  await page.fill('input[placeholder="Username"]', 'operator');
  await page.fill('input[placeholder="Password"]', '1234');
  await page.click('button:has-text("LOGIN")');
  await page.waitForTimeout(1000);
  await cap('02_dashboard');

  await page.click('button:has-text("OPEN AREA")');
  await page.waitForTimeout(800);
  await cap('03_area1_top');

  const el = await page.$('[style*="overflow"]');
  if (el) { await el.evaluate(n => n.scrollTop = 1100); await page.waitForTimeout(400); }
  await cap('04_area1_heaters_motors');
  if (el) await el.evaluate(n => n.scrollTop = 0);

  await page.click('button:has-text("HOME")');
  await page.waitForTimeout(500);
  await page.click('button:has-text("Recipes")');
  await page.waitForTimeout(500);
  await cap('05_recipes');

  await page.click('button:has-text("HOME")');
  await page.waitForTimeout(500);
  await page.click('button:has-text("Diagnostics")');
  await page.waitForTimeout(500);
  await cap('06_diagnostics');

  await page.click('button:has-text("HOME")');
  await page.waitForTimeout(500);
  await page.click('button:has-text("Production")');
  await page.waitForTimeout(500);
  await cap('07_production');

  await browser.close();
  console.log('All screenshots saved to: ' + outDir);
})().catch(e => { console.error('Error:', e.message); process.exit(1); });
