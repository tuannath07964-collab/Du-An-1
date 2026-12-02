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
