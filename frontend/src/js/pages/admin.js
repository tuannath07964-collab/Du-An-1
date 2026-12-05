(function (global) {
  'use strict';

  const api = global.AnYenApiClient;
  const staffApi = global.AnYenStaffApi;
  const statusList = ['Chờ xác nhận', 'Đã xác nhận', 'Đang phục vụ', 'Đã thanh toán', 'Đã hủy'];
  const paymentMethods = ['Tiền mặt', 'Chuyển khoản VietQR', 'Thẻ tín dụng', 'Ví điện tử'];
  let staff = null;
  let currentView = 'map';
  let ordersStatusFilter = 'ALL';
  let ordersCache = [];
  let customersCache = [];
  let employeesCache = [];
  let tableZonesCache = [];
  let menuCache = { categories: [] };
  let openOrderId = null;
  let orderCache = null;
  let employeeIdEditing = null;
  let searchTimer;

  const byId = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
  const money = value => new Intl.NumberFormat('vi-VN', {
    style: 'currency', currency: 'VND', maximumFractionDigits: 0
  }).format(Number(value) || 0);
  const today = () => {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  };
  const roleGroup = value => value === 'Quản lý' ? 'ADMIN' : 'STAFF';
  const roleLabel = value => value === 'Quản lý' ? 'Quản lý' : 'Nhân viên';
  const showError = error => {
    global.AnyenUI.showToast(error.message || 'Không thể hoàn tất thao tác.', 'error');
    if (error.status === 401) {
      staffApi.logout().finally(() => bootWorkspace(null));
    }
  };

  async function staffRequest(path, method, data) {
    return staffApi.request(path, method || 'GET', data);
  }

  function showGate(message) {
    byId('admin-auth-gate').classList.remove('hidden');
    byId('admin-auth-gate').classList.add('flex');
    byId('customer-redirect-gate').classList.add('hidden');
    byId('admin-workspace').classList.add('hidden');
    const messageElement = byId('gate-message');
    if (message) {
      messageElement.textContent = message;
      messageElement.classList.remove('hidden');
    } else {
      messageElement.classList.add('hidden');
    }
  }

  function renderTopNav() {
    const context = staff;
    byId('ay-top-nav').innerHTML = `
      <header class="ay-glass border-b border-white/10 sticky top-0 z-40">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <a href="index.html" class="flex items-center gap-2.5">
            <span class="ay-seal">安</span><span class="ay-serif text-xl tracking-[0.1em] text-[#f4d9a0]">AN YÊN</span>
          </a>
          <div class="flex items-center gap-3">
            <span class="hidden sm:inline text-xs text-[#c4cec6]">${esc(context.name)} · ${esc(context.role)}</span>
            <button type="button" id="admin-logout" class="ay-btn-ghost px-3 py-1.5 text-xs">Đăng xuất</button>
          </div>
        </div>
      </header>`;
    byId('admin-logout').addEventListener('click', async () => {
      try {
        await staffApi.logout();
        staff = null;
        bootWorkspace(null);
      } catch (error) {
        showError(error);
      }
    });
  }

  function workspaceItems() {
    const items = [
      { id: 'map', label: 'Sơ đồ bàn & Tiếp đón', icon: 'map' },
      { id: 'orders', label: 'Đơn đặt bàn & Hóa đơn', icon: 'receipt' },
      { id: 'customers', label: 'Khách hàng', icon: 'users' }
    ];
    if (staff.role === 'Quản lý') {
      items.unshift({ id: 'dashboard', label: 'Tổng quan doanh thu', icon: 'dashboard' });
      items.push({ id: 'catalog', label: 'Thực đơn & Bàn', icon: 'utensils' });
      items.push({ id: 'staff', label: 'Nhân sự & Phân quyền', icon: 'shield' });
    }
    return items;
  }

  function renderSidebar() {
    byId('sidebar-role-badge').innerHTML = global.AnyenUI.getRoleBadge(staff.role);
    byId('sidebar-user-name').textContent = staff.name;
    byId('sidebar-user-sub').textContent = staff.jobTitle || staff.email;
    byId('sidebar-nav').innerHTML = workspaceItems().map(item => `
      <button type="button" onclick="switchWorkspaceView('${item.id}')"
        class="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium whitespace-nowrap transition cursor-pointer ${
          item.id === currentView ? 'bg-[#88f9c0] text-[#0b140e] font-semibold' : 'text-[#b9c4bb] hover:bg-white/5 hover:text-[#f4efe5]'
        }">
        ${global.AnyenUI.icon(item.icon, 'w-4 h-4 shrink-0')}<span>${item.label}</span>
      </button>`).join('');
  }

  async function bootWorkspace(context) {
    staff = context;
    const gate = byId('admin-auth-gate');
    const customerGate = byId('customer-redirect-gate');
    const workspace = byId('admin-workspace');
    gate.classList.add('hidden');
    gate.classList.remove('flex');
    customerGate.classList.add('hidden');
    customerGate.classList.remove('flex');
    workspace.classList.add('hidden');
    workspace.classList.remove('flex', 'flex-col', 'lg:flex-row');
    if (!staff) {
      byId('ay-top-nav').replaceChildren();
      showGate();
      return;
    }
    renderTopNav();
    workspace.classList.remove('hidden');
    workspace.classList.add('flex', 'flex-col', 'lg:flex-row');
    const allowed = workspaceItems();
    if (!allowed.some(item => item.id === currentView)) currentView = allowed[0].id;
    await switchWorkspaceView(currentView, true);
  }

  async function handleGateLogin(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      staff = await staffApi.login(form.elements.email.value, form.elements.password.value);
      form.reset();
      global.AnyenUI.showToast(`Chào mừng ${staff.name}`);
      currentView = staff.role === 'Quản lý' ? 'dashboard' : 'map';
      await bootWorkspace(staff);
    } catch (error) {
      showGate(error.message);
    } finally {
      submit.disabled = false;
    }
  }

  async function switchWorkspaceView(viewId, initial) {
    if (!staff) return;
    const allowed = workspaceItems();
    if (!allowed.some(item => item.id === viewId)) viewId = allowed[0].id;
    currentView = viewId;
    ['map', 'orders', 'customers', 'dashboard', 'catalog', 'staff'].forEach(id => {
      const section = byId('view-' + id);
      if (section) section.classList.toggle('hidden', id !== viewId);
    });
    renderSidebar();
    try {
      if (viewId === 'map') await renderFloorMap();
      if (viewId === 'orders') await renderOrdersView();
      if (viewId === 'customers') await renderCustomersView();
      if (viewId === 'dashboard') await renderDashboardView();
      if (viewId === 'catalog') await renderCatalogView();
      if (viewId === 'staff') await renderStaffView();
    } catch (error) {
      showError(error);
    }
  }

  async function renderFloorMap() {
    [tableZonesCache, ordersCache] = await Promise.all([
      staffRequest('/tables'),
      staffRequest('/orders')
    ]);
    const active = ordersCache.filter(order => ['Chờ xác nhận', 'Đã xác nhận', 'Đang phục vụ'].includes(order.status));
    byId('floor-map-zones').innerHTML = tableZonesCache.map(zone => {
      const tables = zone.tables || [];
      return `
        <div class="ay-card rounded-2xl p-5 space-y-4">
          <div class="flex items-center justify-between border-b border-white/10 pb-3">
            <div><h2 class="ay-serif text-lg text-[#f4d9a0]">${esc(zone.name)}</h2><p class="text-xs text-[#98a59b]">${esc(zone.description || '')}</p></div>
            <span class="ay-badge ${zone.active ? 'ay-badge-mint' : 'ay-badge-rose'}">${zone.active ? 'Đang phục vụ' : 'Tạm ngưng'}</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
            ${tables.map(table => {
              const reservations = active.filter(order => order.tableId === table.id)
                .sort((left, right) => `${left.date}${left.time}`.localeCompare(`${right.date}${right.time}`));
              const current = reservations.find(order => order.date === today()) || reservations[0];
              const status = table.status === 'Bảo trì' ? table.status : current?.status || 'Trống';
              return `<article class="rounded-2xl bg-black/30 border border-white/10 p-4 flex flex-col justify-between gap-3">
                <div>
                  <div class="flex items-center justify-between"><span class="ay-serif text-xl font-bold">${esc(table.code)}</span><span class="text-[11px] text-[#98a59b]">${table.capacity} chỗ</span></div>
                  <div class="mt-2">${global.AnyenUI.getTableStatusBadge(status)}</div>
                  ${current ? `<div class="text-xs text-[#c4cec6] pt-3"><strong class="text-[#f4d9a0]">${esc(current.name)}</strong><div>${esc(current.date)} · ${esc(current.time.slice(0, 5))} · ${money(current.total)}</div></div>` : '<p class="text-xs text-[#98a59b] pt-3">Sẵn sàng đón khách</p>'}
                </div>
                ${current
                  ? `<button type="button" onclick="openInvoiceDrawer(${current.id})" class="ay-btn-primary w-full py-2 text-xs">Mở đơn #${current.id}</button>`
                  : `<button type="button" ${table.status === 'Bảo trì' || !zone.active ? 'disabled' : `onclick="openNewBookingModal(${table.id})"`} class="ay-btn-ghost w-full py-2 text-xs">${table.status === 'Bảo trì' ? 'Đang bảo trì' : '+ Nhận khách vào bàn'}</button>`}
              </article>`;
            }).join('')}
          </div>
        </div>`;
    }).join('') || '<div class="ay-card rounded-2xl p-8 text-center text-sm text-[#98a59b]">Chưa có bàn trong SQL Server.</div>';
  }

  function statusPills(orders) {
    const filters = [
      { id: 'ALL', label: 'Tất cả', count: orders.length },
      { id: 'TODAY', label: 'Hôm nay', count: orders.filter(order => order.date === today()).length },
      ...statusList.map(status => ({ id: status, label: status, count: orders.filter(order => order.status === status).length }))
    ];
    byId('orders-status-pills').innerHTML = filters.map(item => `
      <button type="button" data-order-filter="${esc(item.id)}"
        class="px-3.5 py-1.5 rounded-full text-xs border ${ordersStatusFilter === item.id ? 'bg-[#88f9c0] text-[#0b140e] border-[#88f9c0]' : 'bg-white/[0.03] text-[#98a59b] border-white/10'}">
        ${esc(item.label)} (${item.count})
      </button>`).join('');
  }

  async function renderOrdersView() {
    ordersCache = await staffRequest('/orders');
    const query = (byId('orders-search').value || '').trim().toLocaleLowerCase();
    statusPills(ordersCache);
    const filtered = ordersCache.filter(order => {
      if (ordersStatusFilter === 'TODAY' && order.date !== today()) return false;
      if (ordersStatusFilter !== 'ALL' && ordersStatusFilter !== 'TODAY' && order.status !== ordersStatusFilter) return false;
      return !query || `${order.id} ${order.bookingCode} ${order.name} ${order.phone || ''} ${order.tableCode} ${order.date}`.toLocaleLowerCase().includes(query);
    });
    byId('orders-list-grid').innerHTML = filtered.map(order => `
      <article class="ay-card rounded-2xl p-5 flex flex-col justify-between gap-4">
        <div class="space-y-3">
          <div class="flex items-start justify-between gap-2">
            <div><div class="flex items-center gap-2"><span class="ay-note text-xs px-2.5 py-0.5 rounded-md bg-white/10 text-[#f4d9a0]">Đơn #${order.id}</span>${global.AnyenUI.getInvoiceStatusBadge(order.status)}</div>
              <h3 class="ay-serif text-lg mt-1.5">${esc(order.name)}</h3><div class="text-xs text-[#98a59b]">${esc(order.phone || 'Không có SĐT')} · ${order.guestCount} khách</div>
            </div><div class="text-right"><div class="text-[11px] text-[#98a59b]">Tổng cộng</div><div class="ay-note text-lg font-bold text-[#88f9c0]">${money(order.total)}</div></div>
          </div>
          <div class="rounded-xl bg-black/25 border border-white/5 px-3.5 py-2.5 text-xs flex justify-between gap-2 flex-wrap">
            <span class="text-[#f4d9a0]">Bàn ${esc(order.tableCode)} (${esc(order.zoneName)})</span><span class="text-[#98a59b]">${esc(order.date)} · ${esc(order.time.slice(0, 5))}</span>
          </div>
        </div>
        <div class="pt-3 border-t border-white/10 flex items-center justify-between gap-2 flex-wrap">
          <span class="text-xs text-[#98a59b]">${order.itemCount} món</span>
          <button type="button" data-order-id="${order.id}" class="ay-btn-primary px-4 py-1.5 text-xs">Mở xử lý đơn →</button>
        </div>
      </article>`).join('') || '<div class="md:col-span-2 ay-card rounded-2xl p-10 text-center text-sm text-[#98a59b]">Không có đơn phù hợp bộ lọc.</div>';
  }

  async function renderCustomersView() {
    [customersCache, menuCache.vouchers] = await Promise.all([
      staffRequest('/customers'),
      staffRequest('/vouchers')
    ]);
    const query = (byId('cust-search').value || '').trim().toLocaleLowerCase();
    byId('customers-grid').innerHTML = customersCache.filter(customer =>
      `${customer.name} ${customer.phone || ''} ${customer.email || ''}`.toLocaleLowerCase().includes(query))
      .map(customer => {
        const tier = Number(customer.points) >= 500 ? 'Thân thiết' : Number(customer.points) >= 200 ? 'Đồng hành' : 'Mới';
        const availableVouchers = menuCache.vouchers.filter(voucher => customer.accountId && customer.points >= voucher.pointsCost);
        return `<article class="ay-card rounded-2xl p-4 space-y-3">
          <div class="flex items-start justify-between gap-2"><div><h3 class="ay-serif text-lg">${esc(customer.name)}</h3>
            <div class="text-xs text-[#98a59b]">${esc(customer.phone || 'Chưa có SĐT')}${customer.email ? ' · ' + esc(customer.email) : ''}</div></div>
            <span class="ay-badge ay-badge-mint">${tier}</span></div>
          <div class="rounded-xl bg-black/25 border border-white/5 px-3 py-2 flex justify-between text-xs">
            <span>Điểm: <strong class="text-[#88f9c0]">${customer.points}</strong></span><span class="text-[#98a59b]">${customer.visits} lần đặt</span>
          </div>
          ${customer.accountId ? `<label class="block text-xs">Đổi điểm lấy voucher
            <select id="exchange-${customer.id}" class="ay-select">${availableVouchers.length
              ? availableVouchers.map(voucher => `<option value="${esc(voucher.code)}">${esc(voucher.code)} · ${esc(voucher.description || '')} (${voucher.pointsCost} điểm)</option>`).join('')
              : '<option value="">Chưa đủ điểm để đổi voucher</option>'}</select></label>
            <button type="button" onclick="exchangeForMember(${customer.id})" ${availableVouchers.length ? '' : 'disabled'} class="ay-btn-gold w-full">Đổi vào ví hội viên</button>`
            : '<p class="text-[11px] text-[#98a59b]">Khách chưa liên kết tài khoản hội viên.</p>'}
        </article>`;
      }).join('') || '<div class="md:col-span-3 ay-card rounded-2xl p-8 text-center text-xs text-[#98a59b]">Không tìm thấy khách hàng.</div>';
  }

  async function exchangeForMember(customerId) {
    const voucherCode = byId('exchange-' + customerId).value;
    try {
      const result = await staffRequest(`/customers/${customerId}/exchange`, 'POST', { voucherCode });
      global.AnyenUI.showToast(`Đã đổi ${result.pointsSpent} điểm lấy ${result.voucherCode}.`);
      await renderCustomersView();
    } catch (error) {
      showError(error);
    }
  }

  async function renderDashboardView() {
    const data = await staffRequest('/dashboard');
    const kpis = [
      ['Doanh thu hôm nay', money(data.todayRevenue), `Đang mở ${money(data.activeRevenue)}`],
      ['Đơn đặt hôm nay', `${data.todayOrders} đơn`, `${data.pendingOrders} đơn chờ xác nhận`],
      ['Công suất bàn', `${data.occupiedTables} / ${data.tableCount}`, 'Bàn đang có khách hoặc đã giữ chỗ'],
      ['Hội viên thân thiết', `${data.customerCount} khách`, `Tổng tích lũy ${Number(data.pointsTotal).toLocaleString('vi-VN')} điểm`]
    ];
    byId('kpi-cards-grid').innerHTML = kpis.map((item, index) => `
      <div class="${index === 0 ? 'ay-card-mint' : 'ay-card'} rounded-2xl p-4 sm:p-5 space-y-1">
        <div class="text-[11px] uppercase tracking-wider text-[#98a59b]">${item[0]}</div>
        <div class="ay-serif text-2xl font-bold ${index === 0 ? 'text-[#88f9c0]' : 'text-[#f4efe5]'}">${item[1]}</div>
        <div class="text-[11px] text-[#98a59b]">${item[2]}</div>
      </div>`).join('');
    byId('dash-charts-grid').innerHTML = `<div class="ay-card rounded-2xl p-5"><h2 class="ay-serif text-base text-[#f4d9a0]">Doanh thu lũy kế</h2><p class="ay-serif text-2xl text-[#88f9c0] mt-2">${money(data.totalRevenue)}</p></div>`;
    byId('dash-active-orders').innerHTML = (data.activeOrders || []).slice(0, 6).map(order => `
      <div class="rounded-xl bg-black/25 border border-white/10 p-3.5 flex items-center justify-between gap-3">
        <div><div class="text-xs text-[#f4d9a0]">Đơn #${order.id} · ${esc(order.name)} ${global.AnyenUI.getInvoiceStatusBadge(order.status)}</div>
          <div class="text-xs text-[#98a59b] mt-1">Bàn ${esc(order.tableCode)} · ${esc(order.date)} ${esc(order.time.slice(0, 5))} · ${money(order.total)}</div></div>
        <button type="button" onclick="openInvoiceDrawer(${order.id})" class="ay-btn-ghost px-3 py-1.5 text-xs">Mở đơn</button>
      </div>`).join('') || '<div class="text-xs text-[#98a59b]">Hiện không có đơn đang mở.</div>';
    byId('dash-audit-feed').innerHTML = (data.recentHistory || []).map(item => `
      <div class="rounded-xl bg-black/25 border border-white/5 p-3 text-xs">
        <div class="flex justify-between gap-2"><button type="button" onclick="openInvoiceDrawer(${item.orderId})" class="text-[#f4d9a0]">Đơn #${item.orderId}</button><span class="text-[10px] text-[#98a59b]">${esc(item.time)}</span></div>
        <div class="mt-1">${esc(item.previousStatus ? item.previousStatus + ' → ' : '')}${global.AnyenUI.getInvoiceStatusBadge(item.status)}</div>
        <div class="text-[11px] text-[#98a59b] mt-1">Bởi: ${esc(item.actor)}</div>
      </div>`).join('') || '<div class="text-xs text-[#98a59b]">Chưa có lịch sử xử lý.</div>';
  }

  async function renderCatalogView() {
    [menuCache, tableZonesCache] = await Promise.all([
      staffRequest('/menu'),
      staffRequest('/tables')
    ]);
    byId('catalog-zones-section').innerHTML = tableZonesCache.map(zone => `
      <div class="ay-card rounded-2xl p-5 space-y-4">
        <h2 class="ay-serif text-lg text-[#f4d9a0]">${esc(zone.name)} (${zone.tableCount || 0} bàn)</h2>
        <div class="flex flex-wrap gap-2">${(zone.tables || []).map(table =>
          `<span class="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-xs">${esc(table.code)} (${table.capacity} chỗ · ${esc(table.status)})</span>`
        ).join('')}</div>
      </div>`).join('');
    byId('catalog-menu-section').innerHTML = (menuCache.categories || []).map(category => `
      <section class="ay-card rounded-2xl p-5 space-y-4">
        <div class="flex items-center justify-between border-b border-white/10 pb-3"><h2 class="ay-serif text-lg text-[#f4d9a0]">${esc(category.name)}</h2><span class="text-xs text-[#98a59b]">${category.dishes.length} món</span></div>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">${category.dishes.map(dish => `
          <article class="rounded-xl bg-black/30 border border-white/10 overflow-hidden">
            <div class="h-32 overflow-hidden border-b border-white/10">${global.AnyenUI.renderDishVisual({ten_mon: dish.name, hinh_anh: dish.image}, category.name)}</div>
            <div class="p-3.5 space-y-1"><div class="flex justify-between gap-2"><h3 class="text-sm font-semibold">${esc(dish.name)}</h3><strong class="text-xs text-[#88f9c0]">${money(dish.price)}</strong></div><p class="text-xs text-[#98a59b]">${esc(dish.description || '')}</p></div>
            <div class="px-3.5 py-2.5 border-t border-white/5 text-xs ${dish.available ? 'text-[#88f9c0]' : 'text-rose-300'}">${dish.available ? 'Đang phục vụ' : 'Tạm ngưng'}</div>
          </article>`).join('')}</div>
      </section>`).join('');
  }

  async function renderStaffView() {
    if (staff.role !== 'Quản lý') return;
    employeesCache = await staffRequest('/employees');
    byId('staff-members-grid').innerHTML = employeesCache.map(employee => `
      <article class="ay-card rounded-2xl p-4 space-y-3">
        <div class="flex items-start justify-between gap-2"><div><h3 class="ay-serif text-lg">${esc(employee.name)}</h3><div class="text-xs text-[#88f9c0]">${esc(employee.jobTitle || 'Nhân viên')}</div></div>${global.AnyenUI.getRoleBadge(employee.role)}</div>
        <div class="text-xs text-[#98a59b] space-y-1"><div>Email: ${esc(employee.email)}</div><div>SĐT: ${esc(employee.phone || '—')} · Vào làm: ${esc(employee.hiredAt || '—')}</div></div>
        <div class="flex items-center justify-between gap-2"><span class="ay-badge ${employee.active ? 'ay-badge-mint' : 'ay-badge-rose'}">${employee.active ? 'Hoạt động' : 'Đang khóa'}</span><button type="button" onclick="openEmployeeForm(${employee.id})" class="ay-btn-ghost px-3 py-1.5 text-xs">Chỉnh sửa</button></div>
      </article>`).join('') || '<div class="ay-card rounded-xl p-6 text-xs text-[#98a59b]">Chưa có nhân viên.</div>';
    byId('accounts-table-wrap').innerHTML = `<table class="w-full text-left border-collapse text-xs">
      <thead class="text-[#f4d9a0] border-b border-white/10"><tr><th class="py-2.5 px-3">Email</th><th class="py-2.5 px-3">Vai trò</th><th class="py-2.5 px-3">Trạng thái</th><th class="py-2.5 px-3">Đăng nhập gần nhất</th><th class="py-2.5 px-3 text-right">Thao tác</th></tr></thead>
      <tbody class="divide-y divide-white/5">${employeesCache.map(employee => `<tr>
        <td class="py-2.5 px-3">${esc(employee.email)}</td><td class="py-2.5 px-3">${esc(employee.role)}</td><td class="py-2.5 px-3">${employee.active ? 'Hoạt động' : 'Đang khóa'}</td>
        <td class="py-2.5 px-3 text-[#98a59b]">${esc(employee.lastLogin || '—')}</td><td class="py-2.5 px-3 text-right"><button type="button" onclick="openEmployeeForm(${employee.id})" class="ay-btn-ghost px-2.5 py-1">Quản lý</button></td>
      </tr>`).join('')}</tbody></table>`;
  }

  async function openNewBookingModal(preselectedTableId) {
    try {
      tableZonesCache = await staffRequest('/tables');
      const tables = tableZonesCache.flatMap(zone => (zone.tables || [])
        .filter(table => table.status !== 'Bảo trì' && zone.active)
        .map(table => ({ ...table, zoneName: zone.name })));
      byId('nb-date').value = today();
      byId('nb-time').value = '18:30';
      byId('nb-guests').value = '4';
      byId('nb-name').value = '';
      byId('nb-phone').value = '';
      byId('nb-note').value = '';
      byId('nb-table').innerHTML = tables.map(table =>
        `<option value="${esc(table.code)}" ${Number(preselectedTableId) === table.id ? 'selected' : ''}>Bàn ${esc(table.code)} (${table.capacity} chỗ) — ${esc(table.zoneName)}</option>`
      ).join('');
      byId('nb-status').value = preselectedTableId ? 'Đang phục vụ' : 'Đã xác nhận';
      byId('new-booking-modal').classList.remove('hidden');
      byId('new-booking-modal').classList.add('flex');
    } catch (error) {
      showError(error);
    }
  }

  function closeNewBookingModal() {
    byId('new-booking-modal').classList.add('hidden');
    byId('new-booking-modal').classList.remove('flex');
  }

  function newIdempotencyKey() {
    if (global.crypto.randomUUID) return global.crypto.randomUUID();
    const bytes = global.crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  async function submitNewBookingModal(event) {
    event.preventDefault();
    const payload = {
      date: byId('nb-date').value,
      time: byId('nb-time').value,
      guests: Number(byId('nb-guests').value),
      table: byId('nb-table').value,
      name: byId('nb-name').value.trim(),
      phone: byId('nb-phone').value.trim(),
      note: byId('nb-note').value.trim()
    };
    try {
      await api.ensureSqlServer();
      const created = await api.request('/reservations', {
        method: 'POST',
        headers: api.writeHeaders({ 'Idempotency-Key': newIdempotencyKey() }),
        body: JSON.stringify(payload)
      });
      closeNewBookingModal();
      await renderOrdersView();
      const order = ordersCache.find(item => item.bookingCode === created.receipt);
      if (order) {
        const initial = byId('nb-status').value;
        if (initial === 'Đã xác nhận' || initial === 'Đang phục vụ') {
          await staffRequest(`/orders/${order.id}/status`, 'POST', { status: 'Đã xác nhận' });
        }
        if (initial === 'Đang phục vụ') {
          await staffRequest(`/orders/${order.id}/status`, 'POST', { status: 'Đang phục vụ' });
        }
        global.AnyenUI.showToast(`Đã tạo đơn #${order.id} cho bàn ${order.tableCode}.`);
        await refreshActiveViews();
        await openInvoiceDrawer(order.id);
      } else {
        global.AnyenUI.showToast('Đã tạo đặt bàn; hãy tải lại danh sách để mở hóa đơn.');
      }
    } catch (error) {
      showError(error);
    }
  }

  async function openInvoiceDrawer(orderId) {
    openOrderId = Number(orderId);
    byId('invoice-drawer').classList.remove('hidden');
    byId('invoice-drawer').classList.add('flex');
    await loadInvoice();
  }

  async function loadInvoice() {
    if (!openOrderId) return;
    try {
      orderCache = await staffRequest(`/orders/${openOrderId}`);
      await renderInvoiceDrawerBody();
    } catch (error) {
      showError(error);
      if (error.status === 404) closeInvoiceDrawer();
    }
  }

  function closeInvoiceDrawer() {
    openOrderId = null;
    orderCache = null;
    byId('invoice-drawer').classList.add('hidden');
    byId('invoice-drawer').classList.remove('flex');
  }

  async function renderInvoiceDrawerBody() {
    const order = orderCache;
    if (!order) return;
    if (!menuCache.categories?.length) menuCache = await staffRequest('/menu');
    const dishes = menuCache.categories.flatMap(category => category.dishes
      .filter(dish => dish.available).map(dish => ({ ...dish, categoryName: category.name })));
    const locked = ['Đã thanh toán', 'Đã hủy'].includes(order.status);
    const canEditItems = ['Đã xác nhận', 'Đang phục vụ'].includes(order.status);
    const nextStatus = {
      'Chờ xác nhận': 'Đã xác nhận',
      'Đã xác nhận': 'Đang phục vụ'
    }[order.status];
    byId('drawer-invoice-badge').textContent = `Đơn #${order.id} · ${order.bookingCode} · ${order.date} lúc ${order.time.slice(0, 5)} · ${order.guestCount} khách`;
    byId('drawer-invoice-title').textContent = `${order.name} — Bàn ${order.tableCode}`;
    byId('drawer-invoice-body').innerHTML = `
      <section class="ay-card rounded-2xl p-4 space-y-4">
        <div class="flex justify-between items-center gap-2"><span>${global.AnyenUI.getInvoiceStatusBadge(order.status)}</span><span class="text-xs text-[#98a59b]">${esc(order.zoneName)}</span></div>
        ${locked ? `<div class="text-xs text-[#98a59b]">${order.status === 'Đã thanh toán' ? 'Hóa đơn đã chốt; không thể chỉnh sửa.' : 'Đơn đã hủy; chỉ xem thông tin.'}</div>` : `
          <label class="block text-xs">Voucher hội viên
            <select class="ay-select" onchange="drawerVoucher(this.value)"><option value="">Không áp dụng</option>
              ${(order.vouchers || []).map(voucher => `<option value="${esc(voucher.walletId)}" ${voucher.walletId === order.walletVoucherId ? 'selected' : ''}>${esc(voucher.code)} · ${esc(voucher.description || '')} (đơn từ ${money(voucher.minimumOrder)})</option>`).join('')}
            </select>
          </label>
          <div class="flex flex-wrap gap-2">
            ${nextStatus ? `<button type="button" onclick="drawerTransitionWithConfirm('${nextStatus}')" class="ay-btn-primary px-4 py-2 text-xs">${nextStatus === 'Đã xác nhận' ? 'Xác nhận giữ bàn →' : 'Khách vào bàn →'}</button>` : ''}
            ${order.status === 'Đang phục vụ' ? `<button type="button" onclick="drawerCheckoutOrder()" class="ay-btn-primary px-4 py-2 text-xs">Thanh toán &amp; Chốt đơn →</button>` : ''}
            ${order.status !== 'Đang phục vụ' ? `<button type="button" onclick="drawerCancelOrder()" class="px-3.5 py-2 rounded-xl text-xs bg-rose-950/60 text-rose-200 border border-rose-500/40">Hủy đơn</button>` : ''}
          </div>
        `}
      </section>
      <section class="ay-card rounded-2xl p-4 space-y-3">
        <div class="flex items-center justify-between"><div><h3 class="ay-serif text-base text-[#f4d9a0]">Các món trong hóa đơn</h3><p class="text-[11px] text-[#98a59b]">Mọi số lượng và tổng tiền đều được tính ở máy chủ.</p></div></div>
        <div class="rounded-xl bg-black/25 border border-white/5 divide-y divide-white/5">
          ${(order.items || []).map(item => `<div class="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
            <div><div class="font-medium">${esc(item.name)}</div><div class="text-[11px] text-[#98a59b]">${money(item.unitPrice)} / phần</div></div>
            <div class="flex items-center gap-2"><span>× ${item.quantity}</span><strong class="text-[#f4d9a0]">${money(item.lineTotal)}</strong>
              ${canEditItems ? `<button type="button" onclick="changeInvoiceItem(${item.dishId}, ${item.quantity - 1})" class="ay-btn-ghost px-2">−</button><button type="button" onclick="changeInvoiceItem(${item.dishId}, ${item.quantity + 1})" class="ay-btn-ghost px-2">+</button><button type="button" onclick="removeInvoiceItem(${item.dishId})" class="text-rose-300 px-1">×</button>` : ''}
            </div></div>`).join('') || '<div class="p-4 text-center text-xs text-[#98a59b]">Chưa có món nào trong đơn.</div>'}
        </div>
        ${canEditItems ? `<div class="grid grid-cols-1 sm:grid-cols-[1fr_90px_auto] gap-2">
          <select id="drawer-add-dish" class="ay-select text-xs">${dishes.map(dish => `<option value="${dish.id}">${esc(dish.name)} · ${money(dish.price)}</option>`).join('')}</select>
          <input id="drawer-add-quantity" type="number" min="1" max="1000" value="1" class="ay-input text-xs">
          <button type="button" onclick="addInvoiceItem()" class="ay-btn-ghost px-3 py-2 text-xs">Thêm món</button>
        </div>` : ''}
        <div class="pt-2 space-y-1.5 text-xs">
          <div class="flex justify-between text-[#98a59b]"><span>Tạm tính</span><span class="text-[#f4efe5]">${money(order.subtotal)}</span></div>
          <div class="flex justify-between text-[#98a59b]"><span>Giảm giá ${order.voucherCode ? '(' + esc(order.voucherCode) + ')' : ''}</span><span class="text-[#88f9c0]">−${money(order.discount)}</span></div>
          <div class="flex justify-between text-sm font-bold pt-2 border-t border-white/10"><span class="text-[#f4d9a0]">Tổng thanh toán</span><span class="text-[#88f9c0]">${money(order.total)}</span></div>
        </div>
        ${order.status === 'Đang phục vụ' ? `<label class="block text-xs">Phương thức thanh toán<select id="drawer-payment-select" class="ay-select">${paymentMethods.map(method => `<option value="${esc(method)}" ${order.paymentMethod === method ? 'selected' : ''}>${esc(method)}</option>`).join('')}</select></label>` : ''}
      </section>
      <section class="ay-card rounded-2xl p-4 space-y-2.5"><h3 class="ay-serif text-base text-[#f4d9a0]">Nhật ký phục vụ</h3>
        ${(order.history || []).map(item => `<div class="rounded-xl bg-black/25 border border-white/5 px-3 py-2 text-xs flex justify-between gap-2"><span>${esc(item.previousStatus ? item.previousStatus + ' → ' : '')}${esc(item.status)} · ${esc(item.actor)}</span><span class="text-[11px] text-[#98a59b]">${esc(item.time)}</span></div>`).join('') || '<div class="text-xs text-[#98a59b]">Chưa có nhật ký.</div>'}
      </section>`;
  }

  async function addInvoiceItem() {
    const dishId = Number(byId('drawer-add-dish').value);
    const quantity = Number(byId('drawer-add-quantity').value);
    try {
      await staffRequest(`/orders/${openOrderId}/items`, 'POST', { dishId, quantity });
      await reloadOrderAndViews();
      global.AnyenUI.showToast('Đã thêm món vào hóa đơn.');
    } catch (error) {
      showError(error);
    }
  }

  async function changeInvoiceItem(dishId, quantity) {
    if (quantity < 1) return removeInvoiceItem(dishId);
    try {
      await staffRequest(`/orders/${openOrderId}/items/${dishId}/quantity`, 'POST', { quantity });
      await reloadOrderAndViews();
    } catch (error) {
      showError(error);
    }
  }

  async function removeInvoiceItem(dishId) {
    global.AnyenUI.openConfirmDialog({
      title: 'Xóa món khỏi hóa đơn',
      message: 'Bạn có chắc muốn xóa món này khỏi hóa đơn?',
      okLabel: 'Xóa món',
      onConfirm: async () => {
        try {
          await staffRequest(`/orders/${openOrderId}/items/${dishId}/remove`, 'POST', {});
          await reloadOrderAndViews();
          global.AnyenUI.showToast('Đã xóa món khỏi hóa đơn.');
        } catch (error) {
          showError(error);
        }
      }
    });
  }

  async function drawerVoucher(walletVoucherId) {
    try {
      await staffRequest(`/orders/${openOrderId}/voucher`, 'POST', { walletVoucherId });
      await reloadOrderAndViews();
    } catch (error) {
      showError(error);
      await loadInvoice();
    }
  }

  async function drawerTransitionWithConfirm(status) {
    global.AnyenUI.openConfirmDialog({
      title: 'Cập nhật trạng thái đơn',
      message: `Chuyển hóa đơn sang "${status}"?`,
      danger: false,
      onConfirm: async () => {
        try {
          await staffRequest(`/orders/${openOrderId}/status`, 'POST', { status });
          await reloadOrderAndViews();
          global.AnyenUI.showToast(`Đã chuyển đơn sang "${status}".`);
        } catch (error) {
          showError(error);
        }
      }
    });
  }

  async function drawerCancelOrder() {
    global.AnyenUI.openConfirmDialog({
      title: 'Hủy đơn đặt bàn',
      message: 'Bạn có chắc muốn hủy đơn này? Thao tác này không thể hoàn tác.',
      okLabel: 'Hủy đơn',
      onConfirm: async () => {
        try {
          await staffRequest(`/orders/${openOrderId}/status`, 'POST', { status: 'Đã hủy' });
          await reloadOrderAndViews();
          global.AnyenUI.showToast('Đã hủy đơn.');
        } catch (error) {
          showError(error);
        }
      }
    });
  }

  async function drawerCheckoutOrder() {
    const method = byId('drawer-payment-select').value;
    global.AnyenUI.openConfirmDialog({
      title: 'Xác nhận thanh toán',
      message: `Thu ${money(orderCache.total)} qua ${method}. Hóa đơn sẽ được khóa sau khi thanh toán.`,
      danger: false,
      okLabel: 'Thanh toán',
      onConfirm: async () => {
        try {
          const result = await staffRequest(`/orders/${openOrderId}/pay`, 'POST', { paymentMethod: method });
          await reloadOrderAndViews();
          global.AnyenUI.showToast(`Thanh toán thành công. Cộng ${result.pointsAwarded} điểm thưởng.`);
        } catch (error) {
          showError(error);
        }
      }
    });
  }

  async function reloadOrderAndViews() {
    await loadInvoice();
    await refreshActiveViews();
  }

  async function refreshActiveViews() {
    if (currentView === 'map') await renderFloorMap();
    if (currentView === 'orders') await renderOrdersView();
    if (currentView === 'customers') await renderCustomersView();
    if (currentView === 'dashboard') await renderDashboardView();
    if (currentView === 'catalog') await renderCatalogView();
    if (currentView === 'staff') await renderStaffView();
  }

  function openEmployeeForm(employeeId) {
    if (staff?.role !== 'Quản lý') return;
    employeeIdEditing = employeeId == null ? null : Number(employeeId);
    const form = byId('employee-form');
    form.reset();
    const employee = employeesCache.find(item => item.id === employeeIdEditing);
    byId('employee-form-title').textContent = employee ? 'Cập nhật nhân viên' : 'Thêm nhân viên';
    form.elements.email.required = !employee;
    form.elements.email.disabled = Boolean(employee);
    form.elements.password.required = !employee;
    byId('employee-password-help').textContent = employee ? '(để trống nếu không đổi)' : '(tối thiểu 12 ký tự)';
    byId('employee-active-field').classList.toggle('hidden', !employee);
    byId('employee-active-field').classList.toggle('flex', Boolean(employee));
    if (employee) {
      form.elements.name.value = employee.name;
      form.elements.email.value = employee.email;
      form.elements.phone.value = employee.phone || '';
      form.elements.jobTitle.value = employee.jobTitle || '';
      form.elements.role.value = employee.role;
      form.elements.active.checked = employee.active;
    }
    byId('employee-editor').classList.remove('hidden');
    byId('employee-editor').classList.add('flex');
  }

  function closeEmployeeForm() {
    byId('employee-editor').classList.add('hidden');
    byId('employee-editor').classList.remove('flex');
    employeeIdEditing = null;
  }

  async function submitEmployeeForm(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form).entries());
    fields.active = form.elements.active.checked;
    if (!employeeIdEditing) fields.active = true;
    const employeeId = employeeIdEditing;
    try {
      await staffRequest(employeeId ? `/employees/${employeeId}` : '/employees', 'POST', fields);
      closeEmployeeForm();
      await renderStaffView();
      global.AnyenUI.showToast(employeeId ? 'Đã cập nhật nhân viên.' : 'Đã tạo tài khoản nhân viên.');
    } catch (error) {
      showError(error);
    }
  }

  function scheduleSearch(render) {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => render().catch(showError), 150);
  }

  document.addEventListener('click', event => {
    const filter = event.target.closest('[data-order-filter]');
    if (filter) {
      ordersStatusFilter = filter.dataset.orderFilter;
      renderOrdersView().catch(showError);
      return;
    }
    const button = event.target.closest('[data-order-id]');
    if (button) openInvoiceDrawer(Number(button.dataset.orderId));
  });
  byId('gate-login-form').addEventListener('submit', handleGateLogin);
  byId('employee-form').addEventListener('submit', submitEmployeeForm);
  byId('new-booking-modal').addEventListener('click', event => {
    if (event.target === byId('new-booking-modal')) closeNewBookingModal();
  });
  byId('employee-editor').addEventListener('click', event => {
    if (event.target === byId('employee-editor')) closeEmployeeForm();
  });
  global.AnyenUI.bindDialog('invoice-drawer', closeInvoiceDrawer);
  global.AnyenUI.bindDialog('new-booking-modal', closeNewBookingModal);

  Object.assign(global, {
    handleGateLogin,
    switchWorkspaceView,
    scheduleSearch,
    renderOrdersView,
    renderCustomersView,
    openNewBookingModal,
    closeNewBookingModal,
    submitNewBookingModal,
    openInvoiceDrawer,
    closeInvoiceDrawer,
    addInvoiceItem,
    changeInvoiceItem,
    removeInvoiceItem,
    exchangeForMember,
    drawerVoucher,
    drawerTransitionWithConfirm,
    drawerCancelOrder,
    drawerCheckoutOrder,
    openEmployeeForm,
    closeEmployeeForm
  });

  staffApi.restore().then(profile => bootWorkspace(profile)).catch(error => showGate(error.message));
})(window);
