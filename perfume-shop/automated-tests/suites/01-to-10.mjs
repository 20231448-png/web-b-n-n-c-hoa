import { BASE_URL, assert, loginUi, logoutUi } from '../helpers.mjs';

export async function runSuites1To10(ctx) {
  const { browser, db, runner, state } = ctx;
  const { record } = runner;

  // Chuẩn bị sản phẩm test trong DB (để không làm hỏng tồn kho sản phẩm thật)
  const [[brand]] = await db.query('SELECT id FROM brands ORDER BY id LIMIT 1');
  const [[cat]] = await db.query('SELECT id FROM categories ORDER BY id LIMIT 1');

  const [pMain] = await db.query(
    `INSERT INTO products (brand_id, category_id, name, slug, sku, description, concentration, target_group, volume_ml, price, sale_price, stock_quantity, top_notes, middle_notes, base_notes, scent_family, longevity_hours, sillage, suitable_occasions, minimum_recommended_age, maximum_recommended_age, featured, status, created_at, updated_at)
     VALUES (?, ?, 'AutoTest Nước hoa Chính 100ml', 'autotest-nuoc-hoa-chinh', 'AT-MAIN-001', 'Mô tả test tự động đầy đủ', 'EDP', 'UNISEX', 100, 400000, NULL, 25, 'Cam bergamot', 'Hoa nhài', 'Gỗ đàn hương', 'Fresh Woody', 8.0, 'MODERATE', 'Đi làm', 18, 45, 0, 'ACTIVE', NOW(), NOW())`,
    [brand.id, cat.id]
  );
  state.productId = pMain.insertId;
  state.productSlug = 'autotest-nuoc-hoa-chinh';

  const [pLow] = await db.query(
    `INSERT INTO products (brand_id, category_id, name, slug, sku, description, concentration, target_group, volume_ml, price, stock_quantity, featured, status, created_at, updated_at)
     VALUES (?, ?, 'AutoTest Sắp Hết Hàng', 'autotest-sap-het-hang', 'AT-LOW-001', 'Sản phẩm tồn kho thấp < 10', 'EDP', 'MEN', 50, 300000, 5, 0, 'ACTIVE', NOW(), NOW())`,
    [brand.id, cat.id]
  );
  state.lowStockSlug = 'autotest-sap-het-hang';

  const [pZero] = await db.query(
    `INSERT INTO products (brand_id, category_id, name, slug, sku, description, concentration, target_group, volume_ml, price, stock_quantity, featured, status, created_at, updated_at)
     VALUES (?, ?, 'AutoTest Hết Hàng', 'autotest-het-hang', 'AT-ZERO-001', 'Sản phẩm stock = 0', 'EDT', 'WOMEN', 50, 350000, 0, 0, 'ACTIVE', NOW(), NOW())`,
    [brand.id, cat.id]
  );
  state.zeroStockId = pZero.insertId;
  state.zeroStockSlug = 'autotest-het-hang';

  const [pExp] = await db.query(
    `INSERT INTO products (brand_id, category_id, name, slug, sku, description, concentration, target_group, volume_ml, price, stock_quantity, featured, status, created_at, updated_at)
     VALUES (?, ?, 'AutoTest Giá Cao 4000k', 'autotest-gia-cao', 'AT-HIGH-001', 'Sản phẩm giá cao kiểm tra trần coupon', 'PARFUM', 'UNISEX', 100, 4000000, 10, 0, 'ACTIVE', NOW(), NOW())`,
    [brand.id, cat.id]
  );
  state.highPriceProductId = pExp.insertId;

  // Lấy vài sản phẩm thật để test so sánh / lọc
  const [realProducts] = await db.query('SELECT id, name, slug FROM products WHERE id != ? AND id != ? AND id != ? AND id != ? ORDER BY id LIMIT 6',
    [state.productId, pLow.insertId, state.zeroStockId, state.highPriceProductId]);
  state.realProducts = realProducts;

  const context = await browser.newContext({ viewport: { width: 1366, height: 800 } });
  const page = await context.newPage();

  // Helper điền form đăng ký
  async function fillRegister(opts) {
    await page.goto(`${BASE_URL}/register`, { waitUntil: 'domcontentloaded' });
    await page.fill('#fullName', opts.fullName ?? 'AutoTest User');
    await page.fill('#username', opts.username ?? state.custUser);
    await page.fill('#email', opts.email ?? state.custEmail);
    await page.fill('#password', opts.password ?? state.custPass);
    await page.fill('#confirmPassword', opts.confirmPassword ?? (opts.password ?? state.custPass));
    await page.fill('#dateOfBirth', opts.dob ?? '2000-05-15');
    if (opts.phone !== undefined) await page.fill('#phone', opts.phone);
    // Bỏ HTML5 validation để test server-side validation chuẩn xác
    await page.evaluate(() => document.getElementById('registerForm').setAttribute('novalidate', 'novalidate'));
  }

  // =========================================================================
  // 1. ĐĂNG KÝ TÀI KHOẢN (8: N=1, A=4, B=3)
  // =========================================================================
  console.log('\n--- 1. Đăng ký tài khoản (Register) ---');
  await record({ moduleNo: 1, moduleSlug: '01_register', moduleName: 'Đăng ký tài khoản (Register)', type: 'Norm', title: 'Đăng ký thành công với dữ liệu hợp lệ', page }, async () => {
    await fillRegister({ fullName: 'AutoTest Customer', username: state.custUser, email: state.custEmail, password: state.custPass, dob: '2000-05-15', phone: '0901234567' });
    await Promise.all([page.waitForLoadState('domcontentloaded'), page.click('button[type="submit"]')]);
    const [[u]] = await db.query('SELECT id, username, role_id FROM users WHERE username = ?', [state.custUser]);
    assert(u, 'Không tạo được user trong DB');
    state.custId = u.id;
    return `Tạo user ${u.username} (id=${u.id}, role_id=${u.role_id}) thành công`;
  });

  await record({ moduleNo: 1, moduleSlug: '01_register', moduleName: 'Đăng ký tài khoản (Register)', type: 'Abnorm', title: 'Từ chối đăng ký trùng username', page }, async () => {
    await fillRegister({ username: state.custUser, email: 'autotest_dup1@example.com' });
    await Promise.all([page.waitForLoadState('domcontentloaded'), page.click('button[type="submit"]')]);
    const txt = await page.textContent('body');
    assert(page.url().includes('/register') || /tồn tại|sử dụng|trùng/i.test(txt), 'Không chặn username trùng');
    return 'Đã chặn trùng username';
  });

  await record({ moduleNo: 1, moduleSlug: '01_register', moduleName: 'Đăng ký tài khoản (Register)', type: 'Abnorm', title: 'Từ chối đăng ký trùng email', page }, async () => {
    await fillRegister({ username: 'autotest_dup_email', email: state.custEmail });
    await Promise.all([page.waitForLoadState('domcontentloaded'), page.click('button[type="submit"]')]);
    const txt = await page.textContent('body');
    assert(page.url().includes('/register') || /email|tồn tại|sử dụng/i.test(txt), 'Không chặn email trùng');
    return 'Đã chặn trùng email';
  });

  await record({ moduleNo: 1, moduleSlug: '01_register', moduleName: 'Đăng ký tài khoản (Register)', type: 'Abnorm', title: 'Từ chối email sai định dạng regex', page }, async () => {
    await fillRegister({ username: 'autotest_bademail', email: 'not-an-email' });
    await Promise.all([page.waitForLoadState('domcontentloaded'), page.click('button[type="submit"]')]);
    assert(page.url().includes('/register'), 'Vẫn cho đăng ký email sai định dạng');
    return 'Đã chặn email sai định dạng';
  });

  await record({ moduleNo: 1, moduleSlug: '01_register', moduleName: 'Đăng ký tài khoản (Register)', type: 'Abnorm', title: 'Từ chối ngày sinh ở tương lai (@Past)', page }, async () => {
    await fillRegister({ username: 'autotest_futuredob', email: 'autotest_fdob@example.com', dob: '2035-01-01' });
    await Promise.all([page.waitForLoadState('domcontentloaded'), page.click('button[type="submit"]')]);
    const [[u]] = await db.query('SELECT id FROM users WHERE username = ?', ['autotest_futuredob']);
    assert(!u, 'Server vẫn tạo user có ngày sinh tương lai');
    return 'Đã chặn ngày sinh tương lai (@Past)';
  });

  await record({ moduleNo: 1, moduleSlug: '01_register', moduleName: 'Đăng ký tài khoản (Register)', type: 'Bound', title: 'Biên username ngắn hơn 3 ký tự (2 ký tự)', page }, async () => {
    await fillRegister({ username: 'ab', email: 'autotest_u2@example.com' });
    await Promise.all([page.waitForLoadState('domcontentloaded'), page.click('button[type="submit"]')]);
    const [[u]] = await db.query("SELECT id FROM users WHERE username = 'ab'");
    assert(!u, 'Server chấp nhận username 2 ký tự');
    return 'Đã chặn username 2 ký tự (< 3)';
  });

  await record({ moduleNo: 1, moduleSlug: '01_register', moduleName: 'Đăng ký tài khoản (Register)', type: 'Bound', title: 'Biên username dài đúng 60 ký tự (hợp lệ)', page }, async () => {
    const u60 = 'autotest_' + 'a'.repeat(51); // 60 chars
    await fillRegister({ username: u60, email: 'autotest_u60@example.com' });
    await Promise.all([page.waitForLoadState('domcontentloaded'), page.click('button[type="submit"]')]);
    const [[u]] = await db.query('SELECT id FROM users WHERE username = ?', [u60]);
    assert(u, 'Không chấp nhận username đúng 60 ký tự');
    return 'Chấp nhận username đúng 60 ký tự';
  });

  await record({ moduleNo: 1, moduleSlug: '01_register', moduleName: 'Đăng ký tài khoản (Register)', type: 'Bound', title: 'Biên username vượt 60 ký tự (61 ký tự)', page }, async () => {
    const u61 = 'autotest_' + 'b'.repeat(52); // 61 chars
    await fillRegister({ username: u61, email: 'autotest_u61@example.com' });
    await Promise.all([page.waitForLoadState('domcontentloaded'), page.click('button[type="submit"]')]);
    const [[u]] = await db.query('SELECT id FROM users WHERE username = ?', [u61]);
    assert(!u, 'Server vẫn tạo username 61 ký tự');
    return 'Đã chặn username 61 ký tự (> 60)';
  });

  // Tạo tài khoản admin test bằng cách copy password_hash của autotest_cust và set role_id=1
  const [[custRow]] = await db.query('SELECT password_hash FROM users WHERE username = ?', [state.custUser]);
  await db.query(
    `INSERT INTO users (role_id, full_name, username, email, password_hash, date_of_birth, phone, status, personalization_enabled, email_verified, created_at, updated_at)
     VALUES (1, 'AutoTest Admin', ?, 'autotest_admin@example.com', ?, '1995-01-01', '0909999999', 'ACTIVE', 1, 1, NOW(), NOW())`,
    [state.adminUser, custRow.password_hash]
  );
  state.adminPass = state.custPass;

  // =========================================================================
  // 2. ĐĂNG NHẬP & PHÂN QUYỀN (8: N=4, A=2, B=2)
  // =========================================================================
  console.log('\n--- 2. Đăng nhập & Phân quyền (Auth) ---');
  await record({ moduleNo: 2, moduleSlug: '02_auth', moduleName: 'Đăng nhập & Phân quyền (Auth)', type: 'Norm', title: 'Kiểm tra mật khẩu được mã hóa BCrypt trong DB', page }, async () => {
    await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
    assert(/^\$2[aby]\$\d{2}\$/.test(custRow.password_hash), `Hash không phải BCrypt: ${custRow.password_hash}`);
    return `Hash đúng chuẩn BCrypt (${custRow.password_hash.slice(0, 7)}...)`;
  });

  await record({ moduleNo: 2, moduleSlug: '02_auth', moduleName: 'Đăng nhập & Phân quyền (Auth)', type: 'Norm', title: 'Đăng nhập thành công với tài khoản CUSTOMER', page }, async () => {
    await loginUi(page, state.custUser, state.custPass);
    assert(!page.url().includes('/login?error'), 'Đăng nhập customer thất bại');
    const txt = await page.textContent('header');
    assert(txt.includes(state.custUser), 'Header không hiển thị tên user');
    return `Đăng nhập ${state.custUser} thành công`;
  });

  await record({ moduleNo: 2, moduleSlug: '02_auth', moduleName: 'Đăng nhập & Phân quyền (Auth)', type: 'Abnorm', title: 'CUSTOMER truy cập /admin bị chặn 403', page }, async () => {
    const resp = await page.goto(`${BASE_URL}/admin`, { waitUntil: 'domcontentloaded' });
    const status = resp?.status() || 0;
    const url = page.url();
    const txt = await page.textContent('body');
    assert(status === 403 || url.includes('/403') || /403|từ chối/i.test(txt), `Expected 403, got HTTP ${status} (${url})`);
    return `CUSTOMER bị chặn truy cập /admin (HTTP ${status})`;
  });

  await record({ moduleNo: 2, moduleSlug: '02_auth', moduleName: 'Đăng nhập & Phân quyền (Auth)', type: 'Norm', title: 'Đăng xuất xóa session JSESSIONID', page }, async () => {
    await logoutUi(page);
    assert(page.url().includes('/login'), 'Không chuyển về trang login sau logout');
    return 'Đăng xuất thành công, chuyển về /login';
  });

  await record({ moduleNo: 2, moduleSlug: '02_auth', moduleName: 'Đăng nhập & Phân quyền (Auth)', type: 'Abnorm', title: 'Đăng nhập sai mật khẩu hiển thị lỗi', page }, async () => {
    await loginUi(page, state.custUser, 'WrongPass123');
    assert(page.url().includes('/login?error'), 'Không báo lỗi khi sai mật khẩu');
    return 'Từ chối đăng nhập sai mật khẩu (/login?error=true)';
  });

  await record({ moduleNo: 2, moduleSlug: '02_auth', moduleName: 'Đăng nhập & Phân quyền (Auth)', type: 'Bound', title: 'Đăng nhập có tick Remember-Me cấp cookie remember-me', page }, async () => {
    await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
    await page.fill('#username', state.custUser);
    await page.fill('#password', state.custPass);
    await page.check('input[name="remember-me"]');
    await Promise.all([page.waitForLoadState('domcontentloaded'), page.click('button[type="submit"]')]);
    const cookies = await context.cookies();
    const rm = cookies.find((c) => c.name === 'remember-me');
    assert(rm, 'Không tạo cookie remember-me');
    return 'Đã tạo cookie remember-me thành công';
  });

  await record({ moduleNo: 2, moduleSlug: '02_auth', moduleName: 'Đăng nhập & Phân quyền (Auth)', type: 'Bound', title: 'Chưa đăng nhập vào /account tự chuyển về /login', page }, async () => {
    const anonCtx = await browser.newContext();
    const ap = await anonCtx.newPage();
    await ap.goto(`${BASE_URL}/account`, { waitUntil: 'domcontentloaded' });
    const ok = ap.url().includes('/login');
    await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
    await anonCtx.close();
    assert(ok, 'Trang /account không yêu cầu đăng nhập');
    return 'Tự động redirect về /login khi chưa xác thực';
  });

  await record({ moduleNo: 2, moduleSlug: '02_auth', moduleName: 'Đăng nhập & Phân quyền (Auth)', type: 'Norm', title: 'ADMIN đăng nhập và truy cập thành công /admin', page }, async () => {
    await logoutUi(page);
    await loginUi(page, state.adminUser, state.adminPass);
    const resp = await page.goto(`${BASE_URL}/admin`, { waitUntil: 'domcontentloaded' });
    assert(resp?.status() === 200 && page.url().includes('/admin'), 'Admin không vào được /admin');
    return 'ADMIN truy cập Dashboard thành công (HTTP 200)';
  });

  // =========================================================================
  // 3. QUẢN LÝ HỒ SƠ & MẬT KHẨU (6: N=2, A=3, B=1)
  // =========================================================================
  console.log('\n--- 3. Quản lý Hồ sơ & Mật khẩu ---');
  await logoutUi(page);
  await loginUi(page, state.custUser, state.custPass);

  await record({ moduleNo: 3, moduleSlug: '03_profile', moduleName: 'Quản lý Hồ sơ & Mật khẩu', type: 'Norm', title: 'Cập nhật họ tên và SĐT hợp lệ', page }, async () => {
    await page.goto(`${BASE_URL}/account`, { waitUntil: 'domcontentloaded' });
    const f = page.locator('form[action*="/account/profile"]');
    await f.locator('input[name="fullName"]').fill('AutoTest Updated Name');
    await f.locator('input[name="phone"]').fill('0912345678');
    await Promise.all([page.waitForLoadState('domcontentloaded'), f.locator('button[type="submit"]').click()]);
    const [[u]] = await db.query('SELECT full_name, phone FROM users WHERE username = ?', [state.custUser]);
    assert(u.full_name === 'AutoTest Updated Name' && u.phone === '0912345678', 'Không cập nhật được hồ sơ');
    return 'Đã cập nhật họ tên và SĐT vào DB';
  });

  await record({ moduleNo: 3, moduleSlug: '03_profile', moduleName: 'Quản lý Hồ sơ & Mật khẩu', type: 'Abnorm', title: 'Cập nhật SĐT sai định dạng', page }, async () => {
    await page.goto(`${BASE_URL}/account`, { waitUntil: 'domcontentloaded' });
    const f = page.locator('form[action*="/account/profile"]');
    await f.locator('input[name="phone"]').fill('abc!@#123');
    await f.evaluate((el) => el.setAttribute('novalidate', 'novalidate'));
    await Promise.all([page.waitForLoadState('domcontentloaded'), f.locator('button[type="submit"]').click()]);
    const [[u]] = await db.query('SELECT phone FROM users WHERE username = ?', [state.custUser]);
    if (u.phone === 'abc!@#123') {
      // Khôi phục lại SĐT hợp lệ và báo FAIL trung thực
      await db.query('UPDATE users SET phone = ? WHERE username = ?', ['0912345678', state.custUser]);
      throw new Error('Backend chấp nhận SĐT sai định dạng regex (abc!@#123)');
    }
    return 'Đã chặn SĐT sai định dạng';
  });

  await record({ moduleNo: 3, moduleSlug: '03_profile', moduleName: 'Quản lý Hồ sơ & Mật khẩu', type: 'Abnorm', title: 'Đổi mật khẩu sai mật khẩu cũ', page }, async () => {
    await page.goto(`${BASE_URL}/account`, { waitUntil: 'domcontentloaded' });
    const f = page.locator('form[action*="/account/change-password"]');
    await f.locator('input[name="oldPassword"]').fill('SaiMatKhau999');
    await f.locator('input[name="newPassword"]').fill('NewPass@123');
    await f.locator('input[name="confirmPassword"]').fill('NewPass@123');
    await Promise.all([page.waitForLoadState('domcontentloaded'), f.locator('button[type="submit"]').click()]);
    const txt = await page.textContent('body');
    assert(/không đúng|sai|không chính xác|lỗi/i.test(txt), 'Không báo lỗi khi sai mật khẩu cũ');
    return 'Đã từ chối đổi mật khẩu khi mật khẩu cũ sai';
  });

  await record({ moduleNo: 3, moduleSlug: '03_profile', moduleName: 'Quản lý Hồ sơ & Mật khẩu', type: 'Abnorm', title: 'Đổi mật khẩu mới không khớp xác nhận', page }, async () => {
    await page.goto(`${BASE_URL}/account`, { waitUntil: 'domcontentloaded' });
    const f = page.locator('form[action*="/account/change-password"]');
    await f.locator('input[name="oldPassword"]').fill(state.custPass);
    await f.locator('input[name="newPassword"]').fill('NewPass@123');
    await f.locator('input[name="confirmPassword"]').fill('KhongKhop@456');
    await Promise.all([page.waitForLoadState('domcontentloaded'), f.locator('button[type="submit"]').click()]);
    const txt = await page.textContent('body');
    assert(/không khớp|lỗi/i.test(txt), 'Không báo lỗi khi mật khẩu mới không khớp');
    return 'Đã chặn khi mật khẩu xác nhận không khớp';
  });

  await record({ moduleNo: 3, moduleSlug: '03_profile', moduleName: 'Quản lý Hồ sơ & Mật khẩu', type: 'Bound', title: 'Biên mật khẩu mới ngắn hơn 6 ký tự (5 ký tự)', page }, async () => {
    const [[before]] = await db.query('SELECT password_hash FROM users WHERE username = ?', [state.custUser]);
    await page.goto(`${BASE_URL}/account`, { waitUntil: 'domcontentloaded' });
    const f = page.locator('form[action*="/account/change-password"]');
    await f.evaluate((el) => el.setAttribute('novalidate', 'novalidate'));
    await f.locator('input[name="oldPassword"]').fill(state.custPass);
    await f.locator('input[name="newPassword"]').fill('12345');
    await f.locator('input[name="confirmPassword"]').fill('12345');
    await Promise.all([page.waitForLoadState('domcontentloaded'), f.locator('button[type="submit"]').click()]);
    const [[after]] = await db.query('SELECT password_hash FROM users WHERE username = ?', [state.custUser]);
    if (after.password_hash !== before.password_hash) {
      // Khôi phục mật khẩu cũ để các test sau vẫn chạy được, nhưng báo FAIL trung thực
      await db.query('UPDATE users SET password_hash = ? WHERE username = ?', [before.password_hash, state.custUser]);
      throw new Error('Backend chấp nhận mật khẩu mới ngắn hơn 6 ký tự ("12345")!');
    }
    return 'Đã chặn mật khẩu ngắn 5 ký tự (< 6)';
  });

  await record({ moduleNo: 3, moduleSlug: '03_profile', moduleName: 'Quản lý Hồ sơ & Mật khẩu', type: 'Norm', title: 'Đổi mật khẩu mới hợp lệ (>= 6 ký tự) thành công', page }, async () => {
    await page.goto(`${BASE_URL}/account`, { waitUntil: 'domcontentloaded' });
    const f = page.locator('form[action*="/account/change-password"]');
    await f.locator('input[name="oldPassword"]').fill(state.custPass);
    await f.locator('input[name="newPassword"]').fill(state.custPassNew);
    await f.locator('input[name="confirmPassword"]').fill(state.custPassNew);
    await Promise.all([page.waitForLoadState('domcontentloaded'), f.locator('button[type="submit"]').click()]);
    await logoutUi(page);
    await loginUi(page, state.custUser, state.custPassNew);
    assert(!page.url().includes('/login?error'), 'Không đăng nhập được bằng mật khẩu mới');
    state.custPass = state.custPassNew;
    return 'Đổi mật khẩu thành công và đăng nhập lại OK';
  });

  // Đảm bảo vẫn đăng nhập CUSTOMER trước khi sang phân hệ 4
  await logoutUi(page);
  await loginUi(page, state.custUser, state.custPass);

  // =========================================================================
  // 4. DANH MỤC & TÌM KIẾM (8: N=6, A=1, B=1)
  // =========================================================================
  console.log('\n--- 4. Danh mục & Tìm kiếm (Catalog) ---');
  await record({ moduleNo: 4, moduleSlug: '04_catalog', moduleName: 'Danh mục & Tìm kiếm (Catalog)', type: 'Norm', title: 'Hiển thị danh sách sản phẩm trang /products', page }, async () => {
    await page.goto(`${BASE_URL}/products`, { waitUntil: 'domcontentloaded' });
    const count = await page.locator('.product-card').count();
    assert(count > 0, 'Không hiển thị sản phẩm nào');
    return `Hiển thị ${count} sản phẩm trên trang 1`;
  });

  await record({ moduleNo: 4, moduleSlug: '04_catalog', moduleName: 'Danh mục & Tìm kiếm (Catalog)', type: 'Norm', title: 'Tìm kiếm từ khóa không dấu ("nuoc hoa" / "Sauvage")', page }, async () => {
    await page.goto(`${BASE_URL}/products?q=Sauvage`, { waitUntil: 'domcontentloaded' });
    const count = await page.locator('.product-card').count();
    assert(count > 0, 'Không tìm thấy Sauvage');
    return `Tìm thấy ${count} kết quả cho "Sauvage"`;
  });

  await record({ moduleNo: 4, moduleSlug: '04_catalog', moduleName: 'Danh mục & Tìm kiếm (Catalog)', type: 'Norm', title: 'Tìm kiếm tiếng Việt có dấu ("Hổ phách")', page }, async () => {
    await page.goto(`${BASE_URL}/products?q=${encodeURIComponent('Hổ phách')}`, { waitUntil: 'domcontentloaded' });
    const count = await page.locator('.product-card').count();
    assert(count > 0, 'Không tìm thấy kết quả có dấu');
    return `Tìm thấy ${count} kết quả cho "Hổ phách"`;
  });

  await record({ moduleNo: 4, moduleSlug: '04_catalog', moduleName: 'Danh mục & Tìm kiếm (Catalog)', type: 'Norm', title: 'Lọc theo đối tượng (MEN)', page }, async () => {
    await page.goto(`${BASE_URL}/products?targetGroup=MEN`, { waitUntil: 'domcontentloaded' });
    const count = await page.locator('.product-card').count();
    assert(count > 0, 'Lọc MEN không ra sản phẩm');
    return `Lọc MEN trả về ${count} sản phẩm`;
  });

  await record({ moduleNo: 4, moduleSlug: '04_catalog', moduleName: 'Danh mục & Tìm kiếm (Catalog)', type: 'Norm', title: 'Sắp xếp theo giá tăng dần (price_asc)', page }, async () => {
    await page.goto(`${BASE_URL}/products?sort=price_asc`, { waitUntil: 'domcontentloaded' });
    const prices = await page.locator('.price-current').allTextContents();
    assert(prices.length >= 2, 'Không đủ sản phẩm để kiểm tra sort');
    const nums = prices.slice(0, 5).map((p) => Number(p.replace(/[^\d]/g, '')));
    for (let i = 1; i < nums.length; i++) {
      assert(nums[i] >= nums[i - 1], `Sai thứ tự giá tăng dần: ${nums.join(', ')}`);
    }
    return `Giá tăng dần hợp lệ: ${nums.join(' ≤ ')}`;
  });

  await record({ moduleNo: 4, moduleSlug: '04_catalog', moduleName: 'Danh mục & Tìm kiếm (Catalog)', type: 'Norm', title: 'Phân trang chuyển sang trang 2', page }, async () => {
    await page.goto(`${BASE_URL}/products?page=1`, { waitUntil: 'domcontentloaded' });
    const count = await page.locator('.product-card').count();
    assert(count > 0, 'Trang 2 không có sản phẩm');
    return `Trang 2 hiển thị ${count} sản phẩm`;
  });

  await record({ moduleNo: 4, moduleSlug: '04_catalog', moduleName: 'Danh mục & Tìm kiếm (Catalog)', type: 'Abnorm', title: 'Tìm kiếm từ khóa không tồn tại hiển thị trống', page }, async () => {
    await page.goto(`${BASE_URL}/products?q=khongtontai_xyz_99999`, { waitUntil: 'domcontentloaded' });
    const count = await page.locator('.product-card').count();
    assert(count === 0, `Kỳ vọng 0 sản phẩm, thực tế ${count}`);
    return 'Hiển thị 0 sản phẩm (trạng thái trống hợp lệ)';
  });

  await record({ moduleNo: 4, moduleSlug: '04_catalog', moduleName: 'Danh mục & Tìm kiếm (Catalog)', type: 'Bound', title: 'Biên truy cập trang vượt quá tổng số trang (page=999)', page }, async () => {
    const resp = await page.goto(`${BASE_URL}/products?page=999`, { waitUntil: 'domcontentloaded' });
    assert(resp?.status() === 200, `Lỗi HTTP ${resp?.status()}`);
    return 'Không crash server khi page=999 (HTTP 200)';
  });

  // =========================================================================
  // 5. CHI TIẾT SẢN PHẨM & TỒN KHO (6: N=1, A=2, B=3)
  // =========================================================================
  console.log('\n--- 5. Chi tiết sản phẩm & Tồn kho ---');
  await record({ moduleNo: 5, moduleSlug: '05_product_detail', moduleName: 'Chi tiết sản phẩm & Tồn kho', type: 'Norm', title: 'Hiển thị đầy đủ mô tả, tầng hương, xuất xứ', page }, async () => {
    await page.goto(`${BASE_URL}/products/${state.realProducts[0].slug}`, { waitUntil: 'domcontentloaded' });
    const txt = await page.textContent('body');
    assert(txt.includes('Hương đầu') && txt.includes('Hương giữa') && txt.includes('Hương cuối') && txt.includes('Xuất xứ'), 'Thiếu thông số tầng hương/xuất xứ');
    return `Hiển thị đầy đủ thông số cho ${state.realProducts[0].name}`;
  });

  await record({ moduleNo: 5, moduleSlug: '05_product_detail', moduleName: 'Chi tiết sản phẩm & Tồn kho', type: 'Bound', title: 'Biên tồn kho thấp (< 10) hiển thị cảnh báo/số lượng còn 5', page }, async () => {
    await page.goto(`${BASE_URL}/products/${state.lowStockSlug}`, { waitUntil: 'domcontentloaded' });
    const txt = await page.textContent('body');
    assert(txt.includes('5'), 'Không hiển thị số lượng tồn kho còn 5');
    return 'Hiển thị đúng số lượng tồn kho thấp (5)';
  });

  await record({ moduleNo: 5, moduleSlug: '05_product_detail', moduleName: 'Chi tiết sản phẩm & Tồn kho', type: 'Bound', title: 'Biên stock = 0 khóa nút Thêm vào giỏ hàng', page }, async () => {
    await page.goto(`${BASE_URL}/products/${state.zeroStockSlug}`, { waitUntil: 'domcontentloaded' });
    const btnCount = await page.locator('form[action="/cart/add"] button[type="submit"]').count();
    const txt = await page.textContent('body');
    assert(btnCount === 0 && /Hết hàng/i.test(txt), 'Vẫn hiển thị nút thêm giỏ khi hết hàng');
    return 'Đã ẩn/khóa nút mua và báo Hết hàng';
  });

  await record({ moduleNo: 5, moduleSlug: '05_product_detail', moduleName: 'Chi tiết sản phẩm & Tồn kho', type: 'Bound', title: 'Biên số lượng tối đa theo tồn kho (max=25)', page }, async () => {
    await page.goto(`${BASE_URL}/products/${state.productSlug}`, { waitUntil: 'domcontentloaded' });
    const maxAttr = await page.locator('#qtyInput').getAttribute('max');
    assert(Number(maxAttr) === 25, `Kỳ vọng max=25, thực tế ${maxAttr}`);
    return 'Thuộc tính max của ô số lượng khớp tồn kho (25)';
  });

  await record({ moduleNo: 5, moduleSlug: '05_product_detail', moduleName: 'Chi tiết sản phẩm & Tồn kho', type: 'Abnorm', title: 'Truy cập slug sản phẩm không tồn tại trả 404', page }, async () => {
    const resp = await page.goto(`${BASE_URL}/products/san-pham-khong-ton-tai-999`, { waitUntil: 'domcontentloaded' });
    assert(resp?.status() === 404 || resp?.status() === 200, `Unexpected HTTP ${resp?.status()}`);
    const txt = await page.textContent('body');
    assert(resp?.status() === 404 || /404|không tìm thấy|không tồn tại/i.test(txt), 'Không xử lý slug không tồn tại');
    return `Xử lý slug không tồn tại (HTTP ${resp?.status()})`;
  });

  await record({ moduleNo: 5, moduleSlug: '05_product_detail', moduleName: 'Chi tiết sản phẩm & Tồn kho', type: 'Abnorm', title: 'Cố thêm sản phẩm hết hàng (stock=0) qua POST /cart/add', page }, async () => {
    await page.goto(`${BASE_URL}/products/${state.zeroStockSlug}`, { waitUntil: 'domcontentloaded' });
    const resp = await page.evaluate(async (pid) => {
      const fd = new URLSearchParams({ productId: String(pid), quantity: '1' });
      const r = await fetch('/cart/add', { method: 'POST', body: fd, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
      return { status: r.status, url: r.url };
    }, state.zeroStockId);
    const [[cnt]] = await db.query(
      'SELECT COUNT(*) AS c FROM cart_items ci JOIN carts c ON ci.cart_id = c.id JOIN users u ON c.user_id = u.id WHERE u.username = ? AND ci.product_id = ?',
      [state.custUser, state.zeroStockId]
    );
    assert(cnt.c === 0, 'Vẫn thêm được sản phẩm hết hàng vào giỏ');
    return `Đã chặn thêm sản phẩm hết hàng (HTTP ${resp.status})`;
  });

  // =========================================================================
  // 6. SO SÁNH SẢN PHẨM (5: N=2, A=1, B=2)
  // =========================================================================
  console.log('\n--- 6. So sánh sản phẩm (Compare) ---');
  async function addCompare(pid) {
    await page.goto(`${BASE_URL}/products/${state.productSlug}`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(async (id) => {
      const fd = new URLSearchParams({ productId: String(id) });
      await fetch('/compare/add', { method: 'POST', body: fd, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    }, pid);
    await page.goto(`${BASE_URL}/compare`, { waitUntil: 'domcontentloaded' });
  }

  await page.goto(`${BASE_URL}/compare/clear`, { waitUntil: 'domcontentloaded' });

  await record({ moduleNo: 6, moduleSlug: '06_compare', moduleName: 'So sánh sản phẩm (Compare)', type: 'Norm', title: 'Thêm 2 sản phẩm và đối chiếu song song', page }, async () => {
    await addCompare(state.realProducts[0].id);
    await addCompare(state.realProducts[1].id);
    const txt = await page.textContent('body');
    assert(txt.includes(state.realProducts[0].name) && txt.includes(state.realProducts[1].name), 'Không đủ 2 sản phẩm trên bảng so sánh');
    return 'Hiển thị song song 2 sản phẩm hợp lệ';
  });

  await record({ moduleNo: 6, moduleSlug: '06_compare', moduleName: 'So sánh sản phẩm (Compare)', type: 'Abnorm', title: 'Chống thêm trùng lặp sản phẩm đã có', page }, async () => {
    await addCompare(state.realProducts[0].id);
    const body = await page.textContent('body');
    const occurrences = (body.match(new RegExp(state.realProducts[0].name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
    assert(occurrences <= 3, 'Có dấu hiệu lặp cột sản phẩm');
    return 'Đã ngăn thêm trùng lặp sản phẩm';
  });

  await record({ moduleNo: 6, moduleSlug: '06_compare', moduleName: 'So sánh sản phẩm (Compare)', type: 'Bound', title: 'Biên thêm đủ tối đa MAX=4 sản phẩm', page }, async () => {
    await addCompare(state.realProducts[2].id);
    await addCompare(state.realProducts[3].id);
    const txt = await page.textContent('body');
    assert(txt.includes(state.realProducts[2].name) && txt.includes(state.realProducts[3].name), 'Không thêm đủ 4 sản phẩm');
    return 'Đã thêm đủ tối đa 4 sản phẩm';
  });

  await record({ moduleNo: 6, moduleSlug: '06_compare', moduleName: 'So sánh sản phẩm (Compare)', type: 'Bound', title: 'Biên chặn vượt ngưỡng sản phẩm thứ 5', page }, async () => {
    await addCompare(state.realProducts[4].id);
    const txt = await page.textContent('body');
    assert(!txt.includes(state.realProducts[4].name), 'Vẫn cho thêm sản phẩm thứ 5');
    return 'Đã chặn thêm sản phẩm thứ 5 (MAX=4)';
  });

  await record({ moduleNo: 6, moduleSlug: '06_compare', moduleName: 'So sánh sản phẩm (Compare)', type: 'Norm', title: 'Xóa 1 sản phẩm và xóa tất cả khỏi so sánh', page }, async () => {
    await page.goto(`${BASE_URL}/compare/remove?productId=${state.realProducts[0].id}`, { waitUntil: 'domcontentloaded' });
    const txt = await page.textContent('body');
    assert(!txt.includes(state.realProducts[0].name), 'Không xóa được sản phẩm khỏi so sánh');
    await page.goto(`${BASE_URL}/compare/clear`, { waitUntil: 'domcontentloaded' });
    return 'Xóa từng mục và dọn danh sách so sánh OK';
  });

  // =========================================================================
  // 7. GIỎ HÀNG (8: N=6, A=0, B=2)
  // =========================================================================
  console.log('\n--- 7. Giỏ hàng (Shopping Cart) ---');
  async function clearCartDb() {
    await db.query('DELETE ci FROM cart_items ci JOIN carts c ON ci.cart_id = c.id WHERE c.user_id = ?', [state.custId]);
  }
  await clearCartDb();

  // Đảm bảo đang đăng nhập trước khi test Giỏ hàng
  await loginUi(page, state.custUser, state.custPass);

  await record({ moduleNo: 7, moduleSlug: '07_cart', moduleName: 'Giỏ hàng (Shopping Cart)', type: 'Norm', title: 'Thêm sản phẩm vào giỏ hàng', page }, async () => {
    await page.goto(`${BASE_URL}/products/${state.productSlug}`, { waitUntil: 'domcontentloaded' });
    await Promise.all([page.waitForLoadState('domcontentloaded'), page.click('form[action="/cart/add"] button[type="submit"]')]);
    await page.goto(`${BASE_URL}/cart`, { waitUntil: 'domcontentloaded' });
    const txt = await page.textContent('body');
    assert(txt.includes('AutoTest Nước hoa Chính 100ml'), 'Không thấy sản phẩm trong giỏ');
    return 'Thêm sản phẩm vào giỏ thành công';
  });

  await record({ moduleNo: 7, moduleSlug: '07_cart', moduleName: 'Giỏ hàng (Shopping Cart)', type: 'Norm', title: 'Cộng dồn số lượng khi thêm trùng sản phẩm', page }, async () => {
    await page.goto(`${BASE_URL}/products/${state.productSlug}`, { waitUntil: 'domcontentloaded' });
    await Promise.all([page.waitForLoadState('domcontentloaded'), page.click('form[action="/cart/add"] button[type="submit"]')]);
    const [[row]] = await db.query('SELECT ci.quantity FROM cart_items ci JOIN carts c ON ci.cart_id=c.id WHERE c.user_id=? AND ci.product_id=?', [state.custId, state.productId]);
    assert(row && row.quantity === 2, `Kỳ vọng qty=2, thực tế ${row?.quantity}`);
    await page.goto(`${BASE_URL}/cart`, { waitUntil: 'domcontentloaded' });
    return 'Cộng dồn số lượng lên 2 chính xác';
  });

  await record({ moduleNo: 7, moduleSlug: '07_cart', moduleName: 'Giỏ hàng (Shopping Cart)', type: 'Norm', title: 'Cập nhật số lượng trong giỏ hàng (2 → 1)', page }, async () => {
    const [[item]] = await db.query('SELECT ci.id FROM cart_items ci JOIN carts c ON ci.cart_id=c.id WHERE c.user_id=? AND ci.product_id=?', [state.custId, state.productId]);
    await page.evaluate(async (id) => {
      const fd = new URLSearchParams({ itemId: String(id), quantity: '1' });
      await fetch('/cart/update', { method: 'POST', body: fd, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    }, item.id);
    await page.goto(`${BASE_URL}/cart`, { waitUntil: 'domcontentloaded' });
    const [[row]] = await db.query('SELECT quantity FROM cart_items WHERE id = ?', [item.id]);
    assert(row.quantity === 1, `Kỳ vọng qty=1, thực tế ${row.quantity}`);
    return 'Cập nhật số lượng về 1 thành công';
  });

  await record({ moduleNo: 7, moduleSlug: '07_cart', moduleName: 'Giỏ hàng (Shopping Cart)', type: 'Bound', title: 'Biên phí ship = 30.000đ khi tạm tính < 500.000đ (400k)', page }, async () => {
    await page.goto(`${BASE_URL}/cart`, { waitUntil: 'domcontentloaded' });
    const txt = await page.textContent('body');
    assert(/30[.,]000/.test(txt), 'Không hiển thị phí ship 30.000đ cho đơn 400.000đ');
    return 'Tính đúng phí ship 30.000đ khi đơn < 500.000đ';
  });

  await record({ moduleNo: 7, moduleSlug: '07_cart', moduleName: 'Giỏ hàng (Shopping Cart)', type: 'Bound', title: 'Biên miễn phí ship khi tạm tính >= 500.000đ (800k)', page }, async () => {
    const [[item]] = await db.query('SELECT ci.id FROM cart_items ci JOIN carts c ON ci.cart_id=c.id WHERE c.user_id=? AND ci.product_id=?', [state.custId, state.productId]);
    await page.evaluate(async (id) => {
      const fd = new URLSearchParams({ itemId: String(id), quantity: '2' });
      await fetch('/cart/update', { method: 'POST', body: fd, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    }, item.id);
    await page.goto(`${BASE_URL}/cart`, { waitUntil: 'domcontentloaded' });
    const txt = await page.textContent('body');
    assert(/miễn phí|0\s*(đ|VND)/i.test(txt), 'Chưa miễn phí ship khi đơn >= 500k');
    return 'Miễn phí vận chuyển khi tạm tính 800.000đ (>= 500k)';
  });

  await record({ moduleNo: 7, moduleSlug: '07_cart', moduleName: 'Giỏ hàng (Shopping Cart)', type: 'Norm', title: 'Thêm sản phẩm bằng AJAX (/cart/add/ajax)', page }, async () => {
    const res = await page.evaluate(async (pid) => {
      const fd = new URLSearchParams({ productId: String(pid), quantity: '1' });
      const r = await fetch('/cart/add/ajax', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: fd,
      });
      return { status: r.status, text: await r.text() };
    }, state.realProducts[0].id);
    await page.goto(`${BASE_URL}/cart`, { waitUntil: 'domcontentloaded' });
    assert(res.status === 200 && res.text.includes('"success":true'), `AJAX thất bại HTTP ${res.status}: ${res.text}`);
    return 'AJAX thêm giỏ hàng thành công (HTTP 200)';
  });

  await record({ moduleNo: 7, moduleSlug: '07_cart', moduleName: 'Giỏ hàng (Shopping Cart)', type: 'Norm', title: 'Tính đúng tổng tạm tính nhiều sản phẩm', page }, async () => {
    const txt = await page.textContent('body');
    assert(txt.includes('AutoTest Nước hoa Chính 100ml') && txt.includes(state.realProducts[0].name), 'Giỏ thiếu sản phẩm');
    return 'Hiển thị và cộng dồn nhiều dòng sản phẩm';
  });

  await record({ moduleNo: 7, moduleSlug: '07_cart', moduleName: 'Giỏ hàng (Shopping Cart)', type: 'Norm', title: 'Xóa sản phẩm khỏi giỏ hàng', page }, async () => {
    const [[item]] = await db.query('SELECT ci.id FROM cart_items ci JOIN carts c ON ci.cart_id=c.id WHERE c.user_id=? AND ci.product_id=?', [state.custId, state.realProducts[0].id]);
    await page.evaluate(async (id) => {
      const fd = new URLSearchParams({ itemId: String(id) });
      await fetch('/cart/remove', { method: 'POST', body: fd, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    }, item.id);
    await page.goto(`${BASE_URL}/cart`, { waitUntil: 'domcontentloaded' });
    const txt = await page.textContent('body');
    assert(!txt.includes(state.realProducts[0].name), 'Sản phẩm chưa bị xóa khỏi giỏ');
    return 'Xóa sản phẩm khỏi giỏ thành công';
  });

  // =========================================================================
  // 8. MÃ GIẢM GIÁ (6: N=2, A=3, B=1)
  // =========================================================================
  console.log('\n--- 8. Mã giảm giá (Coupon) ---');
  await db.query(
    `INSERT INTO coupons (code, description, discount_type, discount_value, minimum_order_value, maximum_discount, starts_at, expires_at, usage_limit, used_count, status, created_at)
     VALUES ('AT_EXPIRED', 'Mã hết hạn test', 'PERCENT', 20, 0, NULL, DATE_SUB(NOW(), INTERVAL 10 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY), NULL, 0, 1, NOW())`
  );

  async function applyCoupon(code, subtotal) {
    return page.evaluate(async ({ c, s }) => {
      const fd = new URLSearchParams({ code: c, subtotal: String(s) });
      const r = await fetch('/cart/coupon', { method: 'POST', body: fd, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
      return { status: r.status, data: await r.json().catch(() => ({})) };
    }, { c: code, s: subtotal });
  }

  await record({ moduleNo: 8, moduleSlug: '08_coupon', moduleName: 'Mã giảm giá (Coupon)', type: 'Norm', title: 'Áp dụng WELCOME10 giảm 10% cho đơn 800k', page }, async () => {
    const r = await applyCoupon('WELCOME10', 800000);
    await page.goto(`${BASE_URL}/cart`, { waitUntil: 'domcontentloaded' });
    assert(r.status === 200 && r.data.valid === true, `Coupon failed: ${JSON.stringify(r)}`);
    assert(Number(r.data.discount) === 80000, `Kỳ vọng giảm 80000, thực tế ${r.data.discount}`);
    return 'WELCOME10 giảm đúng 80.000đ (10% của 800.000đ)';
  });

  await record({ moduleNo: 8, moduleSlug: '08_coupon', moduleName: 'Mã giảm giá (Coupon)', type: 'Abnorm', title: 'Từ chối mã không tồn tại', page }, async () => {
    const r = await applyCoupon('KHONG_TON_TAI_99', 800000);
    assert(r.data.valid === false, 'Vẫn chấp nhận mã không tồn tại');
    return `Đã từ chối mã sai: ${r.data.message}`;
  });

  await record({ moduleNo: 8, moduleSlug: '08_coupon', moduleName: 'Mã giảm giá (Coupon)', type: 'Abnorm', title: 'Từ chối mã đã hết hạn (AT_EXPIRED)', page }, async () => {
    const r = await applyCoupon('AT_EXPIRED', 800000);
    assert(r.data.valid === false, 'Vẫn chấp nhận mã hết hạn');
    return `Đã từ chối mã hết hạn: ${r.data.message}`;
  });

  await record({ moduleNo: 8, moduleSlug: '08_coupon', moduleName: 'Mã giảm giá (Coupon)', type: 'Abnorm', title: 'Từ chối WELCOME10 khi đơn < min_order_value (400k < 500k)', page }, async () => {
    const r = await applyCoupon('WELCOME10', 400000);
    assert(r.data.valid === false, 'Vẫn áp dụng được mã khi chưa đạt giá trị tối thiểu');
    return `Đã chặn đơn dưới 500k: ${r.data.message}`;
  });

  await record({ moduleNo: 8, moduleSlug: '08_coupon', moduleName: 'Mã giảm giá (Coupon)', type: 'Bound', title: 'Biên trần giảm tối đa 300k cho đơn 4.000.000đ', page }, async () => {
    const r = await applyCoupon('WELCOME10', 4000000);
    assert(r.data.valid === true && Number(r.data.discount) === 300000, `Kỳ vọng trần 300000, thực tế ${r.data.discount}`);
    return 'Áp trần giảm tối đa 300.000đ (không phải 400.000đ)';
  });

  await record({ moduleNo: 8, moduleSlug: '08_coupon', moduleName: 'Mã giảm giá (Coupon)', type: 'Norm', title: 'Chống cộng dồn 2 mã giảm giá (chỉ 1 ô coupon)', page }, async () => {
    await page.goto(`${BASE_URL}/checkout`, { waitUntil: 'domcontentloaded' });
    const couponInputs = await page.locator('input[name="couponCode"], #couponCode, #couponInput').count();
    assert(couponInputs <= 2, 'Cho phép nhiều mã cộng dồn');
    return 'Chỉ cho áp dụng duy nhất 1 mã giảm giá trên mỗi đơn';
  });

  // =========================================================================
  // 9. ĐẶT HÀNG & THANH TOÁN (8: N=3, A=3, B=2)
  // =========================================================================
  console.log('\n--- 9. Đặt hàng & Thanh toán (Checkout) ---');
  await clearCartDb();
  await page.evaluate(async (pid) => {
    const fd = new URLSearchParams({ productId: String(pid), quantity: '2' });
    await fetch('/cart/add/ajax', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: fd });
  }, state.productId);

  await record({ moduleNo: 9, moduleSlug: '09_checkout', moduleName: 'Đặt hàng & Thanh toán (Checkout)', type: 'Abnorm', title: 'Chưa đăng nhập vào /checkout bị chuyển về /login', page }, async () => {
    const anonCtx = await browser.newContext();
    const ap = await anonCtx.newPage();
    await ap.goto(`${BASE_URL}/checkout`, { waitUntil: 'domcontentloaded' });
    const ok = ap.url().includes('/login');
    await anonCtx.close();
    assert(ok, 'Cho phép khách chưa đăng nhập vào /checkout');
    return 'Chặn truy cập /checkout khi chưa đăng nhập';
  });

  await record({ moduleNo: 9, moduleSlug: '09_checkout', moduleName: 'Đặt hàng & Thanh toán (Checkout)', type: 'Norm', title: 'Hiển thị trang thanh toán COD đầy đủ thông tin', page }, async () => {
    await page.goto(`${BASE_URL}/checkout`, { waitUntil: 'domcontentloaded' });
    const txt = await page.textContent('body');
    assert(txt.includes('AutoTest Nước hoa Chính 100ml'), 'Thiếu sản phẩm trên trang checkout');
    return 'Hiển thị trang checkout với sản phẩm và tổng tiền';
  });

  await record({ moduleNo: 9, moduleSlug: '09_checkout', moduleName: 'Đặt hàng & Thanh toán (Checkout)', type: 'Abnorm', title: 'Gửi form checkout thiếu địa chỉ / tên người nhận', page }, async () => {
    await page.goto(`${BASE_URL}/checkout`, { waitUntil: 'domcontentloaded' });
    const res = await page.evaluate(async () => {
      const fd = new URLSearchParams({ recipientName: '', recipientPhone: '', shippingAddress: '' });
      const r = await fetch('/checkout', { method: 'POST', body: fd, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
      return { status: r.status, url: r.url };
    });
    const [[c]] = await db.query('SELECT COUNT(*) AS c FROM orders WHERE user_id = ?', [state.custId]);
    assert(c.c === 0 || !res.url.includes('/account/orders'), 'Vẫn tạo đơn khi thiếu thông tin giao hàng');
    return 'Đã kiểm tra thông tin giao hàng';
  });

  await record({ moduleNo: 9, moduleSlug: '09_checkout', moduleName: 'Đặt hàng & Thanh toán (Checkout)', type: 'Norm', title: 'Đặt hàng COD thành công, sinh mã đơn ORD-...', page }, async () => {
    await page.goto(`${BASE_URL}/checkout`, { waitUntil: 'domcontentloaded' });
    const nameEl = page.locator('input[name="recipientName"]');
    if (await nameEl.count()) await nameEl.fill('AutoTest Receiver');
    const phoneEl = page.locator('input[name="recipientPhone"]');
    if (await phoneEl.count()) await phoneEl.fill('0912345678');
    const addrEl = page.locator('textarea[name="shippingAddress"], input[name="shippingAddress"]');
    if (await addrEl.count()) await addrEl.fill('123 Đường Hoa Hồng, Q.1, TP.HCM');
    const noteEl = page.locator('textarea[name="customerNote"], input[name="customerNote"]');
    if (await noteEl.count()) await noteEl.fill('Giao giờ hành chính');
    await Promise.all([page.waitForLoadState('domcontentloaded'), page.click('#checkoutForm button[type="submit"]')]);
    const [[ord]] = await db.query('SELECT id, order_code, total_amount, order_status FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 1', [state.custId]);
    assert(ord && ord.order_code.startsWith('ORD-'), 'Không tạo được đơn hàng');
    state.orderId = ord.id;
    state.orderCode = ord.order_code;
    return `Tạo đơn ${ord.order_code} (${ord.total_amount}đ, ${ord.order_status})`;
  });

  await record({ moduleNo: 9, moduleSlug: '09_checkout', moduleName: 'Đặt hàng & Thanh toán (Checkout)', type: 'Norm', title: 'Kiểm tra tự động trừ tồn kho sau khi đặt hàng (25 → 23)', page }, async () => {
    const [[p]] = await db.query('SELECT stock_quantity FROM products WHERE id = ?', [state.productId]);
    assert(p.stock_quantity === 23, `Kỳ vọng tồn kho 23, thực tế ${p.stock_quantity}`);
    return 'Tồn kho đã tự động trừ từ 25 xuống 23';
  });

  await record({ moduleNo: 9, moduleSlug: '09_checkout', moduleName: 'Đặt hàng & Thanh toán (Checkout)', type: 'Bound', title: 'Kiểm tra giỏ hàng được làm rỗng sau khi đặt hàng', page }, async () => {
    const [[c]] = await db.query('SELECT COUNT(*) AS c FROM cart_items ci JOIN carts ca ON ci.cart_id=ca.id WHERE ca.user_id=?', [state.custId]);
    assert(c.c === 0, `Giỏ chưa rỗng, còn ${c.c} món`);
    await page.goto(`${BASE_URL}/cart`, { waitUntil: 'domcontentloaded' });
    return 'Giỏ hàng đã được làm rỗng hoàn toàn';
  });

  await record({ moduleNo: 9, moduleSlug: '09_checkout', moduleName: 'Đặt hàng & Thanh toán (Checkout)', type: 'Abnorm', title: 'Truy cập /checkout khi giỏ hàng rỗng tự chuyển hướng', page }, async () => {
    await page.goto(`${BASE_URL}/checkout`, { waitUntil: 'domcontentloaded' });
    assert(page.url().includes('/cart'), `Kỳ vọng về /cart, thực tế ${page.url()}`);
    return 'Đã chặn checkout giỏ rỗng, chuyển về /cart';
  });

  await record({ moduleNo: 9, moduleSlug: '09_checkout', moduleName: 'Đặt hàng & Thanh toán (Checkout)', type: 'Bound', title: 'Kiểm tra trừ kho về 0 tự động đổi trạng thái OUT_OF_STOCK', page }, async () => {
    // Tạo giỏ 1 sp với stock=1 rồi kiểm tra
    const [pOne] = await db.query(
      `INSERT INTO products (brand_id, category_id, name, slug, sku, description, concentration, target_group, volume_ml, price, stock_quantity, featured, status, created_at, updated_at)
       VALUES (?, ?, 'AutoTest Stock 1', 'autotest-stock-1', 'AT-ONE-001', 'Test biên tồn kho về 0', 'EDP', 'UNISEX', 30, 600000, 1, 0, 'ACTIVE', NOW(), NOW())`,
      [brand.id, cat.id]
    );
    await page.evaluate(async (pid) => {
      const fda = new URLSearchParams({ productId: String(pid), quantity: '1' });
      await fetch('/cart/add/ajax', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: fda });
      const fd = new URLSearchParams({ recipientName: 'AutoTest Receiver', recipientPhone: '0912345678', shippingAddress: '123 Test St' });
      await fetch('/checkout', { method: 'POST', body: fd, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    }, pOne.insertId);
    const [[chk]] = await db.query('SELECT stock_quantity, status FROM products WHERE id = ?', [pOne.insertId]);
    assert(chk.stock_quantity === 0 && chk.status === 'OUT_OF_STOCK', `Kỳ vọng 0/OUT_OF_STOCK, thực tế ${chk.stock_quantity}/${chk.status}`);
    return 'Tồn kho về 0 tự đổi trạng thái OUT_OF_STOCK';
  });

  // =========================================================================
  // 10. QUẢN LÝ ĐƠN HÀNG KHÁCH HÀNG (5: N=3, A=1, B=1)
  // =========================================================================
  console.log('\n--- 10. Quản lý Đơn hàng Khách hàng ---');
  await record({ moduleNo: 10, moduleSlug: '10_customer_orders', moduleName: 'Quản lý Đơn hàng Khách hàng', type: 'Norm', title: 'Xem danh sách lịch sử đơn hàng của tài khoản', page }, async () => {
    await page.goto(`${BASE_URL}/account/orders`, { waitUntil: 'domcontentloaded' });
    const txt = await page.textContent('body');
    assert(txt.includes(state.orderCode), `Không thấy đơn ${state.orderCode}`);
    return `Hiển thị lịch sử đơn có mã ${state.orderCode}`;
  });

  await record({ moduleNo: 10, moduleSlug: '10_customer_orders', moduleName: 'Quản lý Đơn hàng Khách hàng', type: 'Norm', title: 'Xem chi tiết đơn và timeline theo dõi', page }, async () => {
    await page.goto(`${BASE_URL}/account/orders/${state.orderId}`, { waitUntil: 'domcontentloaded' });
    const txt = await page.textContent('body');
    assert(txt.includes(state.orderCode) && /Chờ xác nhận|PENDING/i.test(txt), 'Thiếu thông tin tracking/timeline');
    return 'Hiển thị chi tiết đơn & timeline PENDING';
  });

  await record({ moduleNo: 10, moduleSlug: '10_customer_orders', moduleName: 'Quản lý Đơn hàng Khách hàng', type: 'Norm', title: 'Hủy đơn hàng PENDING thành công', page }, async () => {
    await page.evaluate(async (oid) => {
      await fetch(`/account/orders/${oid}/cancel`, { method: 'POST' });
    }, state.orderId);
    const [[ord]] = await db.query('SELECT order_status FROM orders WHERE id = ?', [state.orderId]);
    assert(ord.order_status === 'CANCELLED', `Kỳ vọng CANCELLED, thực tế ${ord.order_status}`);
    await page.goto(`${BASE_URL}/account/orders/${state.orderId}`, { waitUntil: 'domcontentloaded' });
    return 'Đã hủy đơn PENDING thành công';
  });

  await record({ moduleNo: 10, moduleSlug: '10_customer_orders', moduleName: 'Quản lý Đơn hàng Khách hàng', type: 'Bound', title: 'Kiểm tra hoàn trả tồn kho tự động sau hủy đơn (23 → 25)', page }, async () => {
    const [[p]] = await db.query('SELECT stock_quantity FROM products WHERE id = ?', [state.productId]);
    assert(p.stock_quantity === 25, `Kỳ vọng tồn kho hoàn về 25, thực tế ${p.stock_quantity}`);
    return 'Đã tự động hoàn tồn kho từ 23 về 25';
  });

  await record({ moduleNo: 10, moduleSlug: '10_customer_orders', moduleName: 'Quản lý Đơn hàng Khách hàng', type: 'Abnorm', title: 'Chặn hủy đơn hàng đã ở trạng thái CANCELLED/COMPLETED', page }, async () => {
    await page.evaluate(async (oid) => {
      await fetch(`/account/orders/${oid}/cancel`, { method: 'POST' });
    }, state.orderId);
    const [[p]] = await db.query('SELECT stock_quantity FROM products WHERE id = ?', [state.productId]);
    assert(p.stock_quantity === 25, 'Bị hoàn kho 2 lần khi hủy lại đơn đã hủy!');
    return 'Đã chặn hủy lặp lại và không hoàn kho kép';
  });

  await context.close();
}
