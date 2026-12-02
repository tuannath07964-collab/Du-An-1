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
        return r && AnyenDB.getRoleGroup(r.ten_vai_tro) !== 'CUSTOMER';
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

    function gateQuickLoginById(accountId) {
      const store = AnyenDB.getDB();
      const acc = (store.TAI_KHOAN || []).find(function (t) { return Number(t.id) === Number(accountId); });
      if (!acc) return;
      document.getElementById('gate-email').value = acc.email || '';
      document.getElementById('gate-password').value = acc.mat_khau_ma_hoa || '';
      const res = AnyenDB.login(acc.email, acc.mat_khau_ma_hoa);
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

    function handleGateLogin(event) {
      event.preventDefault();
      const fd = new FormData(event.target);
      const res = AnyenDB.login(fd.get('email'), fd.get('password'));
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

      if (ctx.roleGroup === 'CUSTOMER') {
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
    function renderFloorMap() {
      const today = AnyenDB.formatDate(new Date());
      const zones = AnyenDB.getVisibleRowsForTable('KHU_VUC');
      const tables = AnyenDB.getVisibleRowsForTable('BAN');
      const invoices = AnyenDB.getVisibleRowsForTable('HOA_DON');
      const customers = AnyenDB.getVisibleRowsForTable('KHACH_HANG');

      document.getElementById('floor-map-zones').innerHTML = zones.map(function (zone) {
        const zTables = tables.filter(function (t) { return Number(t.khu_vuc_id) === Number(zone.id); });
        return `
          <div class="ay-card rounded-2xl p-5 space-y-4">
            <div class="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 class="ay-serif text-lg text-[#f4d9a0]">${AnyenDB.escapeHtml(zone.ten_khu_vuc)}</h2>
                <p class="text-xs text-[#98a59b]">${AnyenDB.escapeHtml(zone.mo_ta || '')}</p>
              </div>
              <span class="ay-badge ${zone.con_phuc_vu ? 'ay-badge-mint' : 'ay-badge-rose'}">
                ${zone.con_phuc_vu ? 'Đang phục vụ' : 'Tạm ngưng'}
              </span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
              ${zTables.map(function (tb) {
                const tableActiveInvs = invoices.filter(function (h) {
                  return Number(h.ban_id) === Number(tb.id) && !['Đã thanh toán', 'Đã hủy'].includes(h.trang_thai);
                });
                const priority = { 'Đang phục vụ': 1, 'Đã xác nhận': 2, 'Chờ xác nhận': 3 };
                tableActiveInvs.sort(function (a, b) {
                  const aToday = a.ngay_dat === today ? 0 : 1;
                  const bToday = b.ngay_dat === today ? 0 : 1;
                  if (aToday !== bToday) return aToday - bToday;
                  const pa = priority[a.trang_thai] || 9;
                  const pb = priority[b.trang_thai] || 9;
                  if (pa !== pb) return pa - pb;
                  return String(a.ngay_dat + a.gio_den).localeCompare(String(b.ngay_dat + b.gio_den));
                });
                const activeInv = tableActiveInvs[0] || null;
                const extraCount = Math.max(0, tableActiveInvs.length - 1);

                return `
                  <div class="rounded-2xl bg-black/30 border border-white/10 hover:border-[#88f9c0]/45 p-4 flex flex-col justify-between gap-3 transition">
                    <div class="space-y-2">
                      <div class="flex items-center justify-between">
                        <span class="ay-serif text-xl font-bold text-[#f4efe5]">${AnyenDB.escapeHtml(tb.so_ban)}</span>
                        <span class="text-[11px] text-[#98a59b]">${tb.suc_chua} chỗ</span>
                      </div>
                      <div class="flex items-center justify-between gap-1 flex-wrap">
                        ${AnyenUI.getTableStatusBadge(tb.trang_thai)}
                        ${extraCount > 0 ? `<details class="text-xs"><summary class="cursor-pointer text-[#f4d9a0]">+${extraCount} lịch hẹn</summary>
                          ${tableActiveInvs.slice(1).map(h => `<button type="button" class="ay-btn-ghost w-full py-1" onclick="openInvoiceDrawer(${Number(h.id)})">#${Number(h.id)} · ${AnyenDB.escapeHtml(h.ngay_dat)} · ${AnyenDB.escapeHtml(String(h.gio_den).slice(0,5))}</button>`).join('')}
                        </details>` : ''}
                      </div>
                      ${activeInv ? `
                        <div class="text-xs text-[#c4cec6] pt-2 border-t border-white/5 space-y-0.5">
                          <div class="font-medium text-[#f4d9a0] truncate">${AnyenDB.escapeHtml(activeInv.ten_lien_he)}</div>
                          <div class="text-[11px] text-[#98a59b]">${activeInv.ngay_dat !== today ? AnyenDB.escapeHtml(activeInv.ngay_dat) + ' · ' : ''}${String(activeInv.gio_den).slice(0, 5)} · ${AnyenDB.formatCurrency(activeInv.tong_thanh_toan)}</div>
                        </div>
                      ` : '<div class="text-xs text-[#98a59b] pt-2">Sẵn sàng đón khách</div>'}
                    </div>

                    <div class="pt-1 space-y-1.5">
                      ${activeInv
                        ? `<button type="button" onclick="openInvoiceDrawer(${activeInv.id})" class="ay-btn-primary w-full py-2 text-xs">Mở đơn #${activeInv.id}</button>`
                        : `<button type="button" ${tb.trang_thai === 'Bảo trì' ? 'disabled' : `onclick="openNewBookingModal(${tb.id})"`} class="ay-btn-ghost w-full py-2 text-xs">${tb.trang_thai === 'Bảo trì' ? 'Đang bảo trì' : '+ Nhận khách vào bàn'}</button>`
                      }
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        `;
      }).join('');
    }

    // =======================================================================
    // VIEW 2: ĐƠN ĐẶT BÀN & HÓA ĐƠN
    // =======================================================================
    function renderOrdersView() {
      const invoices = AnyenDB.getVisibleRowsForTable('HOA_DON');
      const customers = AnyenDB.getVisibleRowsForTable('KHACH_HANG');
      const tables = AnyenDB.getVisibleRowsForTable('BAN');
      const zones = AnyenDB.getVisibleRowsForTable('KHU_VUC');
      const detailsAll = AnyenDB.getVisibleRowsForTable('CHI_TIET_HOA_DON');
      const today = AnyenDB.formatDate(new Date());
      const query = (document.getElementById('orders-search').value || '').toLowerCase().trim();

      const filterItems = [
        { id: 'ALL', label: 'Tất cả', count: invoices.length },
        { id: 'TODAY', label: 'Hôm nay', count: invoices.filter(function (h) { return h.ngay_dat === today; }).length }
      ].concat(AnyenDB.INVOICE_STATUSES.map(function (st) {
        return {
          id: st,
          label: st,
          count: invoices.filter(function (h) { return h.trang_thai === st; }).length
        };
      }));

      document.getElementById('orders-status-pills').innerHTML = filterItems.map(function (item) {
        const active = ordersStatusFilter === item.id;
        return `
          <button type="button" onclick="ordersStatusFilter='${item.id}'; renderOrdersView();"
                  class="px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer border ${
                    active ? 'bg-[#88f9c0] text-[#0b140e] border-[#88f9c0] font-semibold' : 'bg-white/[0.03] text-[#98a59b] border-white/10 hover:text-white'
                  }">
            ${item.label} (${item.count})
          </button>
        `;
      }).join('');

      const filtered = invoices.filter(function (hd) {
        if (ordersStatusFilter === 'TODAY' && hd.ngay_dat !== today) return false;
        if (ordersStatusFilter !== 'ALL' && ordersStatusFilter !== 'TODAY' && hd.trang_thai !== ordersStatusFilter) return false;
        if (!query) return true;
        const tb = tables.find(function (b) { return Number(b.id) === Number(hd.ban_id); });
        return `${hd.id} ${hd.ma_dat_ban} ${hd.ten_lien_he} ${hd.sdt_lien_he} ${tb ? tb.so_ban : ''} ${hd.ngay_dat}`.toLowerCase().includes(query);
      }).slice().sort(function (a, b) { return Number(b.id) - Number(a.id); });

      const grid = document.getElementById('orders-list-grid');
      if (filtered.length === 0) {
        grid.innerHTML = '<div class="md:col-span-2 ay-card rounded-2xl p-10 text-center text-sm text-[#98a59b]">Không có đơn phù hợp bộ lọc.</div>';
        return;
      }

      grid.innerHTML = filtered.map(function (hd) {
        const tb = tables.find(function (b) { return Number(b.id) === Number(hd.ban_id); });
        const zone = tb ? zones.find(function (z) { return Number(z.id) === Number(tb.khu_vuc_id); }) : null;
        const details = detailsAll.filter(function (c) { return Number(c.hoa_don_id) === Number(hd.id); });
        const isLocked = hd.trang_thai === 'Đã thanh toán' || hd.trang_thai === 'Đã hủy';

        let quickNextBtn = '';
        if (hd.trang_thai === 'Chờ xác nhận') {
          quickNextBtn = `<button type="button" onclick="quickTransition(${hd.id}, 'Đã xác nhận')" class="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/35 text-xs font-semibold cursor-pointer">Xác nhận giữ bàn</button>`;
        } else if (hd.trang_thai === 'Đã xác nhận') {
          quickNextBtn = `<button type="button" onclick="quickTransition(${hd.id}, 'Đang phục vụ')" class="px-3 py-1.5 rounded-xl bg-[#88f9c0]/15 hover:bg-[#88f9c0]/25 text-[#88f9c0] border border-[#88f9c0]/35 text-xs font-semibold cursor-pointer">Khách vào bàn</button>`;
        }

        return `
          <article class="ay-card rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#88f9c0]/40 transition">
            <div class="space-y-3">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <div class="flex items-center gap-2">
                    <span class="ay-note text-xs px-2.5 py-0.5 rounded-md bg-white/10 text-[#f4d9a0] font-semibold">Đơn #${hd.id}</span>
                    ${AnyenUI.getInvoiceStatusBadge(hd.trang_thai)}
                  </div>
                  <h3 class="ay-serif text-lg text-[#f4efe5] mt-1.5">${AnyenDB.escapeHtml(hd.ten_lien_he)}</h3>
                  <div class="text-xs text-[#98a59b]">${hd.sdt_lien_he ? AnyenDB.escapeHtml(hd.sdt_lien_he) + ' · ' : ''}${hd.so_nguoi} khách</div>
                </div>
                <div class="text-right">
                  <div class="text-[11px] text-[#98a59b]">Tổng cộng</div>
                  <div class="ay-note text-lg font-bold text-[#88f9c0]">${AnyenDB.formatCurrency(hd.tong_thanh_toan)}</div>
                </div>
              </div>

              <div class="rounded-xl bg-black/25 border border-white/5 px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 flex-wrap">
                <span class="text-[#f4d9a0]">Bàn ${tb ? AnyenDB.escapeHtml(tb.so_ban) : '?'} ${zone ? `(${AnyenDB.escapeHtml(zone.ten_khu_vuc)})` : ''}</span>
                <span class="text-[#98a59b]">${AnyenDB.escapeHtml(hd.ngay_dat)} · ${AnyenDB.escapeHtml(String(hd.gio_den).slice(0, 5))}</span>
              </div>
            </div>

            <div class="pt-3 border-t border-white/10 flex items-center justify-between gap-2 flex-wrap">
              <span class="text-xs text-[#98a59b]">${details.length} món đã gọi</span>
              <div class="flex items-center gap-2">
                ${quickNextBtn}
                <button type="button" onclick="openInvoiceDrawer(${hd.id})" class="${isLocked ? 'ay-btn-ghost' : 'ay-btn-primary'} px-4 py-1.5 text-xs">
                  ${isLocked ? 'Xem chi tiết (Chỉ đọc)' : (hd.trang_thai === 'Đang phục vụ' ? 'Thu tiền / Gọi món →' : 'Mở xử lý đơn →')}
                </button>
              </div>
            </div>
          </article>
        `;
      }).join('');
    }

    // =======================================================================
    // ANTI-X2 ORDER DRAWER (READ-ONLY FIRST + STAGED ADD + HARD LOCK WHEN PAID)
    // =======================================================================
    function openInvoiceDrawer(hoaDonId) {
      openDrawerHoaDonId = Number(hoaDonId);
      drawerMode = 'VIEW';
      stagedAddCart = {};
      const drawer = document.getElementById('invoice-drawer');
      drawer.classList.remove('hidden');
      drawer.classList.add('flex');
      renderInvoiceDrawerBody();
    }

    function closeInvoiceDrawer() {
      openDrawerHoaDonId = null;
      drawerMode = 'VIEW';
      stagedAddCart = {};
      const drawer = document.getElementById('invoice-drawer');
      drawer.classList.add('hidden');
      drawer.classList.remove('flex');
    }

    function setDrawerMode(mode) {
      drawerMode = mode;
      if (mode !== 'ADD_STAGED') stagedAddCart = {};
      renderInvoiceDrawerBody();
    }

    function stageDishDelta(monAnId, delta) {
      const next = Math.max(0, (stagedAddCart[monAnId] || 0) + delta);
      if (next === 0) delete stagedAddCart[monAnId];
      else stagedAddCart[monAnId] = next;
      renderInvoiceDrawerBody();
    }

    function commitStagedDishes() {
      const ids = Object.keys(stagedAddCart);
      if (ids.length === 0) {
        AnyenUI.showToast('Bạn chưa chọn món mới nào để thêm.', 'warn');
        return;
      }
      for (let i = 0; i < ids.length; i++) {
        const res = AnyenDB.addOrUpdateOrderItem(openDrawerHoaDonId, Number(ids[i]), stagedAddCart[ids[i]]);
        if (!res.ok) {
          AnyenUI.showToast(res.error, 'error');
          return;
        }
      }
      const count = ids.reduce(function (s, id) { return s + stagedAddCart[id]; }, 0);
      stagedAddCart = {};
      drawerMode = 'VIEW';
      AnyenUI.showToast(`Đã xác nhận thêm ${count} phần món mới vào đơn #${openDrawerHoaDonId}`);
      renderInvoiceDrawerBody();
      refreshAllActiveViews();
    }

    function lookupDishName(monAnId) {
      const store = AnyenDB.getDB();
      const mon = (store.MON_AN || []).find(function (m) { return Number(m.id) === Number(monAnId); });
      return mon ? mon.ten_mon : `Món #${monAnId}`;
    }

    function confirmAdjustExistingDish(monAnId, delta) {
      const dishName = lookupDishName(monAnId);
      const actionLabel = delta < 0 ? 'giảm 1 phần' : 'tăng 1 phần';
      AnyenUI.openConfirmDialog({
        title: 'Xác nhận điều chỉnh món đã gọi',
        message: `Bạn có chắc muốn ${actionLabel} món "${dishName}" trong đơn #${openDrawerHoaDonId}?`,
        okLabel: 'Xác nhận điều chỉnh',
        danger: delta < 0,
        onConfirm: function () {
          const res = AnyenDB.addOrUpdateOrderItem(openDrawerHoaDonId, monAnId, delta);
          if (!res.ok) {
            AnyenUI.showToast(res.error, 'error');
            return;
          }
          AnyenUI.showToast(`Đã cập nhật món "${dishName}"`);
          renderInvoiceDrawerBody();
          refreshAllActiveViews();
        }
      });
    }

    function confirmRemoveExistingDish(monAnId) {
      const dishName = lookupDishName(monAnId);
      AnyenUI.openConfirmDialog({
        title: 'Hủy món khỏi đơn',
        message: `Xóa hoàn toàn món "${dishName}" khỏi đơn #${openDrawerHoaDonId}?`,
        okLabel: 'Xóa món này',
        onConfirm: function () {
          const res = AnyenDB.addOrUpdateOrderItem(openDrawerHoaDonId, monAnId, 0, 0);
          if (!res.ok) {
            AnyenUI.showToast(res.error, 'error');
            return;
          }
          AnyenUI.showToast(`Đã xóa món "${dishName}" khỏi đơn`);
          renderInvoiceDrawerBody();
          refreshAllActiveViews();
        }
      });
    }

    function renderInvoiceDrawerBody() {
      if (!openDrawerHoaDonId) return;
      const bodyEl = document.getElementById('drawer-invoice-body');
      const prevBodyScroll = bodyEl ? bodyEl.scrollTop : 0;
      const prevStagedGrid = document.getElementById('staged-dishes-grid');
      const prevGridScroll = prevStagedGrid ? prevStagedGrid.scrollTop : 0;
      const store = AnyenDB.getDB();
      const hd = (store.HOA_DON || []).find(function (h) { return Number(h.id) === openDrawerHoaDonId; });
      if (!hd) { closeInvoiceDrawer(); return; }

      const tb = (store.BAN || []).find(function (b) { return Number(b.id) === Number(hd.ban_id); });
      const nv = hd.nhan_vien_id ? (store.NHAN_VIEN || []).find(function (n) { return Number(n.id) === Number(hd.nhan_vien_id); }) : null;
      const details = (store.CHI_TIET_HOA_DON || []).filter(function (c) { return Number(c.hoa_don_id) === Number(hd.id); });
      const history = (store.LICH_SU_HOA_DON || []).filter(function (l) { return Number(l.hoa_don_id) === Number(hd.id); });
      const dishes = (store.MON_AN || []).filter(function (m) { return Boolean(m.con_phuc_vu); });

      const isPaid = hd.trang_thai === 'Đã thanh toán';
      const isCancelled = hd.trang_thai === 'Đã hủy';
      const isLocked = isPaid || isCancelled;
      const canAddOrModifyDishes = hd.trang_thai === 'Đã xác nhận' || hd.trang_thai === 'Đang phục vụ';

      document.getElementById('drawer-invoice-badge').textContent = `Đơn #${hd.id} · ${hd.ma_dat_ban} · ${hd.ngay_dat} lúc ${String(hd.gio_den).slice(0, 5)} · ${hd.so_nguoi} khách`;
      document.getElementById('drawer-invoice-title').textContent = `${hd.ten_lien_he} — Bàn ${tb ? tb.so_ban : '?'}`;

      // Stepper indicator
      const steps = ['Chờ xác nhận', 'Đang phục vụ', 'Đã thanh toán'];

      // Next-step action buttons ONLY (zero confusing backward/random status buttons)
      let nextActionsHtml = '';
      if (hd.trang_thai === 'Chờ xác nhận') {
        nextActionsHtml = `
          <button type="button" onclick="drawerTransitionWithConfirm('Đã xác nhận')" class="ay-btn-primary px-4 py-2 text-xs">Xác nhận giữ bàn →</button>
          <button type="button" onclick="drawerCancelOrder()" class="px-3.5 py-2 rounded-xl text-xs bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 border border-rose-500/40 cursor-pointer">Hủy đơn</button>
        `;
      } else if (hd.trang_thai === 'Đã xác nhận') {
        nextActionsHtml = `
          <button type="button" onclick="drawerTransitionWithConfirm('Đang phục vụ')" class="ay-btn-primary px-4 py-2 text-xs">Khách đã vào bàn →</button>
          <button type="button" onclick="drawerCancelOrder()" class="px-3.5 py-2 rounded-xl text-xs bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 border border-rose-500/40 cursor-pointer">Hủy đơn</button>
        `;
      } else if (hd.trang_thai === 'Đang phục vụ') {
        nextActionsHtml = `
          <button type="button" onclick="drawerCheckoutOrder()" class="ay-btn-primary px-4 py-2 text-xs">Thanh toán &amp; Chốt đơn (${AnyenDB.formatCurrency(hd.tong_thanh_toan)}) →</button>
        `;
      }

      // Staged Add Panel calculation
      const stagedIds = Object.keys(stagedAddCart);
      let stagedTotal = 0;
      let stagedQtySum = 0;
      const stagedRowsHtml = stagedIds.map(function (id) {
        const mon = (store.MON_AN || []).find(function (m) { return Number(m.id) === Number(id); });
        if (!mon) return '';
        const q = stagedAddCart[id];
        const amt = (Number(mon.gia) || 0) * q;
        stagedTotal += amt;
        stagedQtySum += q;
        return `
          <div class="flex items-center justify-between gap-2 py-1.5 text-xs">
            <span class="text-[#f4efe5] truncate">${AnyenDB.escapeHtml(mon.ten_mon)}</span>
            <div class="flex items-center gap-2 shrink-0">
              <button type="button" onclick="stageDishDelta(${mon.id}, -1)" class="w-6 h-6 rounded bg-white/10 hover:bg-white/20 cursor-pointer">-</button>
              <span class="font-bold text-[#88f9c0] w-4 text-center">${q}</span>
              <button type="button" onclick="stageDishDelta(${mon.id}, 1)" class="w-6 h-6 rounded bg-white/10 hover:bg-white/20 cursor-pointer">+</button>
              <span class="text-[#f4d9a0] w-20 text-right">${AnyenDB.formatCurrency(amt)}</span>
            </div>
          </div>
        `;
      }).join('');

      document.getElementById('drawer-invoice-body').innerHTML = `
        <!-- 1. Tiến trình xử lý & Khóa trạng thái -->
        <div class="ay-card rounded-2xl p-4 space-y-4">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2">
              <span class="text-xs text-[#98a59b]">Trạng thái:</span>
              ${AnyenUI.getInvoiceStatusBadge(hd.trang_thai)}
            </div>
            <div class="text-xs text-[#98a59b]">Phụ trách: <strong class="text-[#f4efe5]">${nv ? AnyenDB.escapeHtml(nv.ho_ten) : 'Chưa gán'}</strong></div>
          </div>

          <!-- Progress Stepper -->
          ${!isCancelled ? `
            <div class="invoice-steps">
              ${steps.map(function (st, idx) {
                const current = st === hd.trang_thai;
                return `
                  <div class="invoice-step ${current ? AnyenUI.statusClass(st) : ''}" ${current ? 'aria-current="step"' : ''}>
                    ${idx + 1}. ${st}
                  </div>
                `;
              }).join('')}
            </div>
          ` : ''}

          ${isLocked ? `
            <div class="ay-note rounded-xl bg-emerald-950/35 border border-emerald-500/30 px-3.5 py-2.5 flex items-center gap-2 text-xs text-emerald-200">
              ${AnyenUI.icon('lock', 'w-4 h-4 shrink-0')}
              <span>${isPaid ? 'Hóa đơn đã thanh toán &amp; chốt sổ — Đã khóa chỉnh sửa để tránh tính trùng tiền.' : 'Đơn đã hủy — Chỉ xem lại thông tin.'}</span>
            </div>
          ` : `
            <div class="grid gap-3 pt-1">
              <div>
                <label class="block text-[11px] text-[#98a59b] mb-1">Hình thức thanh toán</label>
                <select id="drawer-payment-select" onchange="drawerUpdatePayment(this.value)" class="ay-select text-xs py-2">
                  ${AnyenDB.PAYMENT_METHODS.map(function (pm) {
                    return `<option value="${pm}" ${hd.phuong_thuc === pm ? 'selected' : ''}>${pm}</option>`;
                  }).join('')}
                </select>
              </div>
            </div>
            <div class="flex flex-wrap gap-2 pt-1">${nextActionsHtml}</div>
          `}
        </div>

        <!-- 2. CÁC MÓN ĐANG GỌI (Mặc định CHỈ XEM - Không có nút + bên cạnh để tránh bấm nhầm x2!) -->
        <div class="ay-card rounded-2xl p-4 space-y-3">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 class="ay-serif text-base text-[#f4d9a0]">${isLocked ? 'Chi tiết món đã dùng' : 'Các món đang gọi'}</h3>
              <p class="ay-note text-[11px] text-[#98a59b]">${isLocked ? 'Danh sách đã chốt khi thanh toán' : 'Chế độ xem an toàn — không tự cộng thêm khi kiểm tra món'}</p>
            </div>
            ${canAddOrModifyDishes ? `
              <div class="flex items-center gap-1.5">
                <button type="button" onclick="setDrawerMode(drawerMode === 'EDIT_EXISTING' ? 'VIEW' : 'EDIT_EXISTING')"
                        class="ay-btn-ghost px-2.5 py-1.5 text-[11px] ${drawerMode === 'EDIT_EXISTING' ? 'border-amber-400 text-amber-200' : ''}">
                  ${drawerMode === 'EDIT_EXISTING' ? 'Xong điều chỉnh' : 'Điều chỉnh món'}
                </button>
                <button type="button" onclick="setDrawerMode(drawerMode === 'ADD_STAGED' ? 'VIEW' : 'ADD_STAGED')"
                        class="ay-btn-primary px-3 py-1.5 text-[11px]">
                  ${drawerMode === 'ADD_STAGED' ? 'Đóng chọn món' : '+ Gọi thêm món'}
                </button>
              </div>
            ` : ''}
          </div>

          <!-- Safe Read-Only List (or explicit Edit Mode) -->
          <div class="rounded-xl bg-black/25 border border-white/5 divide-y divide-white/5">
            ${details.length === 0 ? '<div class="p-4 text-center text-xs text-[#98a59b]">Chưa có món nào trong đơn.</div>' : details.map(function (c) {
              const mon = (store.MON_AN || []).find(function (m) { return Number(m.id) === Number(c.mon_an_id); });
              const dishName = mon ? mon.ten_mon : `Món #${c.mon_an_id}`;
              return `
                <div class="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div class="min-w-0">
                    <div class="font-medium text-[#f4efe5] truncate">${AnyenDB.escapeHtml(dishName)}</div>
                    <div class="text-[11px] text-[#98a59b]">${AnyenDB.formatCurrency(c.don_gia)} / phần</div>
                  </div>
                  <div class="flex items-center gap-3 shrink-0">
                    ${drawerMode === 'EDIT_EXISTING' && canAddOrModifyDishes ? `
                      <div class="inline-flex items-center gap-1.5 bg-amber-950/30 border border-amber-500/30 rounded-lg px-1.5 py-0.5">
                        <button type="button" onclick="confirmAdjustExistingDish(${c.mon_an_id}, -1)" class="w-5 h-5 rounded bg-white/10 hover:bg-white/20 cursor-pointer">-</button>
                        <span class="font-bold text-amber-200 w-5 text-center">${c.so_luong}</span>
                        <button type="button" onclick="confirmAdjustExistingDish(${c.mon_an_id}, 1)" class="w-5 h-5 rounded bg-white/10 hover:bg-white/20 cursor-pointer">+</button>
                        <button type="button" onclick="confirmRemoveExistingDish(${c.mon_an_id})" class="text-rose-300 hover:text-rose-200 px-1 cursor-pointer" title="Xóa món">✕</button>
                      </div>
                    ` : `
                      <span class="px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-[#f4efe5] font-semibold">× ${c.so_luong}</span>
                    `}
                    <span class="font-semibold text-[#f4d9a0] w-24 text-right">${AnyenDB.formatCurrency(c.thanh_tien)}</span>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <!-- Staged Add-New-Dishes Panel (Separate from Existing Dishes!) -->
          ${drawerMode === 'ADD_STAGED' && canAddOrModifyDishes ? `
            <div class="rounded-2xl bg-[#88f9c0]/[0.06] border border-[#88f9c0]/35 p-4 space-y-3 ay-animate-in">
              <div class="flex items-center justify-between">
                <span class="ay-note text-xs font-semibold text-[#88f9c0]">Chọn món muốn gọi thêm cho bàn</span>
                <span class="ay-note text-[11px] text-[#98a59b]">Chưa cộng tiền cho tới khi bạn xác nhận</span>
              </div>

              <div id="staged-dishes-grid" class="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                ${dishes.map(function (m) {
                  const q = stagedAddCart[m.id] || 0;
                  return `
                    <div class="rounded-xl bg-black/35 border ${q > 0 ? 'border-[#88f9c0]/60' : 'border-white/10'} p-2.5 flex items-center justify-between gap-2 text-xs">
                      <div class="min-w-0">
                        <div class="text-[#f4efe5] font-medium truncate">${AnyenDB.escapeHtml(m.ten_mon)}</div>
                        <div class="text-[11px] text-[#f4d9a0]">${AnyenDB.formatCurrency(m.gia)}</div>
                      </div>
                      <button type="button" onclick="stageDishDelta(${m.id}, 1)" class="px-2.5 py-1 rounded-lg bg-[#88f9c0]/15 hover:bg-[#88f9c0]/30 text-[#88f9c0] font-semibold shrink-0 cursor-pointer">
                        ${q > 0 ? `+1 (${q})` : '+ Chọn'}
                      </button>
                    </div>
                  `;
                }).join('')}
              </div>

              ${stagedIds.length > 0 ? `
                <div class="rounded-xl bg-black/40 border border-white/10 p-3 space-y-2">
                  <div class="text-[11px] font-semibold text-[#f4d9a0]">Món sắp thêm (Chưa lưu):</div>
                  <div class="divide-y divide-white/5">${stagedRowsHtml}</div>
                  <div class="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                    <span class="text-xs text-[#98a59b]">Sẽ cộng thêm: <strong class="text-[#88f9c0]">+${AnyenDB.formatCurrency(stagedTotal)}</strong></span>
                    <button type="button" onclick="commitStagedDishes()" class="ay-btn-primary px-4 py-2 text-xs">
                      Xác nhận thêm ${stagedQtySum} phần vào đơn ✓
                    </button>
                  </div>
                </div>
              ` : ''}
            </div>
          ` : ''}

          <!-- Financial Totals -->
          <div class="pt-2 space-y-1.5 text-xs">
            <div class="flex justify-between text-[#98a59b]">
              <span>Tạm tính các món</span>
              <span class="text-[#f4efe5]">${AnyenDB.formatCurrency(hd.tong_tien_goc)}</span>
            </div>
            <div class="flex justify-between text-[#98a59b]">
              <span>Giảm giá ${hd.ma_voucher ? `(${AnyenDB.escapeHtml(hd.ma_voucher)})` : ''}</span>
              <span class="text-[#88f9c0]">-${AnyenDB.formatCurrency(hd.tien_giam)}</span>
            </div>
            <div class="flex justify-between text-sm font-bold pt-2 border-t border-white/10">
              <span class="ay-note text-[#f4d9a0]">Tổng thanh toán</span>
              <span class="ay-note text-[#88f9c0] text-lg">${AnyenDB.formatCurrency(hd.tong_thanh_toan)}</span>
            </div>
          </div>
        </div>

        <!-- 3. Nhật ký xử lý đơn -->
        <div class="ay-card rounded-2xl p-4 space-y-2.5">
          <h3 class="ay-serif text-base text-[#f4d9a0]">Nhật ký phục vụ</h3>
          <div class="space-y-1.5">
            ${history.slice().reverse().map(function (l) {
              return `
                <div class="rounded-xl bg-black/25 border border-white/5 px-3 py-2 text-xs flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <span class="text-[#98a59b]">${l.trang_thai_cu ? AnyenDB.escapeHtml(l.trang_thai_cu) + ' → ' : ''}</span>
                    ${AnyenUI.getInvoiceStatusBadge(l.trang_thai_moi)}
                    <span class="text-[11px] text-[#98a59b] ml-1.5">· ${AnyenDB.escapeHtml(AnyenDB.getActorDisplayName(l.nguoi_thuc_hien_id))}</span>
                  </div>
                  <span class="text-[11px] text-[#98a59b]">${AnyenDB.escapeHtml(l.thoi_gian)}</span>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
      if (bodyEl) bodyEl.scrollTop = prevBodyScroll;
      const newStagedGrid = document.getElementById('staged-dishes-grid');
      if (newStagedGrid) newStagedGrid.scrollTop = prevGridScroll;
    }

    function drawerTransitionWithConfirm(nextStatus) {
      const res = AnyenDB.transitionInvoiceStatus(openDrawerHoaDonId, nextStatus);
      if (res.ok) {
        AnyenUI.showToast(`Đã chuyển đơn #${openDrawerHoaDonId} sang "${nextStatus}"`);
        renderInvoiceDrawerBody();
        refreshAllActiveViews();
      } else {
        AnyenUI.showToast(res.error, 'error');
      }
    }

    function drawerCheckoutOrder() {
      const stagedCount = Object.keys(stagedAddCart).reduce(function (s, id) {
        return s + (Number(stagedAddCart[id]) || 0);
      }, 0);
      if (stagedCount > 0) {
        AnyenUI.showToast(`Bạn đang chọn dở ${stagedCount} phần món chưa bấm "Xác nhận thêm". Vui lòng xác nhận hoặc đóng chọn món trước khi thanh toán.`, 'warn');
        return;
      }
      const store = AnyenDB.getDB();
      const hd = (store.HOA_DON || []).find(function (h) { return Number(h.id) === openDrawerHoaDonId; });
      if (!hd) return;
      const pmEl = document.getElementById('drawer-payment-select');
      const pm = pmEl ? pmEl.value : hd.phuong_thuc;
      if (!pm || pm === 'Chưa chọn') {
        AnyenUI.showToast('Vui lòng chọn Hình thức thanh toán trước khi chốt đơn.', 'warn');
        return;
      }
      AnyenUI.openConfirmDialog({
        title: `Xác nhận thanh toán đơn #${hd.id}`,
        message: `Thu ${AnyenDB.formatCurrency(hd.tong_thanh_toan)} qua ${pm}. Sau khi thanh toán, hóa đơn sẽ khóa chỉnh sửa và cộng điểm tích lũy cho khách.`,
        okLabel: 'Hoàn tất thanh toán',
        danger: false,
        onConfirm: function () {
          const payRes = AnyenDB.transitionInvoiceStatus(hd.id, 'Đã thanh toán', { phuong_thuc: pm });
          if (!payRes.ok) {
            AnyenUI.showToast(payRes.error, 'error');
            return;
          }
          AnyenUI.showToast(`Đã thanh toán thành công đơn #${hd.id}`);
          drawerMode = 'VIEW';
          stagedAddCart = {};
          renderInvoiceDrawerBody();
          refreshAllActiveViews();
        }
      });
    }

    function drawerCancelOrder() {
      AnyenUI.openConfirmDialog({
        title: `Hủy đơn đặt bàn #${openDrawerHoaDonId}`,
        message: 'Bàn gắn với đơn này sẽ được giải phóng về trạng thái Trống. Bạn chắc chắn muốn hủy?',
        okLabel: 'Xác nhận hủy đơn',
        onConfirm: function () {
          const cancelRes = AnyenDB.transitionInvoiceStatus(openDrawerHoaDonId, 'Đã hủy');
          if (!cancelRes.ok) {
            AnyenUI.showToast(cancelRes.error, 'error');
            return;
          }
          AnyenUI.showToast(`Đã hủy đơn #${openDrawerHoaDonId}`);
          renderInvoiceDrawerBody();
          refreshAllActiveViews();
        }
      });
    }

    function drawerUpdatePayment(method) {
      const store = AnyenDB.getDB();
      const hd = (store.HOA_DON || []).find(function (h) { return Number(h.id) === openDrawerHoaDonId; });
      if (!hd || hd.trang_thai === 'Đã thanh toán' || hd.trang_thai === 'Đã hủy') return;
      hd.phuong_thuc = method;
      hd.ngay_cap_nhat = AnyenDB.formatDatetime(new Date());
      AnyenDB.saveDB();
      AnyenUI.showToast(`Đã chọn hình thức: ${method}`);
      refreshAllActiveViews();
    }

    // =======================================================================
    // VIEW 3: KHÁCH HÀNG
    // =======================================================================
    function renderCustomersView() {
      const q = (document.getElementById('cust-search').value || '').toLowerCase().trim();
      const customers = AnyenDB.getVisibleRowsForTable('KHACH_HANG').filter(function (c) {
        if (!q) return true;
        return `${c.ho_ten} ${c.so_dien_thoai || ''}`.toLowerCase().includes(q);
      });
      const invoices = AnyenDB.getVisibleRowsForTable('HOA_DON');

      document.getElementById('customers-grid').innerHTML = customers.map(function (c) {
        const tier = AnyenDB.getCustomerTier(c.diem_tich_luy);
        const visits = invoices.filter(function (h) { return Number(h.khach_hang_id) === Number(c.id); }).length;
        return `
          <div class="ay-card rounded-2xl p-4 space-y-3">
            <div class="flex items-start justify-between gap-2">
              <div>
                <h3 class="ay-serif text-lg text-[#f4efe5]">${AnyenDB.escapeHtml(c.ho_ten)}</h3>
                <div class="text-xs text-[#98a59b]">SĐT: ${AnyenDB.escapeHtml(c.so_dien_thoai || 'Chưa có')}</div>
              </div>
              <span class="ay-badge ${tier.cls}">${tier.name}</span>
            </div>
            <div class="rounded-xl bg-black/25 border border-white/5 px-3 py-2 flex items-center justify-between text-xs">
              <span>Điểm thưởng: <strong class="text-[#88f9c0]">${Number(c.diem_tich_luy) || 0}</strong></span>
              <span class="text-[#98a59b]">${visits} lần đặt bàn</span>
            </div>
            ${c.tai_khoan_id ? `<label class="block text-xs">Đổi điểm lấy ưu đãi
              <select class="ay-select" id="exchange-${c.id}">
                ${Object.values(AnyenDB.VOUCHERS).map(v => `<option value="${v.code}" ${c.diem_tich_luy < v.points ? 'disabled' : ''}>${v.label} · ${v.points} điểm</option>`).join('')}
              </select></label>
              <button type="button" class="ay-btn-gold w-full" onclick="exchangeForMember(${c.id})">Đổi vào ví hội viên</button>` : ''}
            <button type="button" onclick="openFriendlyCustomerModal(${c.id})" class="ay-btn-ghost w-full py-1.5 text-xs">
              Cập nhật thông tin
            </button>
          </div>
        `;
      }).join('') || '<div class="md:col-span-3 ay-card rounded-2xl p-8 text-center text-xs text-[#98a59b]">Không tìm thấy khách hàng.</div>';
    }

    function exchangeForMember(id) {
      const code = document.getElementById('exchange-' + id).value;
      const result = AnyenDB.exchangeVoucher(id, code);
      AnyenUI.showToast(result.ok ? 'Đã đổi điểm và thêm ưu đãi vào ví hội viên.' : result.error, result.ok ? 'success' : 'warn');
      refreshAllActiveViews();
    }

    function openFriendlyCustomerModal(id) {
      openEntityModal('KHACH_HANG', id);
    }

    // =======================================================================
    // VIEW 4: TỔNG QUAN DOANH THU (ADMIN)
    // =======================================================================
    function renderDashboardView() {
      const today = AnyenDB.formatDate(new Date());
      const invoices = AnyenDB.getVisibleRowsForTable('HOA_DON');
      const tables = AnyenDB.getVisibleRowsForTable('BAN');
      const customers = AnyenDB.getVisibleRowsForTable('KHACH_HANG');

      const todayInvoices = invoices.filter(function (h) { return h.ngay_dat === today; });
      const pendingTodayCount = todayInvoices.filter(function (h) { return h.trang_thai === 'Chờ xác nhận'; }).length;
      const busyTableIds = new Set(todayInvoices.filter(function (h) { return h.trang_thai === 'Đang phục vụ'; }).map(function (h) { return Number(h.ban_id); }));
      const reservedTableIds = new Set(todayInvoices.filter(function (h) { return h.trang_thai === 'Đã xác nhận' && !busyTableIds.has(Number(h.ban_id)); }).map(function (h) { return Number(h.ban_id); }));
      const busyTables = busyTableIds.size;
      const reservedTables = reservedTableIds.size;

      const todayPaidRev = invoices.filter(function (h) {
        return h.trang_thai === 'Đã thanh toán' && String(h.ngay_thanh_toan || '').slice(0, 10) === today;
      })
        .reduce(function (s, h) { return s + (Number(h.tong_thanh_toan) || 0); }, 0);
      const todayActiveRev = todayInvoices.filter(function (h) { return h.trang_thai === 'Đang phục vụ' || h.trang_thai === 'Đã xác nhận'; })
        .reduce(function (s, h) { return s + (Number(h.tong_thanh_toan) || 0); }, 0);
      const allTimePaidRev = invoices.filter(function (h) { return h.trang_thai === 'Đã thanh toán'; })
        .reduce(function (s, h) { return s + (Number(h.tong_thanh_toan) || 0); }, 0);
      const totalPoints = customers.reduce(function (s, c) { return s + (Number(c.diem_tich_luy) || 0); }, 0);

      document.getElementById('kpi-cards-grid').innerHTML = `
        <div class="ay-card-mint rounded-2xl p-4 sm:p-5 space-y-1">
          <div class="text-[11px] uppercase tracking-wider text-[#98a59b]">Doanh thu hôm nay</div>
          <div class="ay-serif text-2xl font-bold text-[#88f9c0]">${AnyenDB.formatCurrency(todayPaidRev)}</div>
          <div class="text-[11px] text-[#f4d9a0]">Đã thu ${AnyenDB.formatCurrency(todayPaidRev)} · Đang mở ${AnyenDB.formatCurrency(todayActiveRev)}</div>
        </div>
        <div class="ay-card rounded-2xl p-4 sm:p-5 space-y-1">
          <div class="text-[11px] uppercase tracking-wider text-[#98a59b]">Lượt đặt hôm nay</div>
          <div class="ay-serif text-2xl font-bold text-[#f4efe5]">${todayInvoices.length} <span class="text-sm font-normal text-[#98a59b]">đơn</span></div>
          <div class="text-[11px] ${pendingTodayCount > 0 ? 'text-amber-300' : 'text-[#88f9c0]'}">${pendingTodayCount} đơn chờ xác nhận · Tổng lũy kế thu ${AnyenDB.formatCurrency(allTimePaidRev)}</div>
        </div>
        <div class="ay-card rounded-2xl p-4 sm:p-5 space-y-1">
          <div class="text-[11px] uppercase tracking-wider text-[#98a59b]">Công suất bàn hôm nay</div>
          <div class="ay-serif text-2xl font-bold text-[#f4efe5]">${busyTables + reservedTables} / ${tables.length}</div>
          <div class="text-[11px] text-[#98a59b]">${busyTables} đang phục vụ · ${reservedTables} đã đặt hôm nay</div>
        </div>
        <div class="ay-card rounded-2xl p-4 sm:p-5 space-y-1">
          <div class="text-[11px] uppercase tracking-wider text-[#98a59b]">Hội viên thân thiết</div>
          <div class="ay-serif text-2xl font-bold text-[#f4d9a0]">${customers.length} <span class="text-sm font-normal text-[#98a59b]">khách</span></div>
          <div class="ay-note text-[11px] text-[#88f9c0]">Tổng tích lũy ${totalPoints.toLocaleString('vi-VN')} điểm</div>
        </div>
      `;

      const zones = AnyenDB.getVisibleRowsForTable('KHU_VUC');
      const revGroups = [
        { label: 'Đã thanh toán (hôm nay)', amount: todayPaidRev, barCls: 'bg-emerald-400' },
        {
          label: 'Đang phục vụ (hôm nay)',
          amount: todayInvoices.filter(function (h) { return h.trang_thai === 'Đang phục vụ'; }).reduce(function (s, h) { return s + (Number(h.tong_thanh_toan) || 0); }, 0),
          barCls: 'bg-[#88f9c0]'
        },
        {
          label: 'Đã xác nhận (đặt trước hôm nay)',
          amount: todayInvoices.filter(function (h) { return h.trang_thai === 'Đã xác nhận'; }).reduce(function (s, h) { return s + (Number(h.tong_thanh_toan) || 0); }, 0),
          barCls: 'bg-amber-400'
        },
        {
          label: 'Chờ xác nhận (hôm nay)',
          amount: todayInvoices.filter(function (h) { return h.trang_thai === 'Chờ xác nhận'; }).reduce(function (s, h) { return s + (Number(h.tong_thanh_toan) || 0); }, 0),
          barCls: 'bg-violet-400'
        }
      ];
      const maxRev = Math.max.apply(null, revGroups.map(function (g) { return g.amount; }).concat([1]));

      document.getElementById('dash-charts-grid').innerHTML = `
        <div class="ay-card rounded-2xl p-5 space-y-4">
          <div class="flex items-center justify-between border-b border-white/10 pb-2.5">
            <h2 class="ay-serif text-base text-[#f4d9a0]">Cơ cấu doanh thu hôm nay theo trạng thái</h2>
            <span class="ay-note text-[11px] text-[#98a59b]">Đơn vị: VNĐ</span>
          </div>
          <div class="space-y-3">
            ${revGroups.map(function (g) {
              const pct = Math.round((g.amount / maxRev) * 100);
              return `
                <div class="space-y-1">
                  <div class="flex items-center justify-between text-xs">
                    <span class="text-[#c4cec6]">${g.label}</span>
                    <span class="ay-note font-semibold text-[#f4efe5]">${AnyenDB.formatCurrency(g.amount)}</span>
                  </div>
                  <div class="h-2 rounded-full bg-white/5 overflow-hidden">
                    <div class="h-full rounded-full ${g.barCls}" style="width:${pct}%"></div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="ay-card rounded-2xl p-5 space-y-4">
          <div class="flex items-center justify-between border-b border-white/10 pb-2.5">
            <h2 class="ay-serif text-base text-[#f4d9a0]">Công suất bàn hôm nay theo khu vực</h2>
            <span class="ay-note text-[11px] text-[#98a59b]">Tổng ${tables.length} bàn</span>
          </div>
          <div class="space-y-3">
            ${zones.map(function (z) {
              const zTables = tables.filter(function (t) { return Number(t.khu_vuc_id) === Number(z.id); });
              const zBusy = zTables.filter(function (t) { return busyTableIds.has(Number(t.id)) || reservedTableIds.has(Number(t.id)); }).length;
              const pct = zTables.length ? Math.round((zBusy / zTables.length) * 100) : 0;
              return `
                <div class="space-y-1">
                  <div class="flex items-center justify-between text-xs">
                    <span class="text-[#c4cec6]">${AnyenDB.escapeHtml(z.ten_khu_vuc)}</span>
                    <span class="ay-note font-semibold text-[#88f9c0]">${zBusy}/${zTables.length} bàn (${pct}%)</span>
                  </div>
                  <div class="h-2 rounded-full bg-white/5 overflow-hidden">
                    <div class="h-full rounded-full bg-gradient-to-r from-[#88f9c0] to-[#f4d9a0]" style="width:${pct}%"></div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;

      const activeList = invoices
        .filter(function (h) { return ['Chờ xác nhận', 'Đã xác nhận', 'Đang phục vụ'].includes(h.trang_thai); })
        .slice()
        .sort(function (a, b) { return Number(b.id) - Number(a.id); })
        .slice(0, 6);

      document.getElementById('dash-active-orders').innerHTML = activeList.length === 0
        ? '<div class="rounded-xl bg-black/25 border border-white/5 p-6 text-center text-xs text-[#98a59b]">Hiện không có đơn chờ tiếp nhận hoặc đang phục vụ.</div>'
        : activeList.map(function (hd) {
          const tb = tables.find(function (b) { return Number(b.id) === Number(hd.ban_id); });
          return `
            <div class="rounded-xl bg-black/25 border border-white/10 hover:border-[#88f9c0]/40 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition">
              <div class="space-y-1 min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-xs text-[#f4d9a0] font-semibold">Đơn #${hd.id}</span>
                  <span class="text-sm font-semibold text-[#f4efe5] truncate">${AnyenDB.escapeHtml(hd.ten_lien_he)}</span>
                  ${AnyenUI.getInvoiceStatusBadge(hd.trang_thai)}
                </div>
                <div class="text-xs text-[#98a59b]">
                  Bàn <strong class="text-[#88f9c0]">${tb ? AnyenDB.escapeHtml(tb.so_ban) : '?'}</strong> · ${AnyenDB.escapeHtml(hd.ngay_dat)} ${AnyenDB.escapeHtml(String(hd.gio_den).slice(0, 5))} · <span class="text-[#f4d9a0]">${AnyenDB.formatCurrency(hd.tong_thanh_toan)}</span>
                </div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                ${hd.trang_thai === 'Chờ xác nhận' ? `<button type="button" onclick="quickTransition(${hd.id}, 'Đã xác nhận')" class="px-2.5 py-1.5 rounded-lg bg-amber-500/20 text-amber-200 hover:bg-amber-500/30 text-xs font-medium cursor-pointer">Xác nhận</button>` : ''}
                ${hd.trang_thai === 'Đã xác nhận' ? `<button type="button" onclick="quickTransition(${hd.id}, 'Đang phục vụ')" class="px-2.5 py-1.5 rounded-lg bg-[#88f9c0]/20 text-[#88f9c0] hover:bg-[#88f9c0]/30 text-xs font-medium cursor-pointer">Vào bàn</button>` : ''}
                <button type="button" onclick="openInvoiceDrawer(${hd.id})" class="ay-btn-ghost px-3 py-1.5 text-xs">Xem đơn →</button>
              </div>
            </div>
          `;
        }).join('');

      const history = AnyenDB.getVisibleRowsForTable('LICH_SU_HOA_DON').slice().sort(function (a, b) {
        return Number(b.id) - Number(a.id);
      }).slice(0, 10);

      document.getElementById('dash-audit-feed').innerHTML = history.map(function (ls) {
        return `
          <div class="rounded-xl bg-black/25 border border-white/5 p-3 text-xs space-y-1">
            <div class="flex items-center justify-between gap-2">
              <button type="button" onclick="openInvoiceDrawer(${ls.hoa_don_id})" class="text-[#f4d9a0] font-semibold hover:underline cursor-pointer">Đơn #${ls.hoa_don_id}</button>
              <span class="text-[10px] text-[#98a59b]">${AnyenDB.escapeHtml(ls.thoi_gian)}</span>
            </div>
            <div class="text-xs text-[#d2dbd4]">
              ${ls.trang_thai_cu ? `<span class="text-[#98a59b]">${AnyenDB.escapeHtml(ls.trang_thai_cu)}</span> → ` : ''}
              ${AnyenUI.getInvoiceStatusBadge(ls.trang_thai_moi)}
            </div>
            <div class="text-[11px] text-[#98a59b]">Bởi: ${AnyenDB.escapeHtml(AnyenDB.getActorDisplayName(ls.nguoi_thuc_hien_id))}</div>
          </div>
        `;
      }).join('');
    }

    function quickTransition(hoaDonId, nextStatus) {
      const res = AnyenDB.transitionInvoiceStatus(hoaDonId, nextStatus);
      if (res.ok) {
        AnyenUI.showToast(`Đã chuyển đơn #${hoaDonId} sang "${nextStatus}"`);
        refreshAllActiveViews();
      } else {
        AnyenUI.showToast(res.error, 'error');
      }
    }

    // =======================================================================
    // VIEW 5: THỰC ĐƠN & BÀN (ADMIN CATALOG)
    // =======================================================================
    function renderCatalogView() {
      const store = AnyenDB.getDB();
      const zones = store.KHU_VUC || [];
      const tables = store.BAN || [];
      const cats = store.DANH_MUC || [];
      const dishes = store.MON_AN || [];

      document.getElementById('catalog-zones-section').innerHTML = `
        <div class="ay-card rounded-2xl p-5 space-y-4">
          <h2 class="ay-serif text-lg text-[#f4d9a0]">Khu vực &amp; Bàn ăn (${zones.length} khu vực · ${tables.length} bàn)</h2>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            ${zones.map(function (z) {
              const zTables = tables.filter(function (t) { return Number(t.khu_vuc_id) === Number(z.id); });
              return `
                <div class="rounded-xl bg-black/25 border border-white/10 p-4 space-y-3">
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <div class="font-semibold text-sm text-[#f4efe5]">${AnyenDB.escapeHtml(z.ten_khu_vuc)}</div>
                      <div class="text-[11px] text-[#98a59b]">${zTables.length} bàn</div>
                    </div>
                    <button type="button" onclick="openEntityModal('KHU_VUC', ${z.id})" class="ay-btn-ghost px-2.5 py-1 text-[11px]">Sửa</button>
                  </div>
                  <div class="flex flex-wrap gap-1.5">
                    ${zTables.map(function (t) {
                      return `<button type="button" onclick="openEntityModal('BAN', ${t.id})" class="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-[#f4efe5] cursor-pointer">${AnyenDB.escapeHtml(t.so_ban)} (${t.suc_chua}c)</button>`;
                    }).join('')}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;

      document.getElementById('catalog-menu-section').innerHTML = cats.map(function (cat) {
        const list = dishes.filter(function (d) { return Number(d.danh_muc_id) === Number(cat.id); });
        return `
          <div class="ay-card rounded-2xl p-5 space-y-4">
            <div class="flex items-center justify-between border-b border-white/10 pb-3">
              <div class="flex items-center gap-2.5">
                <h2 class="ay-serif text-lg text-[#f4d9a0]">${AnyenDB.escapeHtml(cat.ten_danh_muc)}</h2>
                <button type="button" onclick="openEntityModal('DANH_MUC', ${cat.id})" class="text-xs text-[#98a59b] hover:text-[#88f9c0] cursor-pointer">Đổi tên</button>
              </div>
              <span class="text-xs text-[#98a59b]">${list.length} món</span>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              ${list.map(function (d) {
                return `
                  <div class="rounded-xl bg-black/30 border border-white/10 overflow-hidden flex flex-col justify-between">
                    <div>
                      <div class="h-32 overflow-hidden border-b border-white/10">${AnyenUI.renderDishVisual(d, cat.ten_danh_muc)}</div>
                      <div class="p-3.5 space-y-1">
                        <div class="flex items-start justify-between gap-2">
                          <h3 class="text-sm font-semibold text-[#f4efe5]">${AnyenDB.escapeHtml(d.ten_mon)}</h3>
                          <span class="text-xs font-bold text-[#88f9c0] shrink-0">${AnyenDB.formatCurrency(d.gia)}</span>
                        </div>
                        <p class="text-xs text-[#98a59b] leading-relaxed">${AnyenDB.escapeHtml(d.mo_ta || '')}</p>
                      </div>
                    </div>
                    <div class="px-3.5 py-2.5 border-t border-white/5 flex items-center justify-between text-xs gap-2">
                      <button type="button" onclick="toggleDishAvailability(${d.id})" class="${d.con_phuc_vu ? 'text-[#88f9c0]' : 'text-rose-300'} font-medium hover:underline cursor-pointer">
                        ${d.con_phuc_vu ? 'Đang bán (Nhấn để tạm hết)' : 'Đang tạm hết (Mở lại)'}
                      </button>
                      <button type="button" onclick="openEntityModal('MON_AN', ${d.id})" class="ay-btn-ghost px-2.5 py-1 text-[11px]">Sửa món</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        `;
      }).join('');
    }

    function toggleDishAvailability(monAnId) {
      const store = AnyenDB.getDB();
      const dish = (store.MON_AN || []).find(function (m) { return Number(m.id) === Number(monAnId); });
      if (!dish) return;
      dish.con_phuc_vu = !Boolean(dish.con_phuc_vu);
      dish.ngay_cap_nhat = AnyenDB.formatDatetime(new Date());
      AnyenDB.saveDB();
      AnyenUI.showToast(`Đã cập nhật trạng thái món "${dish.ten_mon}"`);
      renderCatalogView();
    }

    // =======================================================================
    // VIEW 6: NHÂN SỰ & TÀI KHOẢN (ADMIN)
    // =======================================================================
    function renderStaffView() {
      const store = AnyenDB.getDB();
      const staff = store.NHAN_VIEN || [];
      const accounts = store.TAI_KHOAN || [];

      document.getElementById('staff-members-grid').innerHTML = staff.map(function (nv) {
        const acc = accounts.find(function (a) { return Number(a.id) === Number(nv.tai_khoan_id); });
        const role = acc ? AnyenDB.getRoleForAccount(acc) : null;
        return `
          <div class="ay-card rounded-2xl p-4 space-y-3">
            <div class="flex items-start justify-between gap-2">
              <div>
                <h3 class="ay-serif text-lg text-[#f4efe5]">${AnyenDB.escapeHtml(nv.ho_ten)}</h3>
                <div class="text-xs text-[#88f9c0]">${AnyenDB.escapeHtml(nv.chuc_vu || 'Nhân viên')}</div>
              </div>
              ${role ? AnyenUI.getRoleBadge(role.ten_vai_tro) : ''}
            </div>
            <div class="text-xs text-[#98a59b] space-y-1">
              <div>Email: ${acc ? AnyenDB.escapeHtml(acc.email) : '—'}</div>
              <div>SĐT: ${AnyenDB.escapeHtml(nv.so_dien_thoai || '—')} · Vào làm: ${AnyenDB.escapeHtml(nv.ngay_vao_lam || '—')}</div>
            </div>
            <button type="button" onclick="openEntityModal('NHAN_VIEN', ${nv.id})" class="ay-btn-ghost w-full py-1.5 text-xs">Chỉnh sửa hồ sơ</button>
          </div>
        `;
      }).join('');

      document.getElementById('accounts-table-wrap').innerHTML = `
        <table class="w-full text-left border-collapse text-xs">
          <thead class="text-[#f4d9a0] border-b border-white/10">
            <tr>
              <th class="py-2.5 px-3">Email</th>
              <th class="py-2.5 px-3">Vai trò</th>
              <th class="py-2.5 px-3">Trạng thái</th>
              <th class="py-2.5 px-3">Đăng nhập gần nhất</th>
              <th class="py-2.5 px-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/5">
            ${accounts.map(function (a) {
              const r = AnyenDB.getRoleForAccount(a);
              const active = Boolean(a.dang_hoat_dong);
              return `
                <tr>
                  <td class="py-2.5 px-3 font-medium text-[#f4efe5]">${AnyenDB.escapeHtml(a.email)}</td>
                  <td class="py-2.5 px-3">${r ? AnyenUI.getRoleBadge(r.ten_vai_tro) : ''}</td>
                  <td class="py-2.5 px-3">${active ? '<span class="ay-badge ay-badge-emerald">Hoạt động</span>' : '<span class="ay-badge ay-badge-rose">Đang khóa</span>'}</td>
                  <td class="py-2.5 px-3 text-[#98a59b]">${AnyenDB.escapeHtml(a.lan_dang_nhap_cuoi || '—')}</td>
                  <td class="py-2.5 px-3 text-right space-x-1.5">
                    <button type="button" onclick="toggleAccountLock(${a.id})" class="ay-btn-ghost px-2.5 py-1 text-[11px]">${active ? 'Khóa' : 'Mở khóa'}</button>
                    <button type="button" onclick="openEntityModal('TAI_KHOAN', ${a.id})" class="ay-btn-ghost px-2.5 py-1 text-[11px]">Sửa</button>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      `;
    }

    function toggleAccountLock(accId) {
      const store = AnyenDB.getDB();
      const ctx = AnyenDB.getSessionContext();
      if (ctx.account && Number(ctx.account.id) === Number(accId)) {
        AnyenUI.showToast('Không thể tự khóa tài khoản đang đăng nhập.', 'error');
        return;
      }
      const acc = (store.TAI_KHOAN || []).find(function (t) { return Number(t.id) === Number(accId); });
      if (!acc) return;
      acc.dang_hoat_dong = !Boolean(acc.dang_hoat_dong);
      acc.ngay_cap_nhat = AnyenDB.formatDatetime(new Date());
      AnyenDB.saveDB();
      AnyenUI.showToast(`Đã ${acc.dang_hoat_dong ? 'mở khóa' : 'khóa'} tài khoản ${acc.email}`);
      renderStaffView();
    }

    // =======================================================================
    // VIEW 7: QUẢN TRỊ DỮ LIỆU NÂNG CAO (ADMIN ONLY - 11 BẢNG)
    // =======================================================================
    function renderAdvTabs() {
      const store = AnyenDB.getDB();
      const allowed = AnyenDB.getAllowedEntitiesForRole();
      if (!allowed.includes(activeAdvTable) && allowed.length) activeAdvTable = allowed[0];
      document.getElementById('adv-entity-tabs').innerHTML = AnyenDB.ENTITIES
        .filter(function (ent) { return allowed.includes(ent.name); })
        .map(function (ent) {
          const isActive = ent.name === activeAdvTable;
          const count = AnyenDB.getVisibleRowsForTable(ent.name).length;
          return `
            <button type="button" onclick="activeAdvTable='${ent.name}'; renderAdvTabs(); renderAdvancedTable();"
                    class="px-3 py-1.5 rounded-xl ay-mono text-xs font-semibold transition cursor-pointer border ${
                      isActive ? 'bg-[#88f9c0] text-[#0b140e] border-[#88f9c0]' : 'bg-black/30 text-[#d2dbd4] border-white/10 hover:border-[#88f9c0]/40'
                    }">
              ${ent.name} (${count})
            </button>
          `;
        }).join('');
    }

    function renderAdvancedTable() {
      const store = AnyenDB.getDB();
      const entity = AnyenDB.getEntity(activeAdvTable);
      if (!entity) return;
      const q = (document.getElementById('adv-search').value || '').toLowerCase().trim();
      let rows = AnyenDB.getVisibleRowsForTable(activeAdvTable);
      if (q) {
        rows = rows.filter(function (r) {
          return entity.fields.some(function (f) { return String(r[f.col] ?? '').toLowerCase().includes(q); });
        });
      }

      const canEdit = AnyenDB.canUpdateInTable(activeAdvTable);
      const canDel = AnyenDB.canDeleteInTable(activeAdvTable);

      document.getElementById('adv-table-badge').textContent = entity.name;
      document.getElementById('adv-row-count').textContent = `${rows.length} bản ghi`;
      document.getElementById('adv-table-desc').textContent = entity.desc;

      document.getElementById('adv-thead').innerHTML = `
        <tr>
          ${entity.fields.map(function (f) { return `<th class="px-3.5 py-2.5 whitespace-nowrap">${f.col}</th>`; }).join('')}
          <th class="px-3.5 py-2.5 whitespace-nowrap text-right">Thao tác</th>
        </tr>
      `;

      document.getElementById('adv-tbody').innerHTML = rows.map(function (row) {
        const cells = entity.fields.map(function (f) {
          const val = row[f.col];
          let out = val === null || val === undefined || val === '' ? '<span class="text-[#64748b]">NULL</span>' : AnyenDB.escapeHtml(String(val));
          if (f.key === 'FK' && val !== null && val !== undefined && val !== '') {
            const ref = (store[f.refTable] || []).find(function (x) { return Number(x.id) === Number(val); });
            out = ref ? `${val} <span class="text-[#88f9c0]">[${AnyenDB.escapeHtml(ref[f.refLabel])}]</span>` : `${val}`;
          } else if (f.type === 'decimal') {
            out = `<span class="text-[#f4d9a0]">${AnyenDB.formatCurrency(val)}</span>`;
          } else if (f.col === 'mat_khau_ma_hoa') {
            out = '<span class="text-[#98a59b]">••••••••</span>';
          }
          return `<td class="px-3.5 py-2.5 whitespace-nowrap">${out}</td>`;
        }).join('');

        return `
          <tr>
            ${cells}
            <td class="px-3.5 py-2.5 whitespace-nowrap text-right space-x-1.5">
              ${canEdit ? `<button type="button" onclick="openEntityModal('${activeAdvTable}', ${row.id})" class="px-2.5 py-1 rounded bg-white/5 hover:bg-white/15 text-[#f4d9a0] text-[11px] cursor-pointer">Sửa</button>` : ''}
              ${canDel ? `<button type="button" onclick="confirmDeleteAdvRecord('${activeAdvTable}', ${row.id})" class="px-2.5 py-1 rounded bg-rose-950/50 hover:bg-rose-900/60 text-rose-300 text-[11px] cursor-pointer">Xóa</button>` : ''}
            </td>
          </tr>
        `;
      }).join('');
    }

    function confirmDeleteAdvRecord(tableName, recordId) {
      if (!AnyenDB.canDeleteInTable(tableName)) {
        AnyenUI.showToast('Bạn không có quyền xóa bản ghi trong bảng này.', 'error');
        return;
      }
      AnyenUI.openConfirmDialog({
        title: `Xóa bản ghi #${recordId} (${tableName})`,
        message: tableName === 'HOA_DON'
          ? 'Xóa hóa đơn cùng lịch sử trạng thái? Hóa đơn còn chi tiết món sẽ được giữ lại.'
          : 'Hệ thống kiểm tra ràng buộc dữ liệu liên kết trước khi xóa. Tiếp tục?',
        okLabel: 'Xóa bản ghi',
        onConfirm: function () {
          const res = AnyenDB.deleteRecord(tableName, recordId);
          if (!res.ok) {
            AnyenUI.showToast(res.error, 'error');
            return;
          }
          AnyenUI.showToast(`Đã xóa #${recordId}`);
          refreshAllActiveViews();
        }
      });
    }

    // =======================================================================
    // FRIENDLY NEW BOOKING MODAL (STAFF)
    // =======================================================================
    function openNewBookingModal(preselectedBanId) {
      const store = AnyenDB.getDB();
      document.getElementById('nb-date').value = AnyenDB.formatDate(new Date());
      document.getElementById('nb-time').value = '18:30';
      document.getElementById('nb-guests').value = '4';
      document.getElementById('nb-name').value = '';
      document.getElementById('nb-phone').value = '';
      document.getElementById('nb-note').value = '';

      const tables = (store.BAN || []).filter(function (b) { return b.trang_thai !== 'Bảo trì'; });
      document.getElementById('nb-table').innerHTML = tables.map(function (b) {
        const z = (store.KHU_VUC || []).find(function (k) { return Number(k.id) === Number(b.khu_vuc_id); });
        const sel = preselectedBanId && Number(preselectedBanId) === Number(b.id) ? 'selected' : '';
        return `<option value="${b.id}" ${sel}>Bàn ${AnyenDB.escapeHtml(b.so_ban)} (${b.suc_chua} chỗ · ${b.trang_thai})${z ? ' — ' + AnyenDB.escapeHtml(z.ten_khu_vuc) : ''}</option>`;
      }).join('');

      document.getElementById('nb-status').value = preselectedBanId ? 'Đang phục vụ' : 'Đã xác nhận';

      const m = document.getElementById('new-booking-modal');
      m.classList.remove('hidden');
      m.classList.add('flex');
    }

    function closeNewBookingModal() {
      const m = document.getElementById('new-booking-modal');
      m.classList.add('hidden');
      m.classList.remove('flex');
    }

    function submitNewBookingModal(event) {
      event.preventDefault();
      const res = AnyenDB.createReservation({
        ho_ten: document.getElementById('nb-name').value,
        so_dien_thoai: document.getElementById('nb-phone').value,
        ngay_dat: document.getElementById('nb-date').value,
        gio_den: document.getElementById('nb-time').value,
        so_nguoi: document.getElementById('nb-guests').value,
        ban_id: Number(document.getElementById('nb-table').value),
        trang_thai: document.getElementById('nb-status').value,
        ghi_chu: document.getElementById('nb-note').value
      });
      if (!res.ok) {
        AnyenUI.showToast(res.error, 'error');
        return;
      }
      closeNewBookingModal();
      AnyenUI.showToast(`Đã tạo đơn #${res.hoaDon.id} cho bàn ${res.ban.so_ban}`);
      refreshAllActiveViews();
      openInvoiceDrawer(res.hoaDon.id);
    }

    // =======================================================================
    // SHARED ENTITY MODAL (HUMAN-READABLE LABELS)
    // =======================================================================
    function openEntityModal(tableName, recordId) {
      const isEdit = recordId !== null;
      if (isEdit && !AnyenDB.canUpdateInTable(tableName)) {
        AnyenUI.showToast('Bạn không có quyền chỉnh sửa bảng này.', 'error');
        return;
      }
      if (!isEdit && !AnyenDB.canCreateInTable(tableName)) {
        AnyenUI.showToast('Bạn không có quyền thêm mới trong bảng này.', 'error');
        return;
      }

      modalTableName = tableName;
      modalRecordId = recordId;
      const store = AnyenDB.getDB();
      const entity = AnyenDB.getEntity(tableName);
      const existing = isEdit ? (store[tableName] || []).find(function (r) { return Number(r.id) === Number(recordId); }) : null;

      document.getElementById('form-modal-title').textContent = isEdit
        ? `Cập nhật ${entity.label}`
        : `Thêm ${entity.label} mới`;

      const editableFields = entity.fields.filter(function (f) {
        return !f.auto && !f.autoTimestamp && !f.autoCalc;
      });

      document.getElementById('record-form').innerHTML = editableFields.map(function (f) {
        const label = FRIENDLY_FIELD_LABELS[f.col] || f.col;
        const val = existing ? existing[f.col] : '';
        const isPassField = f.col === 'mat_khau_ma_hoa';
        const reqAttr = (f.required && !(isPassField && isEdit)) ? 'required' : '';
        const star = (f.required && !(isPassField && isEdit)) ? '<span class="text-rose-400">*</span>' : '';

        if (f.key === 'FK') {
          const refRows = store[f.refTable] || [];
          const opts = refRows.map(function (r) {
            return `<option value="${r.id}" ${Number(val) === Number(r.id) ? 'selected' : ''}>${AnyenDB.escapeHtml(r[f.refLabel] ?? r.id)}</option>`;
          }).join('');
          const nullOpt = f.nullable ? `<option value="" ${!val ? 'selected' : ''}>— Không chọn —</option>` : `<option value="" disabled ${!val ? 'selected' : ''}>— Chọn ${label} —</option>`;
          return `
            <div class="space-y-1">
              <label class="block font-medium text-[#f4d9a0]">${label} ${star}</label>
              <select name="${f.col}" ${reqAttr} class="ay-select text-xs">${nullOpt}${opts}</select>
            </div>
          `;
        }

        if (Array.isArray(f.options)) {
          return `
            <div class="space-y-1">
              <label class="block font-medium text-[#f4d9a0]">${label} ${star}</label>
              <select name="${f.col}" ${reqAttr} class="ay-select text-xs">
                ${f.options.map(function (o) { return `<option value="${AnyenDB.escapeHtml(o)}" ${String(val || f.options[0]) === o ? 'selected' : ''}>${AnyenDB.escapeHtml(o)}</option>`; }).join('')}
              </select>
            </div>
          `;
        }

        if (f.type === 'boolean') {
          const checked = isEdit ? Boolean(val) : true;
          return `
            <label class="flex items-center gap-2.5 pt-1 cursor-pointer">
              <input type="checkbox" name="${f.col}" ${checked ? 'checked' : ''} class="w-4 h-4 accent-[#88f9c0]" />
              <span class="font-medium text-[#f4d9a0]">${label}</span>
            </label>
          `;
        }

        if (f.type === 'date' || f.type === 'time') {
          const v = f.type === 'date'
            ? (val || (f.required ? AnyenDB.formatDate(new Date()) : ''))
            : (val ? String(val).slice(0, 5) : (f.required ? '18:30' : ''));
          return `
            <div class="space-y-1">
              <label class="block font-medium text-[#f4d9a0]">${label} ${star}</label>
              <input type="${f.type}" ${f.type === 'time' ? 'step="1"' : ''} name="${f.col}" value="${AnyenDB.escapeHtml(String(v))}" ${reqAttr} class="ay-input text-xs" />
            </div>
          `;
        }

        if (f.type === 'int' || f.type === 'decimal') {
          const defVal = val !== null && val !== undefined && val !== '' ? val : (f.required ? '' : '0');
          let minAttr = '';
          if (['so_luong', 'suc_chua', 'so_nguoi'].includes(f.col)) minAttr = 'min="1"';
          else if (['gia', 'diem_tich_luy', 'tong_tien_goc', 'tien_giam', 'tong_thanh_toan'].includes(f.col)) minAttr = 'min="0"';
          return `
            <div class="space-y-1">
              <label class="block font-medium text-[#f4d9a0]">${label} ${star}</label>
              <input type="number" step="${f.type === 'decimal' ? 'any' : '1'}" ${minAttr} name="${f.col}" value="${AnyenDB.escapeHtml(String(defVal))}" ${reqAttr} class="ay-input text-xs" />
            </div>
          `;
        }

        if (isPassField) {
          return `
            <div class="space-y-1">
              <label class="block font-medium text-[#f4d9a0]">${label} ${star}</label>
              <input type="password" name="${f.col}" value="" placeholder="${isEdit ? 'Để trống nếu giữ mật khẩu cũ' : 'Nhập mật khẩu (tối thiểu 4 ký tự)'}" ${reqAttr} class="ay-input text-xs" />
            </div>
          `;
        }

        return `
          <div class="space-y-1">
            <label class="block font-medium text-[#f4d9a0]">${label} ${star}</label>
            <input type="text" name="${f.col}" value="${AnyenDB.escapeHtml(String(val ?? ''))}" ${reqAttr} class="ay-input text-xs" />
          </div>
        `;
      }).join('');

      const m = document.getElementById('form-modal');
      m.classList.remove('hidden');
      m.classList.add('flex');
    }

    function closeFormModal() {
      const m = document.getElementById('form-modal');
      m.classList.add('hidden');
      m.classList.remove('flex');
      modalRecordId = null;
    }

    function handleEntityFormSubmit(event) {
      event.preventDefault();
      const store = AnyenDB.getDB();
      const ctx = AnyenDB.getSessionContext();
      const entity = AnyenDB.getEntity(modalTableName);
      const isEdit = modalRecordId !== null;
      if (isEdit && !AnyenDB.canUpdateInTable(modalTableName)) {
        AnyenUI.showToast('Bạn không có quyền cập nhật bảng này.', 'error');
        return;
      }
      if (!isEdit && !AnyenDB.canCreateInTable(modalTableName)) {
        AnyenUI.showToast('Bạn không có quyền thêm mới trong bảng này.', 'error');
        return;
      }

      const fd = new FormData(event.target);
      const now = AnyenDB.formatDatetime(new Date());
      const rows = store[modalTableName];

      const payload = {};
      for (const f of entity.fields) {
        if (f.auto || f.autoTimestamp || f.autoCalc) continue;
        if (f.type === 'boolean') {
          payload[f.col] = fd.get(f.col) !== null;
        } else if (f.key === 'FK') {
          const raw = fd.get(f.col);
          payload[f.col] = (raw === null || raw === '') ? null : Number(raw);
        } else if (f.type === 'int') {
          const raw = fd.get(f.col);
          if (raw === null || raw === '') {
            payload[f.col] = f.required ? 0 : null;
          } else {
            const num = Number(raw);
            if (!Number.isInteger(num)) {
              AnyenUI.showToast(`${FRIENDLY_FIELD_LABELS[f.col] || f.col} phải là số nguyên.`, 'error');
              return;
            }
            payload[f.col] = num;
          }
        } else if (f.type === 'decimal') {
          const raw = fd.get(f.col);
          const num = (raw === null || raw === '') ? 0 : Number(raw);
          if (!isFinite(num)) {
            AnyenUI.showToast(`${FRIENDLY_FIELD_LABELS[f.col] || f.col} phải là số hợp lệ.`, 'error');
            return;
          }
          payload[f.col] = num;
        } else if (f.type === 'time') {
          payload[f.col] = AnyenDB.normalizeTime(fd.get(f.col) || '');
        } else if (f.col === 'mat_khau_ma_hoa') {
          const raw = fd.get(f.col);
          payload[f.col] = raw !== null ? String(raw) : '';
        } else {
          const raw = fd.get(f.col);
          payload[f.col] = raw !== null ? String(raw).trim() : '';
        }
      }

      for (const f of entity.fields) {
        if (f.key === 'UK') {
          const dup = rows.find(function (r) {
            return String(r[f.col]).toLowerCase() === String(payload[f.col]).toLowerCase() &&
              Number(r.id) !== Number(modalRecordId);
          });
          if (dup) {
            AnyenUI.showToast(`"${payload[f.col]}" đã tồn tại, vui lòng nhập giá trị khác.`, 'error');
            return;
          }
        }
      }

      // Field & business validations
      if (modalTableName === 'TAI_KHOAN') {
        if (!AnyenDB.isValidEmail(payload.email)) {
          AnyenUI.showToast('Email đăng nhập không đúng định dạng.', 'error');
          return;
        }
        if (isEdit && ctx.account && Number(ctx.account.id) === Number(modalRecordId) && !payload.dang_hoat_dong) {
          AnyenUI.showToast('Không thể tự khóa tài khoản đang đăng nhập.', 'error');
          return;
        }
        if (isEdit && !payload.mat_khau_ma_hoa) {
          const existingAcc = rows.find(function (r) { return Number(r.id) === Number(modalRecordId); });
          if (existingAcc) payload.mat_khau_ma_hoa = existingAcc.mat_khau_ma_hoa;
        }
        if (!payload.mat_khau_ma_hoa || payload.mat_khau_ma_hoa.length < 4) {
          AnyenUI.showToast('Mật khẩu cần tối thiểu 4 ký tự.', 'error');
          return;
        }
      }

      if ((modalTableName === 'NHAN_VIEN' || modalTableName === 'KHACH_HANG') && payload.so_dien_thoai && !AnyenDB.isValidPhone(payload.so_dien_thoai)) {
        AnyenUI.showToast('Số điện thoại không hợp lệ (ví dụ: 0901 234 567).', 'error');
        return;
      }
      if (modalTableName === 'KHACH_HANG' && Number(payload.diem_tich_luy) < 0) {
        AnyenUI.showToast('Điểm tích lũy không được âm.', 'error');
        return;
      }
      if (modalTableName === 'MON_AN' && Number(payload.gia) < 0) {
        AnyenUI.showToast('Đơn giá món ăn không được âm.', 'error');
        return;
      }
      if (modalTableName === 'BAN' && Number(payload.suc_chua) < 1) {
        AnyenUI.showToast('Sức chứa bàn phải từ 1 khách trở lên.', 'error');
        return;
      }
      if (modalTableName === 'CHI_TIET_HOA_DON') {
        if (!Number.isInteger(payload.so_luong) || payload.so_luong < 1) {
          AnyenUI.showToast('Số lượng món phải là số nguyên từ 1 trở lên.', 'error');
          return;
        }
        const monCheck = (store.MON_AN || []).find(function (m) { return Number(m.id) === Number(payload.mon_an_id); });
        if (!monCheck) {
          AnyenUI.showToast('Không tìm thấy món ăn đã chọn.', 'error');
          return;
        }
      }

      if (isEdit) {
        const idx = rows.findIndex(function (r) { return Number(r.id) === Number(modalRecordId); });
        if (idx === -1) {
          AnyenUI.showToast('Không tìm thấy bản ghi để cập nhật.', 'error');
          return;
        }
        const oldRow = rows[idx];
        if (modalTableName === 'CHI_TIET_HOA_DON') {
          const mon = (store.MON_AN || []).find(function (m) { return Number(m.id) === Number(payload.mon_an_id); });
          const dg = mon ? Number(mon.gia) : 0;
          rows[idx] = Object.assign({}, oldRow, payload, { don_gia: dg, thanh_tien: dg * payload.so_luong });
          AnyenDB.recalculateHoaDonTotals(rows[idx].hoa_don_id, now);
          if (Number(oldRow.hoa_don_id) !== Number(rows[idx].hoa_don_id)) {
            AnyenDB.recalculateHoaDonTotals(oldRow.hoa_don_id, now);
          }
        } else if (modalTableName === 'HOA_DON') {
          const targetBan = (store.BAN || []).find(function (b) { return Number(b.id) === Number(payload.ban_id); });
          if (!targetBan || targetBan.trang_thai === 'Bảo trì') {
            AnyenUI.showToast('Bàn đã chọn không tồn tại hoặc đang bảo trì.', 'error');
            return;
          }
          if (!Number.isInteger(payload.so_nguoi) || payload.so_nguoi < 1) {
            AnyenUI.showToast('Số khách phải là số nguyên từ 1 trở lên.', 'error');
            return;
          }
          if (Number(targetBan.suc_chua) < payload.so_nguoi) {
            AnyenUI.showToast(`Bàn ${targetBan.so_ban} chỉ có ${targetBan.suc_chua} chỗ, không đủ cho ${payload.so_nguoi} khách.`, 'error');
            return;
          }
          const clash = AnyenDB.findTableConflict(targetBan.id, payload.ngay_dat, payload.gio_den, oldRow.id);
          if (clash && !['Đã thanh toán', 'Đã hủy'].includes(payload.trang_thai)) {
            AnyenUI.showToast(`Bàn ${targetBan.so_ban} đã trùng giờ với đơn #${clash.id} (${String(clash.gio_den).slice(0, 5)}).`, 'error');
            return;
          }
          const cleanVoucher = String(payload.ma_voucher || '').trim().toUpperCase();
          if (cleanVoucher !== (oldRow.ma_voucher || '') || (cleanVoucher && Number(oldRow.khach_hang_id) !== payload.khach_hang_id)) {
            AnyenUI.showToast('Hãy quản lý ưu đãi trong phiếu thanh toán của đúng hội viên.', 'error');
            return;
          }
          const oldSt = oldRow.trang_thai;
          const oldBanId = oldRow.ban_id;
          rows[idx] = Object.assign({}, oldRow, payload, { ma_voucher: cleanVoucher, ngay_cap_nhat: now });
          if (oldSt !== payload.trang_thai) {
            rows[idx].trang_thai = oldSt;
            const stRes = AnyenDB.transitionInvoiceStatus(oldRow.id, payload.trang_thai, { phuong_thuc: payload.phuong_thuc });
            if (!stRes.ok) {
              rows[idx] = oldRow;
              AnyenDB.saveDB();
              AnyenUI.showToast(stRes.error, 'error');
              return;
            }
          }
          AnyenDB.recalculateHoaDonTotals(oldRow.id, now);
          if (Number(oldBanId) !== Number(payload.ban_id)) {
            AnyenDB.syncTableStatusFromInvoices(oldBanId, null, now);
          }
          AnyenDB.syncTableStatusFromInvoices(payload.ban_id, null, now);
        } else {
          const updated = Object.assign({}, oldRow, payload);
          if (entity.fields.some(function (f) { return f.col === 'ngay_cap_nhat'; })) updated.ngay_cap_nhat = now;
          rows[idx] = updated;
        }
        AnyenUI.showToast(`Đã cập nhật ${entity.label}`);
      } else {
        if (modalTableName === 'HOA_DON') {
          const res = AnyenDB.createReservation({
            khach_hang_id: payload.khach_hang_id,
            ban_id: payload.ban_id,
            ngay_dat: payload.ngay_dat,
            gio_den: payload.gio_den,
            so_nguoi: payload.so_nguoi,
            ghi_chu: payload.ghi_chu,
            ma_voucher: payload.ma_voucher,
            phuong_thuc: payload.phuong_thuc,
            trang_thai: payload.trang_thai
          });
          if (!res.ok) {
            AnyenUI.showToast(res.error, 'error');
            return;
          }
          AnyenUI.showToast(`Đã thêm ${entity.label} #${res.hoaDon.id}`);
          closeFormModal();
          refreshAllActiveViews();
          return;
        }

        const newId = AnyenDB.getNextId(modalTableName);
        if (modalTableName === 'CHI_TIET_HOA_DON') {
          const res = AnyenDB.addOrUpdateOrderItem(payload.hoa_don_id, payload.mon_an_id, payload.so_luong);
          if (!res.ok) {
            AnyenUI.showToast(res.error, 'error');
            return;
          }
        } else {
          const rec = Object.assign({ id: newId }, payload);
          if (entity.fields.some(function (f) { return f.col === 'ngay_tao'; })) rec.ngay_tao = now;
          if (entity.fields.some(function (f) { return f.col === 'ngay_cap_nhat'; })) rec.ngay_cap_nhat = now;
          if (entity.fields.some(function (f) { return f.col === 'thoi_gian'; })) rec.thoi_gian = now;
          rows.push(rec);
        }
        AnyenUI.showToast(`Đã thêm ${entity.label} mới`);
      }

      AnyenDB.saveDB();
      closeFormModal();
      refreshAllActiveViews();
    }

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
  
