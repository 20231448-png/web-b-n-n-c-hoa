/* ============================================================
   Perfume House - Main Application JavaScript
   ============================================================ */

// ============================================================
// CHATBOT GROQ AI - KHÔNG HIỂN THỊ LỊCH SỬ TRÒ CHUYỆN
// ============================================================

let chatSessionId = null;

// Không tạo giao diện lịch sử trò chuyện
function ensureChatHistoryUI() {
    document.getElementById('chatHistory')?.remove();
    return null;
}

// Mở / đóng chatbot
function toggleChatbot() {
    const win = document.getElementById('chatbotWindow');
    const icon = document.getElementById('chatbotIcon');

    if (!win || !icon) return;

    win.classList.toggle('open');

    icon.textContent = win.classList.contains('open') ? '✕' : '🌸';

    if (win.classList.contains('open')) {
        ensureChatHistoryUI();

        document.getElementById('chatInput')?.focus();

        loadChatSessions(true);
    }
}

// Tải danh sách phiên chat từ database
// Không hiển thị danh sách này ra giao diện
async function loadChatSessions(openLatest = true) {
    ensureChatHistoryUI();

    try {
        const res = await fetch('/api/chat/sessions', {
            method: 'GET',
            headers: {
                'Accept': 'application/json'
            },
            credentials: 'same-origin'
        });

        if (!res.ok) {
            if (res.status === 401 || res.status === 403) {
                return;
            }

            throw new Error('Không tải được cuộc trò chuyện.');
        }

        const data = await res.json();

        const sessions = Array.isArray(data.sessions)
            ? data.sessions
            : [];

        if (sessions.length === 0) {
            chatSessionId = null;
            return;
        }

        // Nếu phiên hiện tại vẫn tồn tại thì giữ nguyên
        const currentSessionExists = sessions.some(
            session =>
                Number(session.sessionId) === Number(chatSessionId)
        );

        if (currentSessionExists) {
            return;
        }

        // Tự động tải cuộc trò chuyện mới nhất
        if (openLatest) {
            await loadChatMessages(
                sessions[0].sessionId,
                false
            );
        }

    } catch (error) {
        console.error('Lỗi tải phiên chat:', error);
    }
}

// Tải nội dung tin nhắn của một cuộc hội thoại
async function loadChatMessages(sessionId) {
    if (!sessionId) return;

    const messages = document.getElementById('chatMessages');

    if (!messages) return;

    messages.innerHTML = `
        <div class="chat-msg chat-msg-bot">
            Đang tải cuộc trò chuyện...
        </div>
    `;

    const products = document.getElementById('chatProducts');

    if (products) {
        products.replaceChildren();
    }

    try {
        const res = await fetch(
            `/api/chat/sessions/${encodeURIComponent(sessionId)}/messages`,
            {
                method: 'GET',
                headers: {
                    'Accept': 'application/json'
                },
                credentials: 'same-origin'
            }
        );

        const data = await res.json();

        if (!res.ok) {
            throw new Error(
                data.message || 'Không tải được nội dung hội thoại.'
            );
        }

        chatSessionId = Number(sessionId);

        messages.replaceChildren();

        const history = Array.isArray(data.messages)
            ? data.messages
            : [];

        if (history.length === 0) {
            appendChatMsg(
                'Cuộc trò chuyện này chưa có tin nhắn.',
                'bot'
            );
        } else {
            history.forEach(message => {
                const role = String(
                    message.role || ''
                ).toUpperCase();

                appendChatMsg(
                    message.content || '',
                    role === 'USER' ? 'user' : 'bot'
                );
            });
        }

        scrollChat();

    } catch (error) {
        console.error('Lỗi tải tin nhắn:', error);

        messages.replaceChildren();

        appendChatMsg(
            error.message || 'Không thể tải cuộc trò chuyện.',
            'bot'
        );
    }
}

// Bắt đầu cuộc trò chuyện mới
async function startNewChat() {
    chatSessionId = null;

    const messages = document.getElementById('chatMessages');
    const products = document.getElementById('chatProducts');

    if (messages) {
        messages.replaceChildren();
    }

    if (products) {
        products.replaceChildren();
    }

    appendChatMsg(
        'Xin chào! 🌸 Tôi là trợ lý tư vấn nước hoa. Tôi có thể giúp bạn chọn nước hoa theo độ tuổi, ngân sách, dịp sử dụng hay nhóm hương yêu thích. Bạn muốn tìm hiểu gì?',
        'bot'
    );

    document.getElementById('chatInput')?.focus();
}

// Gửi tin nhắn
async function sendChatMessage() {
    const input = document.getElementById('chatInput');

    const msg = input?.value.trim();

    if (!msg) return;

    appendChatMsg(msg, 'user');

    input.value = '';

    const messages = document.getElementById('chatMessages');

    const typing = document.createElement('div');

    typing.className = 'chat-msg chat-msg-bot';
    typing.textContent = 'Đang tìm sản phẩm và tư vấn...';
    typing.id = 'typingIndicator';

    messages?.appendChild(typing);

    scrollChat();

    try {
        const res = await fetch('/api/chat/message', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            credentials: 'same-origin',
            body: JSON.stringify({
                message: msg,
                sessionId: chatSessionId
            })
        });

        const data = await res.json();

        document.getElementById('typingIndicator')?.remove();

        if (!res.ok) {
            throw new Error(
                data.message ||
                data.error ||
                'Không thể gửi tin nhắn.'
            );
        }

        // Nhận ID phiên chat từ backend
        chatSessionId = data.sessionId;

        appendChatMsg(
            data.reply || 'Mình chưa có câu trả lời phù hợp.',
            'bot'
        );

        renderChatProducts(data.products || []);

    } catch (error) {
        document.getElementById('typingIndicator')?.remove();

        appendChatMsg(
            error.message ||
            'Không thể kết nối máy chủ. Vui lòng thử lại.',
            'bot'
        );
    }
}

// Hiển thị tin nhắn
function appendChatMsg(text, role) {
    const div = document.createElement('div');

    div.className = 'chat-msg chat-msg-' + role;

    div.textContent = text;

    document.getElementById('chatMessages')?.appendChild(div);

    scrollChat();
}

// Hiển thị tin nhắn có kèm liên kết bấm được (an toàn XSS)
function appendChatMsgWithLink(prefix, linkText, href, suffix = '') {
    const div = document.createElement('div');
    div.className = 'chat-msg chat-msg-bot';

    if (prefix) div.appendChild(document.createTextNode(prefix));

    const a = document.createElement('a');
    a.href = href;
    a.textContent = linkText;
    a.style.fontWeight = '600';
    div.appendChild(a);

    if (suffix) div.appendChild(document.createTextNode(suffix));

    document.getElementById('chatMessages')?.appendChild(div);
    scrollChat();
}

// Hiển thị sản phẩm được AI đề xuất
function renderChatProducts(products) {
    const container = document.getElementById('chatProducts');

    if (!container) return;

    container.replaceChildren();

    if (!products || !products.length) return;

    const heading = document.createElement('div');

    heading.className = 'chatbot-products-heading';
    heading.textContent = 'Sản phẩm từ cửa hàng';

    container.appendChild(heading);

    products.slice(0, 5).forEach(p => {
        const card = document.createElement('div');

        card.className = 'chatbot-product-card';

        const imgLink = document.createElement('a');
        imgLink.href = p.url || '#';
        imgLink.target = '_self';
        imgLink.className = 'chatbot-product-img-link';

        const img = document.createElement('img');

        img.src = p.image || '/images/placeholder-perfume.jpg';
        img.alt = p.name || 'Nước hoa';
        img.onerror = () => { img.src = '/images/placeholder-perfume.jpg'; };

        imgLink.appendChild(img);

        const info = document.createElement('div');

        info.className = 'chatbot-product-info';

        const name = document.createElement('a');

        name.href = p.url || '#';
        name.textContent = p.name || 'Sản phẩm';
        name.target = '_self';
        name.className = 'chatbot-product-name';

        const price = document.createElement('strong');

        price.textContent =
            Number(p.price || 0).toLocaleString('vi-VN') + ' đ';

        const stock = document.createElement('small');

        stock.textContent = p.stock > 0
            ? 'Còn ' + p.stock + ' sản phẩm'
            : 'Tạm hết hàng';

        const actions = document.createElement('div');
        actions.className = 'chatbot-product-actions';

        const detailLink = document.createElement('a');
        detailLink.href = p.url || '#';
        detailLink.target = '_self';
        detailLink.className = 'chatbot-detail-btn';
        detailLink.textContent = 'Xem chi tiết';

        const button = document.createElement('button');

        button.type = 'button';
        button.className = 'chatbot-buy-btn';
        button.textContent = 'Yêu cầu mua';
        button.disabled = !(p.stock > 0);

        button.addEventListener('click', () => {
            showChatOrderForm(p.id, p.name);
        });

        actions.append(detailLink, button);

        info.append(name, price, stock, actions);

        card.append(imgLink, info);

        container.appendChild(card);
    });

    scrollChat();
}

// Hiển thị form yêu cầu mua
function showChatOrderForm(productId, productName) {
    const widget = document.getElementById('chatbotWidget');
    const isAuthenticated = widget?.dataset.authenticated === 'true';

    if (!isAuthenticated) {
        appendChatMsgWithLink(
            'Bạn cần ',
            'đăng nhập',
            '/login',
            ' để gửi yêu cầu đặt hàng qua chatbot và tự động lưu vào mục Đơn hàng của tài khoản.'
        );
        return;
    }

    const productInput =
        document.getElementById('chatOrderProductId');

    const form =
        document.getElementById('chatOrderForm');

    if (!productInput || !form) return;

    productInput.value = productId;

    form.hidden = false;

    const title = document.querySelector('.chatbot-order-title');

    if (title) {
        title.textContent = 'Yêu cầu mua: ' + productName;
    }

    scrollChat();
}

// Ẩn form yêu cầu mua
function hideChatOrderForm() {
    const form = document.getElementById('chatOrderForm');

    if (form) {
        form.hidden = true;
    }
}

// Gửi yêu cầu mua hàng
async function submitChatOrder(event) {
    event.preventDefault();

    const body = {
        productId: document.getElementById('chatOrderProductId').value,
        quantity: document.getElementById('chatOrderQuantity').value,
        name: document.getElementById('chatOrderName').value,
        phone: document.getElementById('chatOrderPhone').value,
        address: document.getElementById('chatOrderAddress').value,
        note: document.getElementById('chatOrderNote').value
    };

    try {
        const res = await fetch('/api/chat/order-request', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'same-origin',
            body: JSON.stringify(body)
        });

        const data = await res.json().catch(() => ({}));

        if (res.status === 401) {
            hideChatOrderForm();
            appendChatMsgWithLink(
                'Phiên đăng nhập đã hết hạn. Vui lòng ',
                'đăng nhập lại',
                '/login',
                ' để gửi yêu cầu đặt hàng.'
            );
            return;
        }

        if (!res.ok) {
            throw new Error(
                data.message ||
                data.error ||
                'Không thể gửi yêu cầu.'
            );
        }

        hideChatOrderForm();

        const orderHref = data.orderId
            ? '/account/orders/' + data.orderId
            : '/account/orders';

        appendChatMsgWithLink(
            data.message + ' Mã yêu cầu: #' + data.requestId + '. ',
            'Xem đơn hàng',
            orderHref
        );

        document.getElementById('chatOrderForm').reset();

    } catch (error) {
        appendChatMsg(
            error.message ||
            'Có lỗi khi gửi yêu cầu mua hàng.',
            'bot'
        );
    }
}

// ============================================================
// CÁC HÀM DÙNG CHUNG
// ============================================================

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('chatOrderForm')
        ?.addEventListener('submit', submitChatOrder);

    initBehaviorTracking();
});

function scrollChat() {
    const msgs = document.getElementById('chatMessages');

    if (msgs) {
        msgs.scrollTop = msgs.scrollHeight;
    }
}

// ============================================================
// WISHLIST
// ============================================================

async function toggleWishlistBtn(btn) {
    const productId = btn.dataset.productId;

    if (!productId) return;

    try {
        const res = await fetch('/account/wishlist/toggle', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: 'productId=' + productId
        });

        const data = await res.json();

        if (data.error) {
            if (
                data.error.includes('dang nhap') ||
                data.error.includes('login')
            ) {
                window.location.href = '/login';
            } else {
                alert(data.error);
            }

            return;
        }

        const icon = btn.querySelector('i');

        if (data.added) {
            btn.classList.add('active');

            if (icon) {
                icon.classList.remove('fa-heart');
                icon.classList.add('fa-heart');
            }

            btn.style.color = 'var(--danger)';

        } else {
            btn.classList.remove('active');
            btn.style.color = '';
        }

    } catch (e) {
        window.location.href = '/login';
    }
}

// ============================================================
// GIỎ HÀNG AJAX
// ============================================================

async function addToCartAjax(productId, quantity) {
    quantity = quantity || 1;

    try {
        const res = await fetch('/cart/add/ajax', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: 'productId=' + productId + '&quantity=' + quantity
        });

        const data = await res.json();

        if (data.requireLogin) {
            window.location.href = '/login';
            return;
        }

        if (data.success) {
            const badge = document.querySelector('.cart-badge');

            if (badge) {
                badge.textContent = data.cartCount;
                badge.style.display = 'inline-block';
            }

            showToast(
                data.message || 'Da them vao gio hang!',
                'success'
            );

        } else {
            showToast(
                data.message || 'Co loi xay ra',
                'error'
            );
        }

    } catch (e) {
        showToast('Co loi ket noi', 'error');
    }
}

// ============================================================
// SO SÁNH SẢN PHẨM
// ============================================================

async function addToCompare(productId) {
    try {
        const res = await fetch(
            '/compare/add?productId=' + productId,
            { method: 'POST' }
        );

        const data = await res.json();

        if (data.success) {
            showToast(
                'Da them vao so sanh (' + data.count + '/3)',
                'success'
            );
        } else {
            showToast(
                data.message || 'Khong the them',
                'error'
            );
        }

    } catch (e) {
        showToast('Co loi', 'error');
    }
}

// ============================================================
// THÔNG BÁO TOAST
// ============================================================

function showToast(msg, type) {
    let container = document.getElementById('toastContainer');

    if (!container) {
        container = document.createElement('div');

        container.id = 'toastContainer';

        container.style.cssText = `
            position: fixed;
            top: 1rem;
            right: 1rem;
            z-index: 9999;
            display: flex;
            flex-direction: column;
            gap: .5rem;
        `;

        document.body.appendChild(container);
    }

    const toast = document.createElement('div');

    toast.style.cssText = `
        background: ${type === 'success' ? '#10b981' : '#ef4444'};
        color: #fff;
        padding: .75rem 1.25rem;
        border-radius: 8px;
        font-size: .875rem;
        box-shadow: 0 4px 12px rgba(0,0,0,.15);
        transition: opacity .3s;
        max-width: 280px;
    `;

    toast.textContent = msg;

    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';

        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// ============================================================
// MENU ĐIỀU HƯỚNG
// ============================================================

document.addEventListener('DOMContentLoaded', () => {

    document.querySelectorAll('.nav-dropdown').forEach(dd => {
        const menu = dd.querySelector('.nav-dropdown-menu');

        if (!menu) return;

        dd.addEventListener('mouseenter', () => {
            menu.style.display = 'block';
        });

        dd.addEventListener('mouseleave', () => {
            menu.style.display = '';
        });
    });

    const mobileBtn = document.getElementById('mobileMenuBtn');

    const navLinks = document.querySelector('.nav-links');

    if (mobileBtn && navLinks) {
        mobileBtn.addEventListener('click', () => {
            navLinks.classList.toggle('open');
        });
    }

    document.querySelectorAll('.alert').forEach(a => {
        setTimeout(() => {
            a.style.opacity = '0';

            setTimeout(() => a.remove(), 400);
        }, 5000);
    });
});

// ============================================================
// THEO DÕI HÀNH VI KHÁCH TRUY CẬP
// ============================================================

function trackBehavior(eventType, productId, searchTerm) {
    const payload = { eventType };

    if (productId) {
        payload.productId = Number(productId);
    }

    if (searchTerm) {
        payload.searchTerm = String(searchTerm).slice(0, 255);
    }

    fetch('/api/behavior/track', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload),
        keepalive: true
    }).catch(() => {});
}

function initBehaviorTracking() {

    trackBehavior('PAGE_VIEW');

    const params = new URLSearchParams(window.location.search);

    if (
        [
            'brandId',
            'categoryId',
            'scentFamily',
            'targetGroup',
            'minPrice',
            'maxPrice',
            'sort'
        ].some(k => params.has(k))
    ) {
        trackBehavior('FILTER');
    }

    const productId = document.querySelector(
        'main[data-product-id]'
    )?.dataset.productId;

    if (productId) {
        trackBehavior('VIEW_PRODUCT', productId);
    }

    document.querySelectorAll(
        'form.nav-search, form[action="/products"]'
    ).forEach(form => {
        form.addEventListener('submit', () => {
            const q = form.querySelector('[name="q"]')?.value?.trim();

            if (q) {
                trackBehavior('SEARCH', null, q);
            }
        });
    });

    document.querySelectorAll(
        'form[action="/cart/add"], form[action="/cart/add/ajax"]'
    ).forEach(form => {
        form.addEventListener('submit', () => {
            const id = form.querySelector('[name="productId"]')?.value;

            if (id) {
                trackBehavior('ADD_TO_CART', id);
            }
        });
    });

    document.querySelectorAll(
        'form[action="/cart/remove"]'
    ).forEach(form => {
        form.addEventListener('submit', () => {
            trackBehavior('REMOVE_FROM_CART');
        });
    });
}