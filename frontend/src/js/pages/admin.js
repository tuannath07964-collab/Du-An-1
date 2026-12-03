    let currentView = 'map';
    let ordersStatusFilter = 'ALL';
    let openDrawerHoaDonId = null;

    // Anti-x2 safety states inside the invoice drawer
    let drawerMode = 'VIEW'; // 'VIEW' | 'ADD_STAGED' | 'EDIT_EXISTING'
    let stagedAddCart = {};  // { mon_an_id: qty } — NOT saved until explicit confirmation!

    // Entity modal state
    let modalTableName = 'MON_AN';
    let modalRecordId = null;
    let activeAdvTable = 'HOA_DON';

    // Friendly Vietnamese labels for Admin forms (keeping exact DB column keys underneath)
    const FRIENDLY_FIELD_LABELS = {
      ten_vai_tro: 'Tên vai trò',
      mo_ta: 'Mô tả',
      vai_tro_id: 'Vai trò phân quyền',
      email: 'Email đăng nhập',
      mat_khau_ma_hoa: 'Mật khẩu',
      dang_hoat_dong: 'Đang hoạt động',
      tai_khoan_id: 'Tài khoản liên kết',
      ho_ten: 'Họ và tên',
      so_dien_thoai: 'Số điện thoại',
      chuc_vu: 'Chức vụ',
      ngay_vao_lam: 'Ngày vào làm',
      diem_tich_luy: 'Điểm tích lũy',
      ten_khu_vuc: 'Tên khu vực',
      con_phuc_vu: 'Đang mở phục vụ',
      khu_vuc_id: 'Thuộc khu vực',
      so_ban: 'Số / Mã bàn',
      suc_chua: 'Sức chứa (khách)',
      trang_thai: 'Trạng thái',
      ten_danh_muc: 'Tên danh mục',
      danh_muc_id: 'Danh mục món',
      ten_mon: 'Tên món ăn',
      gia: 'Đơn giá (VNĐ)',
      hinh_anh: 'Đường dẫn ảnh món (tùy chọn)',
      khach_hang_id: 'Khách hàng',
      nhan_vien_id: 'Nhân viên phụ trách',
      ban_id: 'Bàn ăn',
      ngay_dat: 'Ngày đặt',
      gio_den: 'Giờ đến',
      so_nguoi: 'Số khách',
      ghi_chu: 'Ghi chú',
      ma_voucher: 'Mã giảm giá',
      tong_tien_goc: 'Tạm tính',
      tien_giam: 'Tiền giảm',
      tong_thanh_toan: 'Tổng thanh toán',
      phuong_thuc: 'Phương thức thanh toán',
      hoa_don_id: 'Đơn / Hóa đơn',
      mon_an_id: 'Món ăn',
      so_luong: 'Số lượng',
      nguoi_thuc_hien_id: 'Người thực hiện',
      trang_thai_cu: 'Trạng thái cũ',
      trang_thai_moi: 'Trạng thái mới'
    };

    // =======================================================================
    // AUTH & BOOT
    // =======================================================================
    function renderGateDemoAccounts() {
      const store = AnyenDB.getDB();
      const staffOnly = (store.TAI_KHOAN || []).filter(function (acc) {
        const r = AnyenDB.getRoleForAccount(acc);
        return AnyenDB.isSeedAccount(acc.id) && r && ['STAFF', 'ADMIN'].includes(AnyenDB.getRoleGroup(r.ten_vai_tro));
      });
      document.getElementById('gate-demo-list').innerHTML = staffOnly.map(function (acc) {
        const role = AnyenDB.getRoleForAccount(acc);
        const roleName = role ? role.ten_vai_tro : 'Nhân viên';
        const nv = (store.NHAN_VIEN || []).find(function (n) { return Number(n.tai_khoan_id) === Number(acc.id); });
        const locked = !Boolean(acc.dang_hoat_dong);
        const subtitle = nv && nv.chuc_vu ? nv.chuc_vu : roleName;
        return `
          <div class="rounded-xl p-3 border ${locked ? 'border-rose-500/30 bg-rose-950/20' : 'border-white/10 bg-black/25 hover:border-[#88f9c0]/45'} transition flex flex-col justify-between gap-2">
            <div class="flex items-start justify-between gap-1.5">
              <div class="min-w-0">
                <div class="text-xs font-semibold text-[#f4efe5] truncate">${nv ? AnyenDB.escapeHtml(nv.ho_ten) : AnyenDB.escapeHtml(acc.email)}</div>
                <div class="text-[11px] text-[#98a59b] truncate">${AnyenDB.escapeHtml(subtitle)}</div>
              </div>
              ${locked ? '<span class="ay-badge ay-badge-rose">Đang khóa</span>' : AnyenUI.getRoleBadge(roleName)}
            </div>
            <div class="flex items-center justify-between gap-2 pt-1">
              <span class="text-[11px] text-[#98a59b] truncate">${AnyenDB.escapeHtml(acc.email)}</span>
              <button type="button" data-gate-account-id="${acc.id}"
                      class="px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 ${locked ? 'bg-rose-500/20 text-rose-200 hover:bg-rose-500/30' : 'bg-[#88f9c0]/15 text-[#88f9c0] hover:bg-[#88f9c0]/25'} transition cursor-pointer">
                ${locked ? 'Kiểm tra khóa' : 'Vào ngay →'}
              </button>
            </div>
          </div>
        `;
      }).join('');
    }

    async function gateQuickLoginById(accountId) {
      const store = AnyenDB.getDB();
      const acc = (store.TAI_KHOAN || []).find(function (t) { return Number(t.id) === Number(accountId); });
      if (!acc || !AnyenDB.isSeedAccount(acc.id)) return;
      const role = AnyenDB.getRoleForAccount(acc);
      if (!role || !['STAFF', 'ADMIN'].includes(AnyenDB.getRoleGroup(role.ten_vai_tro))) return;
      document.getElementById('gate-email').value = acc.email || '';
      const res = await AnyenDB.login(acc.email, acc.mat_khau_ma_hoa);
      if (!res.ok) {
        AnyenUI.showToast(res.error, 'error');
        return;
      }
      AnyenUI.showToast(`Xin chào ${res.context.displayName}`);
      bootWorkspace();
    }

    document.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-gate-account-id]');
      if (!btn) return;
      gateQuickLoginById(btn.getAttribute('data-gate-account-id'));
    });

    async function handleGateLogin(event) {
      event.preventDefault();
      const fd = new FormData(event.target);
      const res = await AnyenDB.login(fd.get('email'), fd.get('password'));
      if (!res.ok) {
        AnyenUI.showToast(res.error, 'error');
        return;
      }
      AnyenUI.showToast(`Chào mừng ${res.context.displayName}`);
      bootWorkspace();
    }

    function bootWorkspace() {
      document.getElementById('ay-top-nav').innerHTML = AnyenUI.renderTopNav('admin');
      AnyenUI.bindTopNavEvents(function () {
        currentView = 'map';
        ordersStatusFilter = 'ALL';
        activeAdvTable = 'HOA_DON';
        window.__viewPickedManually = false;
        ['orders-search', 'cust-search', 'adv-search', 'gate-email', 'gate-password'].forEach(function (id) {
          const el = document.getElementById(id);
          if (el) el.value = '';
        });
        closeInvoiceDrawer();
        bootWorkspace();
      });

      const ctx = AnyenDB.getSessionContext();
      const gate = document.getElementById('admin-auth-gate');
      const custGate = document.getElementById('customer-redirect-gate');
      const ws = document.getElementById('admin-workspace');

      gate.classList.add('hidden'); gate.classList.remove('flex');
      custGate.classList.add('hidden'); custGate.classList.remove('flex');
      ws.classList.add('hidden'); ws.classList.remove('flex');

      if (!ctx.authenticated) {
        gate.classList.remove('hidden');
        gate.classList.add('flex');
        renderGateDemoAccounts();
        return;
      }

      if (!['STAFF', 'ADMIN'].includes(ctx.roleGroup)) {
        custGate.classList.remove('hidden');
        custGate.classList.add('flex');
        return;
      }

      ws.classList.remove('hidden');
      ws.classList.add('flex', 'flex-col', 'lg:flex-row');

      document.getElementById('sidebar-role-badge').innerHTML = AnyenUI.getRoleBadge(ctx.roleName);
      document.getElementById('sidebar-user-name').textContent = ctx.displayName;
      document.getElementById('sidebar-user-sub').textContent = ctx.nhanVien ? ctx.nhanVien.chuc_vu : ctx.account.email;

      const isAdmin = ctx.roleGroup === 'ADMIN';
      document.getElementById('admin-only-tools').classList.toggle('hidden', !isAdmin);

      // Default entry view: Staff -> map (Sơ đồ bàn), Admin -> dashboard (Tổng quan)
      if (!['map', 'orders', 'customers', 'dashboard', 'catalog', 'staff', 'advanced'].includes(currentView)) {
        currentView = isAdmin ? 'dashboard' : 'map';
      }
      if (!isAdmin && ['dashboard', 'catalog', 'staff', 'advanced'].includes(currentView)) {
        currentView = 'map';
      }
      if (isAdmin && currentView === 'map' && !window.__viewPickedManually) {
        currentView = 'dashboard';
      }

      renderSidebarNav();
      switchWorkspaceView(currentView, true);
    }

    const pageState = new Map();
    function pageOf(rows, id, filter, render) {
      const previous = pageState.get(id);
      const pages = Math.max(1, Math.ceil(rows.length / 50));
      const page = previous?.filter === filter ? Math.min(previous.page, pages) : 1;
      pageState.set(id, {page, filter});
      const nav = document.getElementById(id);
      nav.replaceChildren();
      if (pages > 1) {
        for (const [label, target] of [["Trước", page - 1], ["Sau", page + 1]]) {
          const button = document.createElement("button");
          button.type = "button"; button.className = "ay-btn-ghost px-3 py-1 text-xs";
          button.textContent = label; button.disabled = target < 1 || target > pages;
          button.onclick = () => { pageState.set(id, {page:target, filter}); render(); };
          nav.append(button);
          if (label === "Trước") nav.append(document.createTextNode(" " + page + " / " + pages + " "));
        }
      }
      return rows.slice((page - 1) * 50, page * 50);
    }
    let searchTimer;
    function scheduleSearch(render) { clearTimeout(searchTimer); searchTimer = setTimeout(render, 150); }

    function renderSidebarNav() {
      const ctx = AnyenDB.getSessionContext();
      const isAdmin = ctx.roleGroup === 'ADMIN';
      const items = [
        { id: 'dashboard', label: 'Tổng quan doanh thu', icon: 'dashboard', adminOnly: true },
        { id: 'map', label: 'Sơ đồ Bàn & Tiếp đón', icon: 'map', adminOnly: false },
        { id: 'orders', label: 'Đơn đặt bàn & Hóa đơn', icon: 'receipt', adminOnly: false },
        { id: 'customers', label: 'Khách hàng', icon: 'users', adminOnly: false },
        { id: 'catalog', label: 'Thực đơn & Bàn', icon: 'utensils', adminOnly: true },
        { id: 'staff', label: 'Nhân sự & Phân quyền', icon: 'shield', adminOnly: true }
      ].filter(function (i) { return !i.adminOnly || isAdmin; });

      document.getElementById('sidebar-nav').innerHTML = items.map(function (item) {
        const active = item.id === currentView;
        return `
          <button type="button" onclick="window.__viewPickedManually=true; switchWorkspaceView('${item.id}')"
                  class="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-[#88f9c0] text-[#0b140e] font-semibold shadow-md shadow-[#88f9c0]/15'
                      : 'text-[#b9c4bb] hover:bg-white/5 hover:text-[#f4efe5]'
                  }">
            ${AnyenUI.icon(item.icon, 'w-4 h-4 shrink-0')}
            <span>${item.label}</span>
          </button>
        `;
      }).join('');
    }

    function switchWorkspaceView(viewId, isInitial) {
      const ctx = AnyenDB.getSessionContext();
      if (ctx.roleGroup !== 'ADMIN' && ['dashboard', 'catalog', 'staff', 'advanced'].includes(viewId)) {
        viewId = 'map';
      }
      currentView = viewId;
      ['map', 'orders', 'customers', 'dashboard', 'catalog', 'staff', 'advanced'].forEach(function (v) {
        const el = document.getElementById('view-' + v);
        if (el) el.classList.toggle('hidden', v !== viewId);
      });
      const advBtn = document.getElementById('nav-btn-advanced');
      if (advBtn) {
        advBtn.className = viewId === 'advanced'
          ? 'w-full px-3 py-2 text-xs justify-start rounded-xl font-semibold flex items-center bg-[#88f9c0] text-[#0b140e] shadow-md shadow-[#88f9c0]/15 cursor-pointer'
          : 'ay-btn-ghost w-full px-3 py-2 text-xs justify-start';
      }
      if (!isInitial) renderSidebarNav();

      if (viewId === 'map') renderFloorMap();
      if (viewId === 'orders') renderOrdersView();
      if (viewId === 'customers') renderCustomersView();
      if (viewId === 'dashboard') renderDashboardView();
      if (viewId === 'catalog') renderCatalogView();
      if (viewId === 'staff') renderStaffView();
      if (viewId === 'advanced') {
        renderAdvTabs();
        renderAdvancedTable();
      }
    }

    // =======================================================================
    // VIEW 1: SƠ ĐỒ BÀN & TIẾP ĐÓN
    // =======================================================================
    function quickTransition(hoaDonId, nextStatus) {
      return AnyenDB.withWriteLock(() => {
        const res = AnyenDB.transitionInvoiceStatus(hoaDonId, nextStatus);
        if (res.ok) {
          AnyenUI.showToast(`Đã chuyển đơn #${hoaDonId} sang "${nextStatus}"`);
          refreshAllActiveViews();
        } else {
          AnyenUI.showToast(res.error, 'error');
        }
      });
    }

    // =======================================================================
    // VIEW 5: THỰC ĐƠN & BÀN (ADMIN CATALOG)
    // =======================================================================
    function confirmResetDatabase() {
      AnyenUI.openConfirmDialog({
        title: 'Khôi phục dữ liệu mẫu ban đầu',
        message: 'Toàn bộ dữ liệu sẽ được đặt lại về trạng thái mẫu khởi đầu của An Yên. Tiếp tục?',
        okLabel: 'Khôi phục mặc định',
        onConfirm: function () {
          AnyenDB.resetDB();
          AnyenUI.showToast('Đã khôi phục dữ liệu mẫu An Yên');
          refreshAllActiveViews();
        }
      });
    }

    function exportDatabaseJson() {
      if (AnyenDB.getSessionContext().roleGroup !== 'ADMIN') return;
      const dataStr = JSON.stringify(AnyenDB.getDB(), null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `anyen-backup-${AnyenDB.formatDate(new Date())}.json`;
      a.click();
      URL.revokeObjectURL(url);
      AnyenUI.showToast('Đã tải file sao lưu JSON');
    }

    function refreshAllActiveViews() {
      if (currentView === 'map') renderFloorMap();
      if (currentView === 'orders') renderOrdersView();
      if (currentView === 'customers') renderCustomersView();
      if (currentView === 'dashboard') renderDashboardView();
      if (currentView === 'catalog') renderCatalogView();
      if (currentView === 'staff') renderStaffView();
      if (currentView === 'advanced') {
        renderAdvTabs();
        renderAdvancedTable();
      }
    }

    bootWorkspace();
    window.addEventListener('storage', event => {
      if (event.key === AnyenDB.SESSION_KEY || event.key === null) { closeInvoiceDrawer(); bootWorkspace(); }
      else if (event.key === AnyenDB.STORAGE_KEY) { bootWorkspace(); if (openDrawerHoaDonId) renderInvoiceDrawerBody(); }
    });

    AnyenUI.bindDialog('invoice-drawer', closeInvoiceDrawer);
    AnyenUI.bindDialog('new-booking-modal', closeNewBookingModal);
    AnyenUI.bindDialog('form-modal', closeFormModal);
