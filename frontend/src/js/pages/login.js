    function getRedirectTarget(roleGroup) {
      if (roleGroup === 'CUSTOMER') return 'dat-ban.html';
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

      renderRegisteredAccounts();
    }

    function getRegisteredCustomers(store) {
      return store.TAI_KHOAN.filter(acc => {
        const role = AnyenDB.getRoleForAccount(acc);
        return !AnyenDB.isSeedAccount(acc.id) && role && AnyenDB.getRoleGroup(role.ten_vai_tro) === 'CUSTOMER';
      });
    }

    function renderRegisteredAccounts() {
      const store = AnyenDB.getDB();
      const sec = document.getElementById('registered-accounts-section');
      const list = document.getElementById('registered-accounts-list');
      const customAccs = getRegisteredCustomers(store);
      if (!customAccs.length) {
        sec.classList.add('hidden');
        return;
      }
      sec.classList.remove('hidden');
      list.innerHTML = customAccs.map(function (acc) {
        const kh = (store.KHACH_HANG || []).find(function (k) { return Number(k.tai_khoan_id) === Number(acc.id); });
        return `
          <div class="rounded-xl border border-[#88f9c0]/25 bg-[#1b2b20] p-3 flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="text-xs font-semibold text-[#f4efe5] truncate">${AnyenDB.escapeHtml(kh ? kh.ho_ten : acc.email)} <span class="text-[#88f9c0]">(ID #${acc.id})</span></div>
              <div class="text-[11px] text-[#98a59b] truncate">${AnyenDB.escapeHtml(acc.email)}${kh && kh.so_dien_thoai ? ' · ' + AnyenDB.escapeHtml(kh.so_dien_thoai) : ''}</div>
            </div>
            <button type="button" data-quick-login-id="${acc.id}"
                    class="px-3 py-1 rounded-lg text-[11px] font-semibold bg-[#88f9c0]/15 text-[#88f9c0] hover:bg-[#88f9c0]/25 cursor-pointer shrink-0">
              Đăng nhập →
            </button>
          </div>
        `;
      }).join('');
    }

    function copyRegisteredSql() {
      const store = AnyenDB.getDB();
      const customAccs = getRegisteredCustomers(store);
      if (!customAccs.length) return;
      const escSql = function (v) { return String(v || '').replace(/'/g, "''"); };
      const lines = customAccs.map(function (acc) {
        const kh = (store.KHACH_HANG || []).find(function (k) { return Number(k.tai_khoan_id) === Number(acc.id); });
        const s1 = `INSERT INTO TAI_KHOAN (id, vai_tro_id, email, mat_khau_ma_hoa, dang_hoat_dong, ngay_tao) VALUES (${acc.id}, ${acc.vai_tro_id}, N'${escSql(acc.email)}', N'${escSql(acc.mat_khau_ma_hoa)}', ${acc.dang_hoat_dong ? 1 : 0}, '${escSql(acc.ngay_tao)}');`;
        const s2 = kh ? `\nINSERT INTO KHACH_HANG (id, tai_khoan_id, ho_ten, so_dien_thoai, diem_tich_luy, ngay_tao) VALUES (${kh.id}, ${acc.id}, N'${escSql(kh.ho_ten)}', '${escSql(kh.so_dien_thoai)}', ${kh.diem_tich_luy || 0}, '${escSql(kh.ngay_tao)}');` : '';
        return s1 + s2;
      }).join('\n');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(lines).then(function () {
          AnyenUI.showToast('Đã sao chép câu lệnh SQL INSERT vào clipboard!');
        }).catch(function () {
          AnyenUI.showToast('Đã tạo SQL INSERT (xem Console).');
          console.log(lines);
        });
      } else {
        console.log(lines);
        AnyenUI.showToast('Đã xuất SQL INSERT ra Console.');
      }
    }

    function quickLoginById(accountId) {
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
      document.getElementById('login-password').value = acc.mat_khau_ma_hoa || '';
      const res = AnyenDB.login(acc.email, acc.mat_khau_ma_hoa);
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

    function handleLoginSubmit(event) {
      event.preventDefault();
      const fd = new FormData(event.target);
      const res = AnyenDB.login(fd.get('email'), fd.get('password'));
      if (!res.ok) {
        AnyenUI.showToast(res.error, 'error');
        return;
      }
      AnyenUI.showToast(`Đăng nhập thành công (${res.context.roleName})`);
      setTimeout(function () {
        window.location.href = getRedirectTarget(res.context.roleGroup);
      }, 300);
    }

    function handleRegisterSubmit(event) {
      event.preventDefault();
      const fd = new FormData(event.target);
      const res = AnyenDB.registerCustomer({
        ho_ten: fd.get('ho_ten'),
        so_dien_thoai: fd.get('so_dien_thoai'),
        email: fd.get('email'),
        mat_khau: fd.get('mat_khau')
      });
      if (!res.ok) {
        AnyenUI.showToast(res.error, 'error');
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
  
