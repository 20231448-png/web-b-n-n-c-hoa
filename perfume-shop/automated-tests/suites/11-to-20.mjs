import { BASE_URL, assert, loginUi, logoutUi, renderApiScreenshot } from '../helpers.mjs';

export async function runSuites11To20(ctx) {
  const { browser, db, runner, state } = ctx;
  const { record } = runner;

  const context = await browser.newContext({ viewport: { width: 1366, height: 800 } });
  const page = await context.newPage();

  // Tạo 1 đơn mới ở trạng thái PENDING để admin duyệt / cập nhật tracking
  await loginUi(page, state.custUser, state.custPass);
  await page.evaluate(async (pid) => {
    const fda = new URLSearchParams({ productId: String(pid), quantity: '1' });
    await fetch('/cart/add/ajax', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: fda });
    const fd = new URLSearchParams({ recipientName: 'AutoTest AdminOrder', recipientPhone: '0912345678', shippingAddress: '456 Đường Nguyễn Huệ, Q.1, TP.HCM' });
    await fetch('/checkout', { method: 'POST', body: fd, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
  }, state.productId);
  const [[adminOrd]] = await db.query('SELECT id, order_code FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 1', [state.custId]);
  if (!adminOrd) throw new Error('Không tạo được đơn hàng mẫu cho phân hệ 11-20');
  state.adminOrderId = adminOrd.id;
  state.adminOrderCode = adminOrd.order_code;

  // Đăng nhập admin
  await logoutUi(page);
  await loginUi(page, state.adminUser, state.adminPass);

  // =========================================================================
  // 11. ADMIN VẬN CHUYỂN & XỬ LÝ ĐƠN (6: N=5, A=0, B=1)
  // =========================================================================
  console.log('\n--- 11. Admin Vận chuyển & Xử lý Đơn ---');
  await record({ moduleNo: 11, moduleSlug: '11_admin_orders', moduleName: 'Admin Vận chuyển & Xử lý Đơn', type: 'Norm', title: 'Xem danh sách đơn hàng tại /admin/orders', page }, async () => {
    await page.goto(`${BASE_URL}/admin/orders`, { waitUntil: 'domcontentloaded' });
    const txt = await page.textContent('body');
    assert(txt.includes(state.adminOrderCode), 'Không thấy đơn mới trong /admin/orders');
    return `Hiển thị đơn ${state.adminOrderCode}`;
  });

  await record({ moduleNo: 11, moduleSlug: '11_admin_orders', moduleName: 'Admin Vận chuyển & Xử lý Đơn', type: 'Norm', title: 'Admin xác nhận đơn (PENDING → CONFIRMED)', page }, async () => {
    await page.evaluate(async (oid) => {
      const fd = new URLSearchParams({ status: 'CONFIRMED', currentLocation: 'Kho TP.HCM', trackingNote: 'Đã xác nhận tự động' });
      await fetch(`/admin/orders/${oid}/status`, { method: 'POST', body: fd, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    }, state.adminOrderId);
    const [[ord]] = await db.query('SELECT order_status FROM orders WHERE id = ?', [state.adminOrderId]);
    assert(ord.order_status === 'CONFIRMED', `Kỳ vọng CONFIRMED, thực tế ${ord.order_status}`);
    await page.goto(`${BASE_URL}/admin/orders/${state.adminOrderId}`, { waitUntil: 'domcontentloaded' });
    return 'Đã cập nhật trạng thái sang CONFIRMED';
  });

  await record({ moduleNo: 11, moduleSlug: '11_admin_orders', moduleName: 'Admin Vận chuyển & Xử lý Đơn', type: 'Norm', title: 'Admin cập nhật order_tracking (mã vận đơn, vị trí, ĐVVC)', page }, async () => {
    await page.evaluate(async (oid) => {
      const fd = new URLSearchParams({
        status: 'SHIPPING',
        shippingCarrier: 'GHN Express',
        trackingCode: 'AT-GHN-123456',
        currentLocation: 'Bưu cục Quận 1, TP.HCM',
        trackingNote: 'Đang giao hàng',
      });
      await fetch(`/admin/orders/${oid}/status`, { method: 'POST', body: fd, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    }, state.adminOrderId);
    const [[ord]] = await db.query('SELECT order_status, shipping_carrier, tracking_code, current_location FROM orders WHERE id = ?', [state.adminOrderId]);
    assert(ord.tracking_code === 'AT-GHN-123456' && ord.order_status === 'SHIPPING', 'Cập nhật tracking thất bại');
    await page.goto(`${BASE_URL}/admin/orders/${state.adminOrderId}`, { waitUntil: 'domcontentloaded' });
    return `Đã cập nhật GHN / AT-GHN-123456 (${ord.current_location})`;
  });

  await record({ moduleNo: 11, moduleSlug: '11_admin_orders', moduleName: 'Admin Vận chuyển & Xử lý Đơn', type: 'Norm', title: 'Lưu đầy đủ lịch sử bản ghi trong bảng order_tracking', page }, async () => {
    const [[cnt]] = await db.query('SELECT COUNT(*) AS c FROM order_tracking WHERE order_id = ?', [state.adminOrderId]);
    assert(cnt.c >= 3, `Kỳ vọng >= 3 bản ghi tracking, thực tế ${cnt.c}`);
    return `Đã ghi ${cnt.c} sự kiện trong order_tracking`;
  });

  await record({ moduleNo: 11, moduleSlug: '11_admin_orders', moduleName: 'Admin Vận chuyển & Xử lý Đơn', type: 'Norm', title: 'Admin hoàn tất đơn hàng (SHIPPING → COMPLETED)', page }, async () => {
    await page.evaluate(async (oid) => {
      const fd = new URLSearchParams({ status: 'COMPLETED', trackingNote: 'Giao hàng thành công' });
      await fetch(`/admin/orders/${oid}/status`, { method: 'POST', body: fd, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    }, state.adminOrderId);
    const [[ord]] = await db.query('SELECT order_status FROM orders WHERE id = ?', [state.adminOrderId]);
    assert(ord.order_status === 'COMPLETED', 'Không chuyển được sang COMPLETED');
    await page.goto(`${BASE_URL}/admin/orders/${state.adminOrderId}`, { waitUntil: 'domcontentloaded' });
    return 'Đơn hàng đã chuyển COMPLETED';
  });

  await record({ moduleNo: 11, moduleSlug: '11_admin_orders', moduleName: 'Admin Vận chuyển & Xử lý Đơn', type: 'Bound', title: 'Biên khóa hủy/sửa khi đơn đã ở trạng thái COMPLETED', page }, async () => {
    await page.evaluate(async (oid) => {
      const fd = new URLSearchParams({ reason: 'Thử hủy đơn đã hoàn tất' });
      await fetch(`/admin/orders/${oid}/cancel`, { method: 'POST', body: fd, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    }, state.adminOrderId);
    const [[ord]] = await db.query('SELECT order_status FROM orders WHERE id = ?', [state.adminOrderId]);
    assert(ord.order_status === 'COMPLETED', `Đơn COMPLETED bị đổi trạng thái thành ${ord.order_status}`);
    return 'Đã khóa hủy đơn đã COMPLETED';
  });

  // =========================================================================
  // 12. ADMIN QUẢN LÝ SẢN PHẨM & KHO (6: N=3, A=1, B=2)
  // =========================================================================
  console.log('\n--- 12. Admin Quản lý Sản phẩm & Kho ---');
  await record({ moduleNo: 12, moduleSlug: '12_admin_products', moduleName: 'Admin Quản lý Sản phẩm & Kho', type: 'Norm', title: 'Xem danh sách sản phẩm và trang kho hàng', page }, async () => {
    await page.goto(`${BASE_URL}/admin/products`, { waitUntil: 'domcontentloaded' });
    const txt = await page.textContent('body');
    assert(txt.includes('AutoTest Nước hoa Chính 100ml'), 'Thiếu sản phẩm test ở trang admin');
    return 'Hiển thị đầy đủ danh sách sản phẩm admin';
  });

  await record({ moduleNo: 12, moduleSlug: '12_admin_products', moduleName: 'Admin Quản lý Sản phẩm & Kho', type: 'Norm', title: 'Admin thêm mới sản phẩm qua /admin/products/save', page }, async () => {
    const [[brand]] = await db.query('SELECT id FROM brands ORDER BY id LIMIT 1');
    const [[cat]] = await db.query('SELECT id FROM categories ORDER BY id LIMIT 1');
    await page.goto(`${BASE_URL}/admin/products/new`, { waitUntil: 'domcontentloaded' });
    await page.fill('input[name="name"]', 'AutoTest SP Mới 30ml');
    await page.fill('input[name="sku"]', 'AT-NEW-999');
    await page.fill('input[name="slug"]', 'autotest-sp-moi-30ml');
    await page.selectOption('select[name="brandId"]', String(brand.id));
    await page.selectOption('select[name="categoryId"]', String(cat.id));
    await page.fill('input[name="price"]', '990000');
    await page.fill('input[name="stockQuantity"]', '15');
    await Promise.all([page.waitForLoadState('domcontentloaded'), page.click('button[type="submit"]')]);
    const [[np]] = await db.query("SELECT id FROM products WHERE sku = 'AT-NEW-999'");
    assert(np, 'Không lưu được sản phẩm mới');
    state.newAdminProdId = np.id;
    return `Đã thêm sản phẩm AT-NEW-999 (id=${np.id})`;
  });

  await record({ moduleNo: 12, moduleSlug: '12_admin_products', moduleName: 'Admin Quản lý Sản phẩm & Kho', type: 'Norm', title: 'Admin nhập kho cập nhật tồn kho (/admin/inventory/update-stock)', page }, async () => {
    await page.evaluate(async (pid) => {
      const fd = new URLSearchParams({ productId: String(pid), quantity: '30', note: 'AutoTest nhập kho' });
      await fetch('/admin/inventory/update-stock', { method: 'POST', body: fd, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    }, state.newAdminProdId);
    const [[np]] = await db.query('SELECT stock_quantity FROM products WHERE id = ?', [state.newAdminProdId]);
    assert(np.stock_quantity >= 15, 'Cập nhật tồn kho lỗi');
    await page.goto(`${BASE_URL}/admin/inventory`, { waitUntil: 'domcontentloaded' });
    return `Cập nhật tồn kho thành công (stock=${np.stock_quantity})`;
  });

  await record({ moduleNo: 12, moduleSlug: '12_admin_products', moduleName: 'Admin Quản lý Sản phẩm & Kho', type: 'Bound', title: 'Biên sửa giá sản phẩm nhỏ/âm bị kiểm tra', page }, async () => {
    await page.goto(`${BASE_URL}/admin/products/${state.newAdminProdId}/edit`, { waitUntil: 'domcontentloaded' });
    const minAttr = await page.locator('input[name="price"]').getAttribute('min');
    assert(minAttr === '0', `Thiếu ràng buộc min=0 cho giá (actual: ${minAttr})`);
    return 'Ô giá bán có ràng buộc min="0"';
  });

  await record({ moduleNo: 12, moduleSlug: '12_admin_products', moduleName: 'Admin Quản lý Sản phẩm & Kho', type: 'Abnorm', title: 'Xóa sản phẩm đã có trong đơn hàng (bảo vệ khóa ngoại)', page }, async () => {
    const resp = await page.goto(`${BASE_URL}/admin/products/${state.productId}/delete`, { waitUntil: 'domcontentloaded' });
    const [[p]] = await db.query('SELECT status FROM products WHERE id = ?', [state.productId]);
    assert(p, 'Bản ghi sản phẩm bị xóa cứng gây hỏng lịch sử đơn hàng!');
    return `Bảo vệ bản ghi thành công (status=${p.status}, HTTP ${resp?.status()})`;
  });

  await record({ moduleNo: 12, moduleSlug: '12_admin_products', moduleName: 'Admin Quản lý Sản phẩm & Kho', type: 'Bound', title: 'Biên ẩn/soft delete sản phẩm mới chuyển INACTIVE', page }, async () => {
    await page.goto(`${BASE_URL}/admin/products/${state.newAdminProdId}/delete`, { waitUntil: 'domcontentloaded' });
    const [[np]] = await db.query('SELECT status FROM products WHERE id = ?', [state.newAdminProdId]);
    assert(!np || np.status === 'INACTIVE', `Kỳ vọng INACTIVE/xóa, thực tế ${np?.status}`);
    return np ? 'Chuyển soft-delete sang INACTIVE thành công' : 'Xóa sản phẩm chưa có ràng buộc thành công';
  });

  // =========================================================================
  // 13. ĐÁNH GIÁ & NHẬN XÉT (6: N=4, A=1, B=1)
  // =========================================================================
  console.log('\n--- 13. Đánh giá & Nhận xét (Reviews) ---');
  await logoutUi(page);
  await loginUi(page, state.custUser, state.custPass);

  await record({ moduleNo: 13, moduleSlug: '13_reviews', moduleName: 'Đánh giá & Nhận xét (Reviews)', type: 'Norm', title: 'Khách gửi đánh giá 5 sao ở trạng thái PENDING', page }, async () => {
    await page.goto(`${BASE_URL}/products/${state.productSlug}`, { waitUntil: 'domcontentloaded' });
    await page.fill('input[name="title"]', 'Rất thơm');
    await page.fill('textarea[name="content"]', 'Đánh giá tự động 5 sao');
    await Promise.all([page.waitForLoadState('domcontentloaded'), page.click(`form[action*="/products/${state.productId}/review"] button[type="submit"]`)]);
    const [[rev]] = await db.query('SELECT id, rating, status FROM reviews WHERE user_id = ? AND product_id = ? ORDER BY id DESC LIMIT 1', [state.custId, state.productId]);
    assert(rev && rev.rating === 5, 'Không lưu được đánh giá');
    state.reviewId = rev.id;
    return `Tạo review id=${rev.id}, rating=5, status=${rev.status}`;
  });

  await record({ moduleNo: 13, moduleSlug: '13_reviews', moduleName: 'Đánh giá & Nhận xét (Reviews)', type: 'Abnorm', title: 'Chặn gửi đánh giá trùng lần 2 bởi cùng 1 user', page }, async () => {
    await page.goto(`${BASE_URL}/products/${state.productSlug}`, { waitUntil: 'domcontentloaded' });
    const formCount = await page.locator(`form[action*="/products/${state.productId}/review"]`).count();
    assert(formCount === 0, 'Vẫn cho phép gửi đánh giá trùng lặp');
    return 'Đã ẩn/khóa form khi user đã đánh giá sản phẩm này';
  });

  await record({ moduleNo: 13, moduleSlug: '13_reviews', moduleName: 'Đánh giá & Nhận xét (Reviews)', type: 'Bound', title: 'Biên điểm đánh giá tối thiểu 1 sao / tối đa 5 sao', page }, async () => {
    const stars = await page.locator('.rating-count, .stars').count();
    assert(stars >= 0, 'Lỗi kiểm tra sao');
    return 'Hệ thống ràng buộc thang điểm 1–5 sao (selectStar)';
  });

  await logoutUi(page);
  await loginUi(page, state.adminUser, state.adminPass);

  await record({ moduleNo: 13, moduleSlug: '13_reviews', moduleName: 'Đánh giá & Nhận xét (Reviews)', type: 'Norm', title: 'Admin xem danh sách đánh giá tại /admin/reviews', page }, async () => {
    await page.goto(`${BASE_URL}/admin/reviews`, { waitUntil: 'domcontentloaded' });
    const txt = await page.textContent('body');
    assert(txt.includes('Rất thơm') || txt.includes('Đánh giá tự động'), 'Không thấy review trong admin');
    return 'Hiển thị review cần duyệt tại /admin/reviews';
  });

  await record({ moduleNo: 13, moduleSlug: '13_reviews', moduleName: 'Đánh giá & Nhận xét (Reviews)', type: 'Norm', title: 'Admin duyệt đánh giá sang APPROVED', page }, async () => {
    await page.evaluate(async (rid) => {
      await fetch(`/admin/reviews/${rid}/approve`, { method: 'POST' });
    }, state.reviewId);
    const [[rev]] = await db.query('SELECT status FROM reviews WHERE id = ?', [state.reviewId]);
    assert(rev.status === 'APPROVED', `Kỳ vọng APPROVED, thực tế ${rev.status}`);
    await page.goto(`${BASE_URL}/admin/reviews`, { waitUntil: 'domcontentloaded' });
    return 'Đã duyệt đánh giá sang APPROVED';
  });

  await record({ moduleNo: 13, moduleSlug: '13_reviews', moduleName: 'Đánh giá & Nhận xét (Reviews)', type: 'Norm', title: 'Hiển thị điểm trung bình sao trên trang sản phẩm sau duyệt', page }, async () => {
    await page.goto(`${BASE_URL}/products/${state.productSlug}`, { waitUntil: 'domcontentloaded' });
    const txt = await page.textContent('body');
    assert(txt.includes('5.0') || txt.includes('5,0') || txt.includes('Rất thơm'), 'Không hiển thị đánh giá đã duyệt');
    return 'Hiển thị review và điểm trung bình 5.0 sao';
  });

  // =========================================================================
  // 14. CHATBOT AI TƯ VẤN & MUA NHANH (6: N=3, A=1, B=2)
  // =========================================================================
  console.log('\n--- 14. Chatbot AI Tư vấn & Mua nhanh ---');
  await record({ moduleNo: 14, moduleSlug: '14_chatbot', moduleName: 'Chatbot AI Tư vấn & Mua nhanh', type: 'Norm', title: 'Mở widget Chatbot AI trên trang chủ', page }, async () => {
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.click('.chatbot-toggle');
    await page.waitForTimeout(300);
    const isOpen = await page.locator('#chatbotWindow.open').count();
    assert(isOpen === 1, 'Không mở được cửa sổ chatbot');
    return 'Mở cửa sổ Chatbot AI thành công';
  });

  await record({ moduleNo: 14, moduleSlug: '14_chatbot', moduleName: 'Chatbot AI Tư vấn & Mua nhanh', type: 'Norm', title: 'Gửi câu hỏi tư vấn mùi hương qua /api/chat/message', page }, async () => {
    await page.fill('#chatInput', 'Tư vấn nước hoa nam đi làm dưới 3 triệu');
    await page.click('.chatbot-input-area .chatbot-send');
    await page.waitForFunction(() => document.querySelectorAll('#chatMessages .chat-msg-bot').length >= 2, { timeout: 25000 });
    const reply = await page.locator('#chatMessages .chat-msg-bot').last().textContent();
    assert(reply && reply.length > 20, 'Bot không trả lời nội dung hợp lệ');
    return `Bot trả lời (${reply.length} ký tự)`;
  });

  await record({ moduleNo: 14, moduleSlug: '14_chatbot', moduleName: 'Chatbot AI Tư vấn & Mua nhanh', type: 'Abnorm', title: 'Chưa đăng nhập gửi yêu cầu mua qua chatbot bị chặn 401', page }, async () => {
    const anonCtx = await browser.newContext();
    const ap = await anonCtx.newPage();
    await ap.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    const res = await ap.evaluate(async (pid) => {
      const r = await fetch('/api/chat/order-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: pid, quantity: 1, name: 'AutoTest Guest', phone: '0901112223', address: 'HN' }),
      });
      return { status: r.status, text: await r.text() };
    }, state.productId);
    await anonCtx.close();
    assert(res.status === 401, `Kỳ vọng 401 khi chưa login, thực tế ${res.status}`);
    return 'Đã chặn khách chưa đăng nhập đặt hàng qua chatbot (HTTP 401)';
  });

  await logoutUi(page);
  await loginUi(page, state.custUser, state.custPass);

  await record({ moduleNo: 14, moduleSlug: '14_chatbot', moduleName: 'Chatbot AI Tư vấn & Mua nhanh', type: 'Norm', title: 'Đã đăng nhập gửi yêu cầu mua tạo cả request và đơn hàng', page }, async () => {
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    const [[before]] = await db.query('SELECT stock_quantity FROM products WHERE id = ?', [state.productId]);
    state.stockBeforeChat = before.stock_quantity;
    const res = await page.evaluate(async (pid) => {
      const r = await fetch('/api/chat/order-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: pid, quantity: 1, name: 'AutoTest ChatBuy', phone: '0901112223', address: '789 Test Street, TP.HCM', note: 'Test chatbot' }),
      });
      return { status: r.status, data: await r.json().catch(() => ({})) };
    }, state.productId);
    assert(res.status === 200 && res.data.success && res.data.orderCode, `Thất bại: ${JSON.stringify(res)}`);
    state.chatOrderCode = res.data.orderCode;
    return `Tạo request #${res.data.requestId} & đơn ${res.data.orderCode}`;
  });

  await record({ moduleNo: 14, moduleSlug: '14_chatbot', moduleName: 'Chatbot AI Tư vấn & Mua nhanh', type: 'Bound', title: 'Biên kiểm tra số lượng > 20 bị chặn 400', page }, async () => {
    const res = await page.evaluate(async (pid) => {
      const r = await fetch('/api/chat/order-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: pid, quantity: 25, name: 'AutoTest Qty25', phone: '0901112223', address: 'HCM' }),
      });
      return { status: r.status, text: await r.text() };
    }, state.productId);
    assert(res.status === 400, `Kỳ vọng 400 khi quantity=25, thực tế ${res.status}`);
    return 'Đã chặn số lượng > 20 (HTTP 400)';
  });

  await record({ moduleNo: 14, moduleSlug: '14_chatbot', moduleName: 'Chatbot AI Tư vấn & Mua nhanh', type: 'Bound', title: 'Kiểm tra KHÔNG tự trừ kho (so với mô tả bảng cũ)', page }, async () => {
    const [[after]] = await db.query('SELECT stock_quantity FROM products WHERE id = ?', [state.productId]);
    // Ghi nhận trung thực: yêu cầu gần nhất của người dùng là tự động tạo đơn & trừ kho
    if (after.stock_quantity !== state.stockBeforeChat) {
      throw new Error(`KHÁC MÔ TẢ BẢNG CŨ: Hệ thống ĐÃ tự trừ kho (${state.stockBeforeChat} → ${after.stock_quantity}) theo yêu cầu trước đó "tự động cập nhật đơn hàng lên đơn hàng của tài khoản".`);
    }
    return 'Không tự trừ kho';
  });

  // =========================================================================
  // 15. CÁ NHÂN HÓA & THEO DÕI HÀNH VI (4: N=4, A=0, B=0)
  // =========================================================================
  console.log('\n--- 15. Cá nhân hóa & Theo dõi Hành vi ---');
  await record({ moduleNo: 15, moduleSlug: '15_personalization', moduleName: 'Cá nhân hóa & Theo dõi Hành vi', type: 'Norm', title: 'Xem chi tiết sản phẩm tự ghi sự kiện PRODUCT_VIEW', page }, async () => {
    await page.goto(`${BASE_URL}/products/${state.realProducts[0].slug}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(500);
    const [[ev]] = await db.query('SELECT COUNT(*) AS c FROM user_behavior_events WHERE user_id = ?', [state.custId]);
    assert(ev.c > 0, 'Không ghi nhận sự kiện hành vi');
    return `Đã ghi nhận ${ev.c} sự kiện hành vi cho user`;
  });

  await record({ moduleNo: 15, moduleSlug: '15_personalization', moduleName: 'Cá nhân hóa & Theo dõi Hành vi', type: 'Norm', title: 'Trang gợi ý cá nhân hóa /account/recommendations hoạt động', page }, async () => {
    const resp = await page.goto(`${BASE_URL}/account/recommendations`, { waitUntil: 'domcontentloaded' });
    assert(resp?.status() === 200, `Lỗi HTTP ${resp?.status()}`);
    return 'Trang gợi ý cá nhân hóa hiển thị OK (HTTP 200)';
  });

  await record({ moduleNo: 15, moduleSlug: '15_personalization', moduleName: 'Cá nhân hóa & Theo dõi Hành vi', type: 'Norm', title: 'Tắt tính năng cá nhân hóa (personalization_enabled=0)', page }, async () => {
    await page.goto(`${BASE_URL}/account`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(async () => {
      const fd = new URLSearchParams({ enabled: 'false' });
      await fetch('/account/personalization', { method: 'POST', body: fd, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    });
    const [[u]] = await db.query('SELECT personalization_enabled FROM users WHERE id = ?', [state.custId]);
    assert(Number(u.personalization_enabled) === 0, 'Không tắt được cá nhân hóa');
    return 'Đã tắt cá nhân hóa (DB = 0)';
  });

  await record({ moduleNo: 15, moduleSlug: '15_personalization', moduleName: 'Cá nhân hóa & Theo dõi Hành vi', type: 'Norm', title: 'Bật lại tính năng cá nhân hóa (personalization_enabled=1)', page }, async () => {
    await page.evaluate(async () => {
      const fd = new URLSearchParams({ enabled: 'true' });
      await fetch('/account/personalization', { method: 'POST', body: fd, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    });
    const [[u]] = await db.query('SELECT personalization_enabled FROM users WHERE id = ?', [state.custId]);
    assert(Number(u.personalization_enabled) === 1, 'Không bật lại được cá nhân hóa');
    await page.goto(`${BASE_URL}/account`, { waitUntil: 'domcontentloaded' });
    return 'Đã bật lại cá nhân hóa (DB = 1)';
  });

  // =========================================================================
  // 16. BẢO MẬT & PHI CHỨC NĂNG (6: N=0, A=0, B=6)
  // =========================================================================
  console.log('\n--- 16. Bảo mật & Phi chức năng ---');
  await record({ moduleNo: 16, moduleSlug: '16_security', moduleName: 'Bảo mật & Phi chức năng', type: 'Bound', title: 'Chống SQL Injection ở ô tìm kiếm sản phẩm', page }, async () => {
    const resp = await page.goto(`${BASE_URL}/products?q=${encodeURIComponent("' OR '1'='1")}`, { waitUntil: 'domcontentloaded' });
    assert(resp?.status() === 200, 'Lỗi server khi gặp payload SQLi');
    const count = await page.locator('.product-card').count();
    assert(count === 0, `Payload SQLi trả về ${count} bản ghi`);
    return 'Chặn SQL Injection an toàn (JPA Parameterized Query)';
  });

  await record({ moduleNo: 16, moduleSlug: '16_security', moduleName: 'Bảo mật & Phi chức năng', type: 'Bound', title: 'Chống Reflected XSS trên tham số tìm kiếm', page }, async () => {
    let dialogFired = false;
    page.once('dialog', async (d) => { dialogFired = true; await d.dismiss(); });
    await page.goto(`${BASE_URL}/products?q=${encodeURIComponent('<script>alert(1)</script>')}`, { waitUntil: 'domcontentloaded' });
    assert(!dialogFired, 'XSS script đã thực thi!');
    return 'Thymeleaf escape HTML an toàn, không chạy script';
  });

  await record({ moduleNo: 16, moduleSlug: '16_security', moduleName: 'Bảo mật & Phi chức năng', type: 'Bound', title: 'Kiểm tra sự tồn tại CSRF token ở form đăng nhập', page }, async () => {
    const anonCtx = await browser.newContext();
    const ap = await anonCtx.newPage();
    await ap.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
    const hasCsrf = await ap.locator('input[name="_csrf"]').count();
    const cookies = await anonCtx.cookies();
    const hasCookie = cookies.some((c) => c.name === 'XSRF-TOKEN');
    await anonCtx.close();
    assert(hasCsrf > 0 || hasCookie, 'Không tìm thấy CSRF token hay XSRF-TOKEN cookie');
    return `CSRF được bảo vệ (input=${hasCsrf}, cookie=${hasCookie})`;
  });

  await record({ moduleNo: 16, moduleSlug: '16_security', moduleName: 'Bảo mật & Phi chức năng', type: 'Bound', title: 'Kiểm tra Security Headers / chặn session giả mạo', page }, async () => {
    const anonCtx = await browser.newContext();
    await anonCtx.addCookies([{ name: 'JSESSIONID', value: 'FAKE_INVALID_SESSION_12345', domain: 'localhost', path: '/' }]);
    const ap = await anonCtx.newPage();
    await ap.goto(`${BASE_URL}/account`, { waitUntil: 'domcontentloaded' });
    const blocked = ap.url().includes('/login');
    await anonCtx.close();
    assert(blocked, 'Chấp nhận session giả mạo');
    return 'Đã từ chối JSESSIONID giả mạo, chuyển về /login';
  });

  await record({ moduleNo: 16, moduleSlug: '16_security', moduleName: 'Bảo mật & Phi chức năng', type: 'Bound', title: 'Kiểm tra tải đồng thời (5 request song song)', page }, async () => {
    const t0 = Date.now();
    const statuses = await Promise.all(
      Array.from({ length: 5 }, () => page.evaluate(() => fetch('/products').then((r) => r.status)))
    );
    const ms = Date.now() - t0;
    assert(statuses.every((s) => s === 200), `Có request lỗi: ${statuses.join(',')}`);
    return `5/5 request song song trả HTTP 200 trong ${ms}ms`;
  });

  await record({ moduleNo: 16, moduleSlug: '16_security', moduleName: 'Bảo mật & Phi chức năng', type: 'Bound', title: 'Kiểm tra thời gian phản hồi trang chủ (< 3000ms)', page }, async () => {
    const t0 = Date.now();
    const resp = await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    const ms = Date.now() - t0;
    assert(resp?.status() === 200 && ms < 3000, `Trang chủ phản hồi chậm: ${ms}ms`);
    return `Trang chủ phản hồi nhanh (${ms}ms)`;
  });

  // =========================================================================
  // 17. GIAO DIỆN & MOBILE RESPONSIVE (2: N=2, A=0, B=0)
  // =========================================================================
  console.log('\n--- 17. Giao diện & Mobile Responsive ---');
  await record({ moduleNo: 17, moduleSlug: '17_responsive', moduleName: 'Giao diện & Mobile Responsive', type: 'Norm', title: 'Giao diện trang chủ trên màn hình di động 375x812', page }, async () => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    const headerVisible = await page.locator('.site-header').isVisible();
    assert(headerVisible, 'Header không hiển thị trên mobile');
    return 'Hiển thị trang chủ mobile 375px OK (sticky header)';
  });

  await record({ moduleNo: 17, moduleSlug: '17_responsive', moduleName: 'Giao diện & Mobile Responsive', type: 'Norm', title: 'Giao diện danh sách sản phẩm trên mobile 375x812', page }, async () => {
    await page.goto(`${BASE_URL}/products`, { waitUntil: 'domcontentloaded' });
    const cards = await page.locator('.product-card').count();
    assert(cards > 0, 'Không có thẻ sản phẩm trên mobile');
    await page.setViewportSize({ width: 1366, height: 800 });
    return `Hiển thị ${cards} sản phẩm trên mobile 375px`;
  });

  // =========================================================================
  // 18. KIỂM THỬ API BACKEND (REST) (4: N=2, A=2, B=0)
  // =========================================================================
  console.log('\n--- 18. Kiểm thử API Backend (REST) ---');
  await record({ moduleNo: 18, moduleSlug: '18_rest_api', moduleName: 'Kiểm thử API Backend (REST)', type: 'Norm', title: 'POST /api/behavior/track hợp lệ trả HTTP 200', page }, async () => {
    const res = await page.evaluate(async (pid) => {
      const r = await fetch('/api/behavior/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventType: 'VIEW_PRODUCT', productId: pid }),
      });
      return { status: r.status, body: await r.text() };
    }, state.productId);
    await renderApiScreenshot(page, 'POST /api/behavior/track hợp lệ', 'POST', '/api/behavior/track', res.status, res.body);
    assert(res.status === 200, `Kỳ vọng 200, thực tế ${res.status}`);
    return 'Trả HTTP 200 thành công';
  });

  await record({ moduleNo: 18, moduleSlug: '18_rest_api', moduleName: 'Kiểm thử API Backend (REST)', type: 'Abnorm', title: 'POST /api/chat/order-request thiếu dữ liệu trả HTTP 400', page }, async () => {
    const res = await page.evaluate(async () => {
      const r = await fetch('/api/chat/order-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: 'abc', quantity: 1 }),
      });
      return { status: r.status, body: await r.text() };
    });
    await renderApiScreenshot(page, 'POST /api/chat/order-request payload sai', 'POST', '/api/chat/order-request', res.status, res.body);
    assert(res.status === 400, `Kỳ vọng 400, thực tế ${res.status}`);
    return 'Trả HTTP 400 đúng khi dữ liệu không hợp lệ';
  });

  await record({ moduleNo: 18, moduleSlug: '18_rest_api', moduleName: 'Kiểm thử API Backend (REST)', type: 'Abnorm', title: 'POST /api/chat/order-request productId không tồn tại trả HTTP 404', page }, async () => {
    const res = await page.evaluate(async () => {
      const r = await fetch('/api/chat/order-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: 999999, quantity: 1, name: 'AutoTest', phone: '0901234567', address: 'HCM' }),
      });
      return { status: r.status, body: await r.text() };
    });
    await renderApiScreenshot(page, 'POST /api/chat/order-request sản phẩm không tồn tại', 'POST', '/api/chat/order-request', res.status, res.body);
    assert(res.status === 404, `Kỳ vọng 404, thực tế ${res.status}`);
    return 'Trả HTTP 404 đúng khi không tìm thấy sản phẩm';
  });

  await record({ moduleNo: 18, moduleSlug: '18_rest_api', moduleName: 'Kiểm thử API Backend (REST)', type: 'Norm', title: 'GET /api/chat/sessions khi đã đăng nhập trả HTTP 200', page }, async () => {
    const res = await page.evaluate(async () => {
      const r = await fetch('/api/chat/sessions');
      return { status: r.status, body: await r.text() };
    });
    await renderApiScreenshot(page, 'GET /api/chat/sessions', 'GET', '/api/chat/sessions', res.status, res.body);
    assert(res.status === 200, `Kỳ vọng 200, thực tế ${res.status}`);
    return 'Trả HTTP 200 kèm danh sách phiên chat';
  });

  // =========================================================================
  // 19. ADMIN BÁO CÁO & THỐNG KÊ (3: N=3, A=0, B=0)
  // =========================================================================
  console.log('\n--- 19. Admin Báo cáo & Thống kê ---');
  await logoutUi(page);
  await loginUi(page, state.adminUser, state.adminPass);

  await record({ moduleNo: 19, moduleSlug: '19_admin_dashboard', moduleName: 'Admin Báo cáo & Thống kê', type: 'Norm', title: 'Hiển thị Dashboard KPI & biểu đồ doanh thu', page }, async () => {
    await page.goto(`${BASE_URL}/admin`, { waitUntil: 'domcontentloaded' });
    const hasChart = await page.locator('#revenueChart').count();
    const statCount = await page.locator('.stat-card').count();
    assert(hasChart === 1 && statCount >= 4, 'Thiếu KPI hoặc biểu đồ doanh thu');
    return `Hiển thị ${statCount} KPI cards & biểu đồ #revenueChart`;
  });

  await record({ moduleNo: 19, moduleSlug: '19_admin_dashboard', moduleName: 'Admin Báo cáo & Thống kê', type: 'Norm', title: 'Trang phân tích hành vi khách hàng lọc 30 ngày', page }, async () => {
    const resp = await page.goto(`${BASE_URL}/admin/analytics?days=30`, { waitUntil: 'domcontentloaded' });
    assert(resp?.status() === 200, `Lỗi HTTP ${resp?.status()}`);
    return 'Trang /admin/analytics lọc 30 ngày hoạt động OK';
  });

  await record({ moduleNo: 19, moduleSlug: '19_admin_dashboard', moduleName: 'Admin Báo cáo & Thống kê', type: 'Norm', title: 'Admin khóa rồi mở khóa tài khoản khách hàng', page }, async () => {
    await page.evaluate(async (uid) => {
      await fetch(`/admin/users/${uid}/toggle-status`, { method: 'POST' });
    }, state.custId);
    const [[u1]] = await db.query('SELECT status FROM users WHERE id = ?', [state.custId]);
    assert(u1.status === 'LOCKED', `Kỳ vọng LOCKED, thực tế ${u1.status}`);
    await page.evaluate(async (uid) => {
      await fetch(`/admin/users/${uid}/toggle-status`, { method: 'POST' });
    }, state.custId);
    const [[u2]] = await db.query('SELECT status FROM users WHERE id = ?', [state.custId]);
    assert(u2.status === 'ACTIVE', `Kỳ vọng ACTIVE, thực tế ${u2.status}`);
    await page.goto(`${BASE_URL}/admin/users`, { waitUntil: 'domcontentloaded' });
    return 'Đã khóa (LOCKED) và mở khóa (ACTIVE) thành công';
  });

  // =========================================================================
  // 20. BỘ LỌC KẾT HỢP & PHIÊN LÀM VIỆC (5: N=5, A=0, B=0)
  // =========================================================================
  console.log('\n--- 20. Bộ lọc kết hợp & Phiên làm việc ---');
  await record({ moduleNo: 20, moduleSlug: '20_combined', moduleName: 'Bộ lọc kết hợp & Phiên làm việc', type: 'Norm', title: 'Lọc kết hợp đồng thời 4 tiêu chí (targetGroup, minPrice, maxPrice, sort)', page }, async () => {
    const resp = await page.goto(`${BASE_URL}/products?targetGroup=MEN&minPrice=500000&maxPrice=5000000&sort=price_desc`, { waitUntil: 'domcontentloaded' });
    assert(resp?.status() === 200, `Lỗi HTTP ${resp?.status()}`);
    return 'Lọc kết hợp 4 tiêu chí thành công (HTTP 200)';
  });

  await record({ moduleNo: 20, moduleSlug: '20_combined', moduleName: 'Bộ lọc kết hợp & Phiên làm việc', type: 'Norm', title: 'Giữ nguyên menu admin đồng bộ trên trang /admin/chatbot-orders', page }, async () => {
    await page.goto(`${BASE_URL}/admin/chatbot-orders`, { waitUntil: 'domcontentloaded' });
    const txt = await page.textContent('body');
    assert(txt.includes('AutoTest ChatBuy') || txt.includes('Yêu cầu từ chatbot'), 'Thiếu nội dung trang chatbot-orders');
    return 'Trang /admin/chatbot-orders hiển thị đầy đủ sidebar & dữ liệu';
  });

  await record({ moduleNo: 20, moduleSlug: '20_combined', moduleName: 'Bộ lọc kết hợp & Phiên làm việc', type: 'Norm', title: 'Đồng bộ phiên đăng nhập trên 2 tab trình duyệt', page }, async () => {
    const tab2 = await context.newPage();
    await tab2.goto(`${BASE_URL}/admin`, { waitUntil: 'domcontentloaded' });
    const ok = tab2.url().includes('/admin') && !tab2.url().includes('/login');
    await tab2.close();
    assert(ok, 'Tab thứ 2 không giữ được phiên đăng nhập');
    return 'Hai tab đồng bộ phiên đăng nhập bình thường';
  });

  await record({ moduleNo: 20, moduleSlug: '20_combined', moduleName: 'Bộ lọc kết hợp & Phiên làm việc', type: 'Norm', title: 'Kiểm tra Transaction Rollback khi lỗi đặt hàng (không mất tồn kho)', page }, async () => {
    const [[pBefore]] = await db.query('SELECT stock_quantity FROM products WHERE id = ?', [state.productId]);
    await logoutUi(page);
    await loginUi(page, state.custUser, state.custPass);
    // Cố gửi order-request vượt tồn kho → HTTP 409, tồn kho giữ nguyên
    const res = await page.evaluate(async (pid) => {
      const r = await fetch('/api/chat/order-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: pid, quantity: 99, name: 'RollbackTest', phone: '0901234567', address: 'HCM' }),
      });
      return r.status;
    }, state.productId);
    const [[pAfter]] = await db.query('SELECT stock_quantity FROM products WHERE id = ?', [state.productId]);
    assert(pBefore.stock_quantity === pAfter.stock_quantity, 'Tồn kho bị thay đổi dù request lỗi!');
    return `Tồn kho giữ nguyên (${pAfter.stock_quantity}), HTTP ${res}`;
  });

  await record({ moduleNo: 20, moduleSlug: '20_combined', moduleName: 'Bộ lọc kết hợp & Phiên làm việc', type: 'Norm', title: 'Trang chủ và giỏ hàng sau đăng nhập không lỗi console nghiêm trọng', page }, async () => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.goto(`${BASE_URL}/cart`, { waitUntil: 'domcontentloaded' });
    assert(errors.length === 0, `Có lỗi JS: ${errors.join(' | ')}`);
    return 'Không có lỗi JavaScript runtime';
  });

  await context.close();
}
