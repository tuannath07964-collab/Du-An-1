/* ==========================================================================
   AN YÊN — SHARED UI COMPONENTS, SVG ICONS, HEADER NAV & DISH ARTWORK
   Clean hospitality terminology (zero raw database/ERD jargon in UI)
   ========================================================================== */
(function (global) {
  'use strict';

  const ICONS = {
    home: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/></svg>',
    calendar: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    dashboard: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="8" height="9" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.5"/><rect x="13" y="10" width="8" height="11" rx="1.5"/><rect x="3" y="14" width="8" height="7" rx="1.5"/></svg>',
    receipt: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 3h16v18l-2.5-1.5L15 21l-3-1.5L9 21l-2.5-1.5L4 21z"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
    map: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    utensils: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.66 1.34 3 3 3h0c1.66 0 3-1.34 3-3V2M6 2v20M19 2v20M19 2c-2.5 2.5-3 6-3 9h3"/></svg>',
    database: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 11v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6"/></svg>',
    users: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    shield: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    lock: '<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    search: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
    plus: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    logout: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg>',
    login: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/></svg>',
    check: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5L20 7"/></svg>',
    alert: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m10.29 3.86-8.4 14.54A2 2 0 0 0 3.61 21h16.78a2 2 0 0 0 1.72-2.6L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
    edit: '<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    trash: '<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>'
  };

  function escapeHtml(value) {
    if (global.AnyenDB?.escapeHtml) return global.AnyenDB.escapeHtml(value);
    return String(value ?? '').replace(/[&<>"']/g, character => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
  }

  function sessionContext() {
    return global.AnYenMemberApi?.getSessionContext?.() ||
      global.AnyenDB?.getSessionContext?.() || { authenticated: false };
  }

  function withWriteLock(callback) {
    return global.AnyenDB?.withWriteLock ? global.AnyenDB.withWriteLock(callback) : callback();
  }

  function icon(name, extraClass) {
    const svg = ICONS[name] || '';
    const accessible = svg.replace('<svg ', '<svg aria-hidden="true" ');
    if (!extraClass) return accessible;
    return accessible.replace(/class="[^"]*"/, () => `class="${escapeHtml(extraClass)}"`);
  }

  function ensureToastContainer() {
    let box = document.getElementById('ay-toast-box');
    if (!box) {
      box = document.createElement('div');
      box.id = 'ay-toast-box';
      box.setAttribute('role','status');
      box.setAttribute('aria-live','polite');
      box.className = 'fixed top-5 right-5 z-[90] space-y-2.5 max-w-md w-[calc(100vw-2.5rem)] pointer-events-none';
      document.body.appendChild(box);
    }
    return box;
  }

  function showToast(message, type) {
    if (!document.body) return;
    const box = ensureToastContainer();
    const isErr = type === 'error';
    const isWarn = type === 'warn';
    const el = document.createElement('div');
    const style = isErr
      ? 'bg-rose-950/95 text-rose-200 border-rose-500/50'
      : isWarn
        ? 'bg-amber-950/95 text-amber-200 border-amber-500/50'
        : 'bg-[#101c14]/95 text-[#88f9c0] border-[#88f9c0]/40';

    el.className = `pointer-events-auto px-4 py-3 rounded-xl border shadow-2xl text-xs sm:text-sm font-medium flex items-start gap-2.5 backdrop-blur-md transition-all duration-300 transform translate-y-2 opacity-0 ${style}`;
    el.innerHTML = `<span class="mt-0.5 shrink-0">${icon(isErr || isWarn ? 'alert' : 'check')}</span><span>${escapeHtml(message)}</span>`;
    while (box.children.length >= 4) box.firstElementChild.remove();
    box.appendChild(el);
    requestAnimationFrame(function () {
      el.classList.remove('translate-y-2', 'opacity-0');
    });
    setTimeout(function () {
      el.classList.add('opacity-0', 'translate-y-2');
      setTimeout(function () { el.remove(); }, 300);
    }, 3400);
  }

  function statusClass(status) {
    const colors = {
      'Chờ xác nhận':'amber', 'Đã xác nhận':'violet', 'Đang phục vụ':'rose',
      'Đã hủy':'rose', 'Đã thanh toán':'emerald', 'Trống':'emerald'
    };
    return 'ay-badge-' + (colors[status] || 'slate');
  }

  function getInvoiceStatusBadge(status) {
    const label = status || 'Chờ xác nhận';
    return `<span class="ay-badge ${statusClass(label)}">${escapeHtml(label)}</span>`;
  }

  function getTableStatusBadge(status) {
    return `<span class="ay-badge ${statusClass(status)}">${escapeHtml(status)}</span>`;
  }

  function getRoleBadge(roleName) {
    const g = global.AnyenDB?.getRoleGroup?.(roleName) ||
      (/quản lý|admin/i.test(String(roleName)) ? 'ADMIN' : /khách hàng|customer/i.test(String(roleName)) ? 'CUSTOMER' : 'STAFF');
    if (g === 'ADMIN') return `<span class="ay-badge ay-badge-amber">${escapeHtml(roleName)}</span>`;
    if (g === 'CUSTOMER') return `<span class="ay-badge ay-badge-violet">${escapeHtml(roleName)}</span>`;
    return `<span class="ay-badge ay-badge-mint">${escapeHtml(roleName)}</span>`;
  }

  function renderDishVisual(dish, categoryName) {
    dish = dish || {};
    const rawImg = String(dish.hinh_anh || '').trim();
    const isRealUrl = /^(https?:\/\/|data:image\/(?:png|jpeg|webp|gif);base64,|assets\/|\.\/)/i.test(rawImg);
    if (isRealUrl) {
      return `<img data-dish-category="${escapeHtml(categoryName || '')}" loading="lazy" decoding="async" src="${escapeHtml(rawImg)}" alt="${escapeHtml(dish.ten_mon)}" class="w-full h-full object-cover" />`;
    }

    const cat = String(categoryName || '').toLowerCase();
    let grad = 'from-[#1f3325] via-[#131e17] to-[#0c120e]';
    let motif = '<circle cx="48" cy="48" r="24" stroke="#88f9c0" stroke-width="1.3" stroke-dasharray="3 4"/><path d="M32 50c7-11 25-11 32 0-7 11-25 11-32 0Z" stroke="#f4d9a0" stroke-width="1.5" fill="rgba(136,249,192,0.12)"/><circle cx="48" cy="50" r="4" fill="#f4d9a0"/>';

    if (cat.includes('chính') || cat.includes('đặc sản')) {
      grad = 'from-[#332215] via-[#1d1712] to-[#0e120f]';
      motif = '<circle cx="48" cy="48" r="26" stroke="#f4d9a0" stroke-opacity="0.45" stroke-width="1.3"/><circle cx="48" cy="48" r="18" stroke="#c8792c" stroke-width="1.5" fill="rgba(200,121,44,0.16)"/><path d="M36 46c4-6 20-6 24 0" stroke="#f4d9a0" stroke-width="1.5" stroke-linecap="round"/><path d="M40 53h16" stroke="#88f9c0" stroke-width="1.5" stroke-linecap="round"/>';
    } else if (cat.includes('trà') || cat.includes('uống')) {
      grad = 'from-[#142d28] via-[#101e1b] to-[#0b120e]';
      motif = '<path d="M34 46h22v10a11 11 0 0 1-22 0V46Z" fill="rgba(136,249,192,0.14)" stroke="#88f9c0" stroke-width="1.5"/><path d="M56 49h4a4 4 0 0 1 0 8h-4" stroke="#f4d9a0" stroke-width="1.5"/><path d="M41 38c0-3 3-4 3-7M48 39c0-3 3-4 3-7" stroke="#f4d9a0" stroke-width="1.3" stroke-linecap="round"/>';
    } else if (cat.includes('tráng miệng')) {
      grad = 'from-[#2c1a22] via-[#1a1518] to-[#0d120f]';
      motif = '<path d="M33 50h30c-1 10-7 15-15 15s-14-5-15-15Z" fill="rgba(244,217,160,0.16)" stroke="#f4d9a0" stroke-width="1.5"/><circle cx="48" cy="43" r="6" fill="rgba(136,249,192,0.22)" stroke="#88f9c0" stroke-width="1.3"/>';
    }

    return `
      <div class="w-full h-full bg-gradient-to-br ${grad} relative flex items-center justify-center overflow-hidden">
        <svg viewBox="0 0 96 96" class="w-20 h-20 opacity-90" fill="none">${motif}</svg>
      </div>
    `;
  }

  document.addEventListener('error', event => {
    const img = event.target;
    if (img?.matches?.('img[data-dish-category]')) {
      img.outerHTML = renderDishVisual({}, img.dataset.dishCategory);
    }
  }, true);

  function renderTopNav(activePage) {
    const ctx = sessionContext();
    const isStaff = ctx.authenticated && (ctx.roleGroup === 'STAFF' || ctx.roleGroup === 'ADMIN');
    const isAdminPage = activePage === 'admin';

    const navItems = isAdminPage
      ? [
          { id: 'home', href: 'index.html', label: 'Trang chủ', icon: 'home' },
          { id: 'admin', href: 'admin.html', label: 'Cổng Điều Hành', icon: 'dashboard' }
        ]
      : [
          { id: 'home', href: 'index.html', label: 'Trang chủ', icon: 'home' },
          { id: 'booking', href: 'dat-ban.html', label: 'Đặt bàn & Thực đơn', icon: 'calendar' },
          { id: 'mine', href: 'dat-ban.html#mine', label: 'Lịch hẹn của tôi', icon: 'receipt' }
        ];

    if (!isAdminPage && isStaff) {
      navItems.push({ id: 'admin', href: 'admin.html', label: 'Cổng Quản lý', icon: 'dashboard' });
    }

    const linksHtml = navItems.map(function (item) {
      const active = item.id === activePage;
      return `
        <a href="${item.href}"
           class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition ${
             active
               ? 'bg-[#88f9c0]/15 text-[#88f9c0] border border-[#88f9c0]/35'
               : 'text-[#b9c4bb] hover:text-[#f4efe5] hover:bg-white/5 border border-transparent'
           }">
          ${icon(item.icon, 'w-3.5 h-3.5')}
          <span>${item.label}</span>
        </a>
      `;
    }).join('');

    const authHtml = ctx.authenticated
      ? `
        <div class="flex items-center gap-2">
          <div class="hidden sm:flex items-center gap-2 px-3 py-1 rounded-xl bg-white/[0.04] border border-white/10">
            <span class="w-2 h-2 rounded-full bg-[#88f9c0]"></span>
            <span class="text-xs font-medium text-[#f4efe5] max-w-[150px] truncate">${escapeHtml(ctx.displayName)}</span>
            ${getRoleBadge(ctx.roleName)}
          </div>
          <button type="button" id="ay-nav-logout"
                  class="ay-btn-ghost px-3 py-1.5 text-xs font-medium">
            ${icon('logout', 'w-3.5 h-3.5')}
            <span class="hidden sm:inline">Đăng xuất</span>
          </button>
        </div>
      `
      : `
        <a href="login.html" class="ay-btn-primary px-3.5 py-1.5 text-xs">
          ${icon('login', 'w-3.5 h-3.5')}
          <span>Đăng nhập</span>
        </a>
      `;

    return `
      <header class="ay-glass border-b border-white/10 sticky top-0 z-40">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <a href="index.html" class="flex items-center gap-2.5 group shrink-0">
            <span class="ay-seal group-hover:scale-105 transition-transform">安</span>
            <div class="leading-tight">
              <div class="ay-serif text-lg sm:text-xl tracking-[0.1em] text-[#f4d9a0]">AN YÊN</div>
              <div class="ay-note text-[10px] text-[#98a59b] tracking-wider hidden sm:block">Linh thú dẫn lối bữa lành</div>
            </div>
          </a>

          <nav class="hidden md:flex items-center gap-1.5">
            ${linksHtml}
          </nav>

          ${authHtml}
        </div>
        <div class="md:hidden border-t border-white/5 px-3 py-2 flex items-center gap-1.5 overflow-x-auto">
          ${linksHtml}
        </div>
      </header>
    `;
  }

  function bindTopNavEvents(onLogoutCallback) {
    const btn = document.getElementById('ay-nav-logout');
    if (btn) {
      btn.addEventListener('click', async function () {
        try {
          if (global.AnYenMemberApi?.getSessionContext?.().authenticated) {
            await global.AnYenMemberApi.logout();
          } else {
            global.AnyenDB?.logout?.();
          }
          showToast('Đã đăng xuất khỏi tài khoản An Yên');
          if (typeof onLogoutCallback === 'function') {
            onLogoutCallback();
          } else {
            window.location.href = 'login.html';
          }
        } catch (error) {
          showToast(error.message || 'Không thể đăng xuất khỏi tài khoản.', 'error');
        }
      });
    }
  }

  function openConfirmDialog(options) {
    if (!options || !document.body) return;
    if (document.getElementById('ay-confirm-modal')?.classList.contains('flex')) return;
    const previous = document.activeElement;
    let modal = document.getElementById('ay-confirm-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'ay-confirm-modal';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-labelledby', 'ay-confirm-title');
      modal.className = 'fixed inset-0 z-[80] hidden bg-black/75 backdrop-blur-sm items-center justify-center p-4';
      modal.innerHTML = `
        <div class="ay-card-mint rounded-2xl w-full max-w-md overflow-hidden ay-animate-in">
          <div class="px-5 py-4 border-b border-white/10 flex items-center gap-2.5 bg-black/20">
            <span id="ay-confirm-icon" class="text-rose-400">${icon('alert', 'w-5 h-5')}</span>
            <h3 id="ay-confirm-title" class="ay-serif text-base font-semibold text-[#f4d9a0]"></h3>
          </div>
          <div class="p-5">
            <p id="ay-confirm-msg" class="text-sm text-[#c4cec6] leading-relaxed"></p>
          </div>
          <div class="px-5 py-3.5 border-t border-white/10 bg-black/20 flex justify-end gap-2.5">
            <button type="button" id="ay-confirm-cancel" class="ay-btn-ghost px-4 py-2 text-xs font-medium">Hủy bỏ</button>
            <button type="button" id="ay-confirm-ok" class="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition cursor-pointer">Xác nhận</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }

    document.getElementById('ay-confirm-title').textContent = options.title || 'Xác nhận thao tác';
    document.getElementById('ay-confirm-msg').textContent = options.message || '';
    const iconEl = document.getElementById('ay-confirm-icon');
    const okBtn = document.getElementById('ay-confirm-ok');
    okBtn.textContent = options.okLabel || 'Xác nhận';

    if (options.danger === false) {
      iconEl.className = 'text-[#88f9c0]';
      iconEl.innerHTML = icon('check', 'w-5 h-5');
      okBtn.className = 'ay-btn-primary px-4 py-2 text-xs';
    } else {
      iconEl.className = 'text-rose-400';
      iconEl.innerHTML = icon('alert', 'w-5 h-5');
      okBtn.className = 'px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition cursor-pointer';
    }

    function close() {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
      previous?.focus();
    }

    const cancel = document.getElementById('ay-confirm-cancel');
    cancel.onclick = close;
    modal.onclick = event => { if (event.target === modal) close(); };
    modal.onkeydown = event => {
      if (event.key === 'Escape') close();
      if (event.key === 'Tab') { event.preventDefault(); (document.activeElement === cancel ? okBtn : cancel).focus(); }
    };
    okBtn.onclick = function () {
      close();
      if (typeof options.onConfirm === 'function') withWriteLock(options.onConfirm);
    };

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    cancel.focus();
  }

  function bindDialog(id, close) {
    const dialog = document.getElementById(id);
    if (!dialog) return;
    dialog.setAttribute("role", "dialog"); dialog.setAttribute("aria-modal", "true");
    const heading = dialog.querySelector("h2,h3");
    if (heading) { heading.id ||= id + "-label"; dialog.setAttribute("aria-labelledby", heading.id); }
    let previous;
    const controls = () => Array.from(dialog.querySelectorAll("button:not([disabled]),input:not([disabled]),select:not([disabled]),a[href],textarea")).filter(el => el.getClientRects().length);
    let visible = !dialog.classList.contains("hidden");
    new MutationObserver(() => {
      const opened = !dialog.classList.contains("hidden");
      if (visible === opened) return;
      visible = opened;
      if (opened) { previous = document.activeElement; controls()[0]?.focus(); }
      else previous?.focus();
    }).observe(dialog, {attributes:true, attributeFilter:["class"]});
    dialog.addEventListener("click", event => { if (event.target === dialog) close(); });
    dialog.addEventListener("keydown", event => {
      if (event.key === "Escape") { event.stopPropagation(); close(); }
      if (event.key !== "Tab") return;
      const buttons = controls(); const first = buttons[0], last = buttons.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    });
  }

  global.AnyenUI = {
    bindDialog,
    icon: icon,
    showToast: showToast,
    statusClass,
    getInvoiceStatusBadge: getInvoiceStatusBadge,
    getTableStatusBadge: getTableStatusBadge,
    getRoleBadge: getRoleBadge,
    renderDishVisual: renderDishVisual,
    renderTopNav: renderTopNav,
    bindTopNavEvents: bindTopNavEvents,
    openConfirmDialog: openConfirmDialog
  };
})(window);
