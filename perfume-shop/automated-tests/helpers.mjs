import path from 'node:path';
import fs from 'node:fs';
import mysql from 'mysql2/promise';

export const BASE_URL = process.env.BASE_URL || 'http://localhost:8080';
export const CHROME_PATH = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
export const REPORT_DIR = path.resolve(process.cwd(), 'test-reports');
export const SHOT_DIR = path.join(REPORT_DIR, 'screenshots');

export const DB_CONFIG = {
  host: 'localhost',
  port: 3307,
  user: 'root',
  password: '',
  database: 'perfume_shop',
  charset: 'utf8mb4',
};

export async function createDb() {
  return mysql.createConnection(DB_CONFIG);
}

export function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

export function createRunner() {
  const results = [];
  let seq = 0;

  async function record(opts, fn) {
    seq += 1;
    const id = `TC${String(seq).padStart(3, '0')}`;
    const { moduleNo, moduleSlug, moduleName, type, title, page, shotTarget } = opts;
    const start = Date.now();
    let status = 'PASS';
    let detail = '';
    let shotRel = '';

    try {
      const out = await fn();
      if (out && typeof out === 'object' && out.status) {
        status = out.status;
        detail = out.detail || '';
      } else {
        detail = typeof out === 'string' ? out : 'Đạt yêu cầu kiểm thử';
      }
    } catch (err) {
      status = 'FAIL';
      detail = err?.message || String(err);
    }

    const durationMs = Date.now() - start;
    const targetPage = typeof shotTarget === 'function' ? shotTarget() : page;

    if (targetPage && !targetPage.isClosed()) {
      const modDir = path.join(SHOT_DIR, `${String(moduleNo).padStart(2, '0')}_${moduleSlug}`);
      ensureDir(modDir);
      const fileName = `${id}_${status}.png`;
      const absShot = path.join(modDir, fileName);
      shotRel = path.relative(REPORT_DIR, absShot).replace(/\\/g, '/');

      try {
        // Overlay badge nhẹ để ảnh chụp tự nói rõ đang test case nào
        await targetPage.evaluate(
          ({ id, status, title }) => {
            document.getElementById('__autotest_badge__')?.remove();
            const b = document.createElement('div');
            b.id = '__autotest_badge__';
            const color = status === 'PASS' ? '#15803d' : status === 'FAIL' ? '#b91c1c' : '#b45309';
            b.style.cssText =
              'position:fixed;top:8px;left:8px;z-index:999999;padding:6px 12px;border-radius:8px;' +
              `background:${color};color:#fff;font:600 12px/1.3 Inter,Arial,sans-serif;` +
              'box-shadow:0 4px 12px rgba(0,0,0,.25);max-width:520px;pointer-events:none;opacity:.92;';
            b.textContent = `${id} [${status}] ${title}`;
            document.body.appendChild(b);
          },
          { id, status, title }
        );
        await targetPage.screenshot({ path: absShot, fullPage: false, timeout: 15000 });
        await targetPage.evaluate(() => document.getElementById('__autotest_badge__')?.remove());
      } catch {
        // ignore screenshot errors on closed/aborted navigation
      }
    }

    const row = { id, moduleNo, moduleName, moduleSlug, type, title, status, detail, durationMs, screenshot: shotRel };
    results.push(row);
    const icon = status === 'PASS' ? '✓' : status === 'FAIL' ? '✗' : '!';
    console.log(`  [${icon}] ${id} (${type}) ${title} -> ${status} (${durationMs}ms)${status !== 'PASS' ? ' | ' + detail : ''}`);
    return row;
  }

  return { results, record };
}

export async function loginUi(page, username, password) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.fill('#username', username);
  await page.fill('#password', password);
  await Promise.all([
    page.waitForLoadState('domcontentloaded'),
    page.click('button[type="submit"]'),
  ]);
  await page.waitForTimeout(300);
}

export async function logoutUi(page) {
  await page.goto(`${BASE_URL}/logout`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(200);
}

export async function renderApiScreenshot(page, title, method, endpoint, statusCode, bodyText) {
  await page.setContent(`
    <html><body style="font-family:Consolas,monospace;background:#ffffff;color:#2d2438;padding:32px;">
      <h2 style="margin:0 0 8px;color:#8c6c22;">REST API Test Result</h2>
      <div style="padding:12px 16px;background:#fcf7f5;border:1px solid #efe6e3;border-radius:10px;margin-bottom:16px;">
        <strong>${method}</strong> <span>${endpoint}</span> —
        <span style="font-weight:700;color:${statusCode >= 200 && statusCode < 300 ? '#15803d' : statusCode >= 400 ? '#b91c1c' : '#1d4ed8'}">HTTP ${statusCode}</span>
      </div>
      <div style="font-size:13px;margin-bottom:8px;color:#6e6679;">${title}</div>
      <pre style="background:#fbf8f7;border:1px solid #efe6e3;border-radius:10px;padding:16px;white-space:pre-wrap;word-break:break-word;font-size:12px;max-height:480px;overflow:auto;">${String(bodyText || '').replace(/</g, '&lt;')}</pre>
    </body></html>
  `);
}

export function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

export async function cleanupAutotestData(db) {
  // Xóa theo đúng thứ tự khóa ngoại để không để rác trong DB chính
  const [users] = await db.query("SELECT id FROM users WHERE username LIKE 'autotest_%' OR email LIKE 'autotest_%'");
  const userIds = users.map((u) => u.id);

  if (userIds.length > 0) {
    const ph = userIds.map(() => '?').join(',');
    await db.query(`DELETE FROM chatbot_order_requests WHERE user_id IN (${ph})`, userIds);
    await db.query(`DELETE FROM order_tracking WHERE order_id IN (SELECT id FROM orders WHERE user_id IN (${ph}))`, userIds);
    await db.query(`DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE user_id IN (${ph}))`, userIds);
    await db.query(`DELETE FROM orders WHERE user_id IN (${ph})`, userIds);
    await db.query(`DELETE FROM cart_items WHERE cart_id IN (SELECT id FROM carts WHERE user_id IN (${ph}))`, userIds);
    await db.query(`DELETE FROM carts WHERE user_id IN (${ph})`, userIds);
    await db.query(`DELETE FROM chat_messages WHERE chat_session_id IN (SELECT id FROM chat_sessions WHERE user_id IN (${ph}))`, userIds);
    await db.query(`DELETE FROM chat_sessions WHERE user_id IN (${ph})`, userIds);
    await db.query(`DELETE FROM reviews WHERE user_id IN (${ph})`, userIds);
    await db.query(`DELETE FROM user_behavior_events WHERE user_id IN (${ph})`, userIds);
    await db.query(`DELETE FROM addresses WHERE user_id IN (${ph})`, userIds);
    await db.query(`DELETE FROM wishlists WHERE user_id IN (${ph})`, userIds);
    await db.query(`DELETE FROM users WHERE id IN (${ph})`, userIds);
  }

  await db.query("DELETE FROM chatbot_order_requests WHERE customer_name LIKE 'AutoTest%'");
  await db.query("DELETE FROM user_behavior_events WHERE session_key LIKE 'autotest-%' OR search_term LIKE 'autotest_%'");
  await db.query("DELETE FROM products WHERE sku LIKE 'AT-%' OR slug LIKE 'autotest-%'");
  await db.query("DELETE FROM coupons WHERE code LIKE 'AT_%'");
}
