(function () {
  'use strict';

  const memberApi = window.AnYenMemberApi;
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);

  function getRedirectTarget(roleGroup) {
    if (roleGroup === 'CUSTOMER') {
      const next = new URLSearchParams(window.location.search).get('next');
      return /^(?:dat-ban|index)\.html(?:[?#].*)?$/.test(next || '') ? next : 'dat-ban.html';
    }
    const next = new URLSearchParams(window.location.search).get('next');
    return next && /^[a-zA-Z0-9_-]+\.html([?#].*)?$/.test(next) ? next : 'admin.html';
  }

  function renderSessionNotice(context) {
    const banner = document.getElementById('active-session-banner');
    if (context && context.authenticated) {
      banner.classList.remove('hidden');
      document.getElementById('active-session-text').innerHTML =
        `<strong>${escapeHtml(context.displayName)}</strong> (${escapeHtml(context.account.email)}) — ${AnyenUI.getRoleBadge(context.roleName)}`;
      document.getElementById('active-continue-link').href = getRedirectTarget(context.roleGroup);
    } else {
      banner.classList.add('hidden');
    }

    const dashboard = document.getElementById('member-dashboard');
    dashboard.classList.toggle('hidden', !(context && context.authenticated && context.member));
    if (!(context && context.member)) return;

    document.getElementById('member-points').textContent =
      new Intl.NumberFormat('vi-VN').format(context.member.points);
    const vouchers = context.member.vouchers || [];
    document.getElementById('member-voucher-list').innerHTML = vouchers.length
      ? vouchers.map(voucher => `<article class="rounded-xl border border-white/10 bg-black/25 p-3 flex items-start justify-between gap-3">
          <div class="min-w-0">
            <div class="text-xs font-semibold text-[#f4efe5]">${escapeHtml(voucher.description || voucher.code)}</div>
            <div class="text-[11px] text-[#98a59b]">${escapeHtml(voucher.code)} · ${voucher.pointsCost} điểm</div>
            <div class="text-[11px] text-[#98a59b]">Nhận ngày ${escapeHtml(new Date(voucher.receivedAt).toLocaleDateString('vi-VN'))}</div>
          </div>
          <span class="ay-badge ${voucher.available ? 'ay-badge-mint' : 'ay-badge-slate'}">${voucher.available ? 'Có thể dùng' : voucher.used ? 'Đã sử dụng' : 'Hết hiệu lực'}</span>
        </article>`).join('')
      : '<p class="text-xs text-[#98a59b]">Ví voucher hiện chưa có voucher.</p>';
  }

  function switchAuthTab(tab) {
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    const loginTab = document.getElementById('tab-login');
    const registerTab = document.getElementById('tab-register');
    const active = 'px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer bg-[#88f9c0] text-[#0b140e]';
    const inactive = 'px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition cursor-pointer text-[#98a59b] hover:text-[#f4efe5]';
    loginForm.classList.toggle('hidden', tab !== 'login');
    registerForm.classList.toggle('hidden', tab === 'login');
    loginTab.className = tab === 'login' ? active : inactive;
    registerTab.className = tab === 'register' ? active : inactive;
  }

  function setPending(form, pending) {
    if (pending) form.dataset.pending = '1';
    else delete form.dataset.pending;
    const submit = form.querySelector('[type="submit"]');
    if (submit) submit.disabled = pending;
  }

  async function handleLoginSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (form.dataset.pending) return;
    setPending(form, true);
    try {
      const data = new FormData(form);
      const context = await memberApi.login(data.get('email'), data.get('password'));
      renderSessionNotice(context);
      document.getElementById('ay-top-nav').innerHTML = AnyenUI.renderTopNav('login');
      AnyenUI.bindTopNavEvents();
      AnyenUI.showToast('Đăng nhập hội viên thành công.');
    } catch (error) {
      AnyenUI.showToast(error.message, 'error');
    } finally {
      setPending(form, false);
    }
  }

  async function handleRegisterSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (form.dataset.pending) return;
    setPending(form, true);
    try {
      const data = new FormData(form);
      const context = await memberApi.register({
        name: data.get('ho_ten'),
        phone: data.get('so_dien_thoai'),
        email: data.get('email'),
        password: data.get('mat_khau')
      });
      renderSessionNotice(context);
      document.getElementById('ay-top-nav').innerHTML = AnyenUI.renderTopNav('login');
      AnyenUI.bindTopNavEvents();
      form.reset();
      AnyenUI.showToast('Đăng ký thành công! Bạn được tặng 50 điểm chào mừng.');
    } catch (error) {
      AnyenUI.showToast(error.message, 'error');
    } finally {
      setPending(form, false);
    }
  }

  document.getElementById('tab-login').addEventListener('click', () => switchAuthTab('login'));
  document.getElementById('tab-register').addEventListener('click', () => switchAuthTab('register'));
  document.getElementById('login-form').addEventListener('submit', handleLoginSubmit);
  document.getElementById('register-form').addEventListener('submit', handleRegisterSubmit);
  document.getElementById('toggle-pass-btn').addEventListener('click', function () {
    const input = document.getElementById('login-password');
    input.type = input.type === 'password' ? 'text' : 'password';
    this.textContent = input.type === 'password' ? 'Hiện' : 'Ẩn';
  });
  document.getElementById('refresh-member-wallet').addEventListener('click', async function () {
    this.disabled = true;
    try {
      renderSessionNotice(await memberApi.refresh());
    } catch (error) {
      AnyenUI.showToast(error.message, 'error');
    } finally {
      this.disabled = false;
    }
  });

  document.getElementById('ay-top-nav').innerHTML = AnyenUI.renderTopNav('login');
  AnyenUI.bindTopNavEvents();
  renderSessionNotice(memberApi.getSessionContext());
  memberApi.restore().then(context => {
    renderSessionNotice(context);
    document.getElementById('ay-top-nav').innerHTML = AnyenUI.renderTopNav('login');
    AnyenUI.bindTopNavEvents();
  }).catch(error => AnyenUI.showToast(error.message, 'error'));
})();
