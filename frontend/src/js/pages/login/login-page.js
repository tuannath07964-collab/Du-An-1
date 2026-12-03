    function getRedirectTarget(roleGroup) {
      if (roleGroup === 'CUSTOMER') {
        const next = new URLSearchParams(window.location.search).get('next');
        return /^(?:dat-ban|index)\.html(?:[?#].*)?$/.test(next || '') ? next : 'dat-ban.html';
      }
      const params = new URLSearchParams(window.location.search);
      const next = params.get('next');
      if (next && /^[a-zA-Z0-9_-]+\.html([?#].*)?$/.test(next)) {
        return next;
      }
      return 'admin.html';
    }

    function renderSessionNotice() {
      const ctx = AnyenDB.getSessionContext();
      const banner = document.getElementById('active-session-banner');
      if (ctx.authenticated) {
        banner.classList.remove('hidden');
        document.getElementById('active-session-text').innerHTML =
          `<strong>${AnyenDB.escapeHtml(ctx.displayName)}</strong> (${AnyenDB.escapeHtml(ctx.account.email)}) — ${AnyenUI.getRoleBadge(ctx.roleName)}`;
        document.getElementById('active-continue-link').href = getRedirectTarget(ctx.roleGroup);
      } else {
        banner.classList.add('hidden');
      }
    }

    function switchAuthTab(tab) {
      const loginForm = document.getElementById('login-form');
      const regForm = document.getElementById('register-form');
      const tLogin = document.getElementById('tab-login');
      const tReg = document.getElementById('tab-register');

      if (tab === 'login') {
        loginForm.classList.remove('hidden');
        regForm.classList.add('hidden');
        tLogin.className = 'px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer bg-[#88f9c0] text-[#0b140e]';
        tReg.className = 'px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition cursor-pointer text-[#98a59b] hover:text-[#f4efe5]';
      } else {
        loginForm.classList.add('hidden');
        regForm.classList.remove('hidden');
        tReg.className = 'px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer bg-[#88f9c0] text-[#0b140e]';
        tLogin.className = 'px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition cursor-pointer text-[#98a59b] hover:text-[#f4efe5]';
      }
    }

    function togglePasswordVisibility() {
      const input = document.getElementById('login-password');
      const btn = document.getElementById('toggle-pass-btn');
      if (input.type === 'password') {
        input.type = 'text';
        btn.textContent = 'Ẩn';
      } else {
        input.type = 'password';
        btn.textContent = 'Hiện';
      }
    }

    function renderDemoAccounts() {
      const store = AnyenDB.getDB();
      const grid = document.getElementById('demo-accounts-grid');
      const allAccounts = store.TAI_KHOAN || [];
      // Chỉ hiển thị tài khoản hội viên mẫu (tài khoản nội bộ nằm riêng ở admin.html)
      const demoAccounts = allAccounts.filter(function (acc) {
        if (!AnyenDB.isSeedAccount(acc.id)) return false;
        const r = AnyenDB.getRoleForAccount(acc);
        return r && AnyenDB.getRoleGroup(r.ten_vai_tro) === 'CUSTOMER';
      });

      grid.innerHTML = demoAccounts.map(function (acc) {
        const kh = (store.KHACH_HANG || []).find(function (k) { return Number(k.tai_khoan_id) === Number(acc.id); });
        const ownerName = kh ? kh.ho_ten : acc.email;
        const points = kh ? (Number(kh.diem_tich_luy) || 0) : 0;
        const tier = AnyenDB.getCustomerTier(points);
        const locked = !Boolean(acc.dang_hoat_dong);

        return `
          <div class="rounded-xl border ${locked ? 'border-rose-500/25 bg-rose-950/15' : 'border-white/10 bg-black/25 hover:border-[#88f9c0]/40'} p-3 transition flex flex-col justify-between gap-2">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="text-xs font-semibold text-[#f4efe5] truncate">${AnyenDB.escapeHtml(ownerName)}</div>
                <div class="text-[11px] text-[#98a59b] truncate">${points} điểm tích lũy</div>
              </div>
              ${locked ? '<span class="ay-badge ay-badge-rose">Đang khóa</span>' : `<span class="ay-badge ${tier.cls}">${AnyenDB.escapeHtml(tier.name)}</span>`}
            </div>

            <div class="flex items-center justify-between gap-2 pt-1">
              <span class="text-[11px] text-[#98a59b] truncate">${AnyenDB.escapeHtml(acc.email)}</span>
              <button type="button" data-quick-login-id="${acc.id}"
                      class="px-3 py-1 rounded-lg text-[11px] font-semibold shrink-0 ${locked ? 'bg-rose-500/20 text-rose-200 hover:bg-rose-500/30' : 'bg-[#88f9c0]/15 text-[#88f9c0] hover:bg-[#88f9c0]/25'} transition cursor-pointer">
                ${locked ? 'Kiểm tra khóa' : 'Vào ngay →'}
              </button>
            </div>
          </div>
        `;
      }).join('');

    }

    async function quickLoginById(accountId) {
      const store = AnyenDB.getDB();
      const acc = (store.TAI_KHOAN || []).find(function (t) { return Number(t.id) === Number(accountId); });
      if (!acc) return;
      const role = AnyenDB.getRoleForAccount(acc);
      if (!role || AnyenDB.getRoleGroup(role.ten_vai_tro) !== 'CUSTOMER') return;
      document.getElementById('login-email').value = acc.email || '';
      if (!AnyenDB.isSeedAccount(acc.id)) {
        const password = document.getElementById('login-password');
        password.value = '';
        password.focus();
        return;
      }
      const res = await AnyenDB.login(acc.email, acc.mat_khau_ma_hoa);
      if (!res.ok) {
        AnyenUI.showToast(res.error, 'error');
        return;
      }
      AnyenUI.showToast(`Xin chào ${res.context.displayName} (${res.context.roleName})`);
      setTimeout(function () {
        window.location.href = getRedirectTarget(res.context.roleGroup);
      }, 300);
    }

    document.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-quick-login-id]');
      if (!btn) return;
      quickLoginById(btn.getAttribute('data-quick-login-id'));
    });

    async function handleLoginSubmit(event) {
      event.preventDefault();
      if (event.target.dataset.pending) return;
      event.target.dataset.pending = '1';
      const fd = new FormData(event.target);
      const res = await AnyenDB.login(fd.get('email'), fd.get('password'));
      if (!res.ok) {
        delete event.target.dataset.pending;
        AnyenUI.showToast(res.error, 'error');
        return;
      }
      AnyenUI.showToast(`Đăng nhập thành công (${res.context.roleName})`);
      setTimeout(function () {
        window.location.href = getRedirectTarget(res.context.roleGroup);
      }, 300);
    }

    async function handleRegisterSubmit(event) {
      event.preventDefault();
      if (event.target.dataset.pending) return;
      event.target.dataset.pending = '1';
      const fd = new FormData(event.target);
      const res = await AnyenDB.registerCustomer({
        ho_ten: fd.get('ho_ten'),
        so_dien_thoai: fd.get('so_dien_thoai'),
        email: fd.get('email'),
        mat_khau: fd.get('mat_khau')
      });
      if (!res.ok) {
        delete event.target.dataset.pending;
        AnyenUI.showToast(res.error, 'error');
        return;
      }
      if (res.requiresLogin) {
        delete event.target.dataset.pending;
        document.getElementById('login-email').value = fd.get('email');
        AnyenUI.showToast('Đã lưu hội viên. Hãy cho phép lưu phiên rồi đăng nhập.', 'warn');
        return;
      }
      AnyenUI.showToast('Đăng ký hội viên thành công! Tặng bạn 50 điểm tích lũy.');
      setTimeout(function () {
        window.location.href = 'dat-ban.html';
      }, 400);
    }

    document.getElementById('ay-top-nav').innerHTML = AnyenUI.renderTopNav('login');
    AnyenUI.bindTopNavEvents(function () {
      document.getElementById('ay-top-nav').innerHTML = AnyenUI.renderTopNav('login');
      AnyenUI.bindTopNavEvents();
      renderSessionNotice();
    });
    renderSessionNotice();
    renderDemoAccounts();
  

    window.addEventListener?.('storage', event => {
      if ([AnyenDB.SESSION_KEY, AnyenDB.STORAGE_KEY, null].includes(event.key)) { renderDemoAccounts(); renderSessionNotice(); }
    });
