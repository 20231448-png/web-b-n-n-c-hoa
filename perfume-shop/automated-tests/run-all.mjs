import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import {
  BASE_URL,
  CHROME_PATH,
  REPORT_DIR,
  SHOT_DIR,
  createDb,
  createRunner,
  ensureDir,
  cleanupAutotestData,
} from './helpers.mjs';
import { runSuites1To10 } from './suites/01-to-10.mjs';
import { runSuites11To20 } from './suites/11-to-20.mjs';

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function generateCsv(results) {
  const header = ['Mã TC', 'STT Phân hệ', 'Phân hệ', 'Loại', 'Tên Test Case', 'Trạng thái', 'Thời gian (ms)', 'Chi tiết', 'Ảnh chụp'];
  const rows = results.map((r) => [
    r.id, r.moduleNo, r.moduleName, r.type, r.title, r.status, r.durationMs, r.detail, r.screenshot,
  ]);
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return '\uFEFF' + [header, ...rows].map((row) => row.map(esc).join(',')).join('\r\n');
}

function generateHtml(results, startedAt, finishedAt) {
  const total = results.length;
  const pass = results.filter((r) => r.status === 'PASS').length;
  const fail = results.filter((r) => r.status === 'FAIL').length;
  const norm = results.filter((r) => r.type === 'Norm').length;
  const abnorm = results.filter((r) => r.type === 'Abnorm').length;
  const bound = results.filter((r) => r.type === 'Bound').length;
  const passRate = total ? ((pass / total) * 100).toFixed(1) : '0.0';

  const modules = [];
  for (let i = 1; i <= 20; i++) {
    const items = results.filter((r) => r.moduleNo === i);
    if (!items.length) continue;
    modules.push({
      no: i,
      name: items[0].moduleName,
      total: items.length,
      norm: items.filter((r) => r.type === 'Norm').length,
      abnorm: items.filter((r) => r.type === 'Abnorm').length,
      bound: items.filter((r) => r.type === 'Bound').length,
      pass: items.filter((r) => r.status === 'PASS').length,
      fail: items.filter((r) => r.status === 'FAIL').length,
    });
  }

  const summaryRows = modules
    .map(
      (m) => `<tr>
        <td>${m.no}</td>
        <td><strong>${escapeHtml(m.name)}</strong></td>
        <td>${m.total}</td>
        <td>${m.norm}</td>
        <td>${m.abnorm}</td>
        <td>${m.bound}</td>
        <td style="color:#15803d;font-weight:700;">${m.pass}</td>
        <td style="color:${m.fail ? '#b91c1c' : '#6e6679'};font-weight:700;">${m.fail}</td>
      </tr>`
    )
    .join('');

  const detailRows = results
    .map(
      (r) => `<tr data-status="${r.status}" data-module="${r.moduleNo}" data-type="${r.type}">
        <td><strong>${r.id}</strong></td>
        <td>${r.moduleNo}. ${escapeHtml(r.moduleName)}</td>
        <td><span class="pill pill-${r.type.toLowerCase()}">${r.type}</span></td>
        <td>${escapeHtml(r.title)}</td>
        <td><span class="pill pill-${r.status.toLowerCase()}">${r.status}</span></td>
        <td class="detail-cell">${escapeHtml(r.detail)}</td>
        <td>${r.durationMs}ms</td>
        <td>${r.screenshot ? `<a href="${escapeHtml(r.screenshot)}" target="_blank" class="shot-link"><img src="${escapeHtml(r.screenshot)}" loading="lazy" alt="${r.id}"/></a>` : '—'}</td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8"/>
<title>Báo cáo Kiểm thử Tự động — Perfume House (${total} TC)</title>
<style>
  :root { --gold:#b8923a; --ink:#2d2438; --muted:#6e6679; --line:#efe6e3; --bg:#fbf8f7; }
  * { box-sizing:border-box; }
  body { margin:0; font-family:Inter,Segoe UI,Arial,sans-serif; background:var(--bg); color:var(--ink); padding:28px; }
  .wrap { max-width:1440px; margin:0 auto; }
  h1 { margin:0 0 6px; font-size:26px; }
  .meta { color:var(--muted); font-size:13px; margin-bottom:20px; }
  .kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:14px; margin-bottom:22px; }
  .kpi { background:#fff; border:1px solid var(--line); border-radius:14px; padding:16px 18px; box-shadow:0 2px 10px rgba(70,50,90,.05); }
  .kpi .lbl { font-size:12px; color:var(--muted); text-transform:uppercase; letter-spacing:.04em; }
  .kpi .val { font-size:28px; font-weight:700; margin-top:4px; }
  .card { background:#fff; border:1px solid var(--line); border-radius:16px; padding:20px; margin-bottom:22px; overflow-x:auto; }
  h2 { margin:0 0 14px; font-size:18px; }
  table { width:100%; border-collapse:collapse; font-size:13px; }
  th, td { padding:10px 10px; border-bottom:1px solid #f3ebea; text-align:left; vertical-align:middle; }
  th { background:#fcf5f2; color:var(--muted); font-size:11px; text-transform:uppercase; letter-spacing:.05em; position:sticky; top:0; }
  .pill { display:inline-block; padding:3px 9px; border-radius:999px; font-size:11px; font-weight:700; }
  .pill-pass { background:#dcfce7; color:#15803d; }
  .pill-fail { background:#fee2e2; color:#b91c1c; }
  .pill-norm { background:#dbeafe; color:#1d4ed8; }
  .pill-abnorm { background:#fef3c7; color:#b45309; }
  .pill-bound { background:#f3e8ff; color:#7e22ce; }
  .filters { display:flex; gap:10px; flex-wrap:wrap; margin-bottom:14px; }
  .filters select, .filters input { padding:8px 12px; border:1px solid #e6dcd9; border-radius:8px; font-size:13px; background:#fff; }
  .shot-link img { width:120px; height:68px; object-fit:cover; border-radius:6px; border:1px solid var(--line); display:block; }
  .detail-cell { max-width:320px; color:#4b4257; font-size:12px; }
</style>
</head>
<body>
<div class="wrap">
  <h1>Báo cáo Kiểm thử Tự động — Perfume House</h1>
  <div class="meta">Môi trường: ${escapeHtml(BASE_URL)} • Bắt đầu: ${escapeHtml(startedAt)} • Kết thúc: ${escapeHtml(finishedAt)} • Thư mục ảnh: <code>test-reports/screenshots/</code></div>
  <div class="kpis">
    <div class="kpi"><div class="lbl">Tổng Test Cases</div><div class="val">${total}</div></div>
    <div class="kpi"><div class="lbl">PASS</div><div class="val" style="color:#15803d;">${pass}</div></div>
    <div class="kpi"><div class="lbl">FAIL</div><div class="val" style="color:#b91c1c;">${fail}</div></div>
    <div class="kpi"><div class="lbl">Tỉ lệ đạt</div><div class="val" style="color:var(--gold);">${passRate}%</div></div>
    <div class="kpi"><div class="lbl">Norm / Abnorm / Bound</div><div class="val" style="font-size:20px;">${norm} / ${abnorm} / ${bound}</div></div>
  </div>
  <div class="card">
    <h2>Tổng hợp theo 20 phân hệ</h2>
    <table>
      <thead><tr><th>STT</th><th>Phân hệ / Chức năng</th><th>Tổng</th><th>Norm</th><th>Abnorm</th><th>Bound</th><th>PASS</th><th>FAIL</th></tr></thead>
      <tbody>${summaryRows}</tbody>
    </table>
  </div>
  <div class="card">
    <h2>Chi tiết ${total} Test Cases & Ảnh chụp màn hình</h2>
    <div class="filters">
      <select id="fStatus"><option value="">Tất cả trạng thái</option><option value="PASS">PASS</option><option value="FAIL">FAIL</option></select>
      <select id="fType"><option value="">Tất cả loại</option><option value="Norm">Norm</option><option value="Abnorm">Abnorm</option><option value="Bound">Bound</option></select>
      <select id="fModule"><option value="">Tất cả phân hệ</option>${modules.map((m) => `<option value="${m.no}">${m.no}. ${escapeHtml(m.name)}</option>`).join('')}</select>
      <input id="fSearch" placeholder="Tìm tên test case hoặc chi tiết..." style="min-width:260px;"/>
    </div>
    <table id="tbl">
      <thead><tr><th>Mã</th><th>Phân hệ</th><th>Loại</th><th>Tên Test Case</th><th>Trạng thái</th><th>Chi tiết</th><th>Thời gian</th><th>Ảnh chụp</th></tr></thead>
      <tbody>${detailRows}</tbody>
    </table>
  </div>
</div>
<script>
const rows = [...document.querySelectorAll('#tbl tbody tr')];
function applyFilters() {
  const s = document.getElementById('fStatus').value;
  const t = document.getElementById('fType').value;
  const m = document.getElementById('fModule').value;
  const q = document.getElementById('fSearch').value.toLowerCase().trim();
  rows.forEach(tr => {
    const ok = (!s || tr.dataset.status === s)
      && (!t || tr.dataset.type === t)
      && (!m || tr.dataset.module === m)
      && (!q || tr.textContent.toLowerCase().includes(q));
    tr.style.display = ok ? '' : 'none';
  });
}
['fStatus','fType','fModule'].forEach(id => document.getElementById(id).addEventListener('change', applyFilters));
document.getElementById('fSearch').addEventListener('input', applyFilters);
</script>
</body>
</html>`;
}

async function main() {
  const startedAt = new Date().toLocaleString('vi-VN');
  fs.rmSync(SHOT_DIR, { recursive: true, force: true });
  ensureDir(SHOT_DIR);

  const db = await createDb();
  await cleanupAutotestData(db);

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  const runner = createRunner();
  const ctx = {
    browser,
    db,
    runner,
    baseUrl: BASE_URL,
    state: {
      adminUser: 'autotest_admin',
      adminPass: 'Admin@123456',
      custUser: 'autotest_cust',
      custEmail: 'autotest_cust@example.com',
      custPass: 'Test@123456',
      custPassNew: 'NewPass@123',
      custId: null,
      productId: null,
      productSlug: null,
      lowStockSlug: null,
      zeroStockId: null,
      zeroStockSlug: null,
      orderId: null,
      orderCode: null,
    },
  };

  try {
    console.log('=== BẮT ĐẦU CHẠY 116 TEST CASES ===');
    await runSuites1To10(ctx);
    await runSuites11To20(ctx);
  } finally {
    await browser.close();
    // Dọn sạch dữ liệu test sau khi chạy
    try {
      await cleanupAutotestData(db);
    } catch (e) {
      console.error('Lỗi dọn dữ liệu test:', e.message);
    }
    await db.end();
  }

  const finishedAt = new Date().toLocaleString('vi-VN');
  ensureDir(REPORT_DIR);
  fs.writeFileSync(path.join(REPORT_DIR, 'results.json'), JSON.stringify(runner.results, null, 2), 'utf8');
  fs.writeFileSync(path.join(REPORT_DIR, 'results.csv'), generateCsv(runner.results), 'utf8');
  fs.writeFileSync(path.join(REPORT_DIR, 'report.html'), generateHtml(runner.results, startedAt, finishedAt), 'utf8');

  const pass = runner.results.filter((r) => r.status === 'PASS').length;
  const fail = runner.results.filter((r) => r.status === 'FAIL').length;
  console.log(`\n=== HOÀN TẤT: ${pass}/${runner.results.length} PASS, ${fail} FAIL ===`);
  console.log(`Báo cáo HTML: ${path.join(REPORT_DIR, 'report.html')}`);
  console.log(`Báo cáo CSV:  ${path.join(REPORT_DIR, 'results.csv')}`);
  console.log(`Thư mục ảnh:  ${SHOT_DIR}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
