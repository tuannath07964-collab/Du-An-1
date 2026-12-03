    function renderOrdersView() {
      const invoices = AnyenDB.getVisibleRowsForTable('HOA_DON');
      const tableById = new Map(AnyenDB.getVisibleRowsForTable('BAN').map(table => [Number(table.id), table]));
      const zoneById = new Map(AnyenDB.getVisibleRowsForTable('KHU_VUC').map(zone => [Number(zone.id), zone]));
      const itemCounts = new Map();
      for (const detail of AnyenDB.getVisibleRowsForTable('CHI_TIET_HOA_DON')) {
        const id = Number(detail.hoa_don_id);
        itemCounts.set(id, (itemCounts.get(id) || 0) + 1);
      }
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
          <button type="button" data-order-filter="${AnyenDB.escapeHtml(item.id)}"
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
        const tb = tableById.get(Number(hd.ban_id));
        return `${hd.id} ${hd.ma_dat_ban} ${hd.ten_lien_he} ${hd.sdt_lien_he} ${tb ? tb.so_ban : ''} ${hd.ngay_dat}`.toLowerCase().includes(query);
      }).slice().sort(function (a, b) { return Number(b.id) - Number(a.id); });

      const visible = pageOf(filtered, 'orders-pages', ordersStatusFilter + ':' + query, renderOrdersView);
      const grid = document.getElementById('orders-list-grid');
      if (filtered.length === 0) {
        grid.innerHTML = '<div class="md:col-span-2 ay-card rounded-2xl p-10 text-center text-sm text-[#98a59b]">Không có đơn phù hợp bộ lọc.</div>';
        return;
      }

      grid.innerHTML = visible.map(function (hd) {
        const tb = tableById.get(Number(hd.ban_id));
        const zone = tb ? zoneById.get(Number(tb.khu_vuc_id)) : null;
        const itemCount = itemCounts.get(Number(hd.id)) || 0;
        const isLocked = hd.trang_thai === 'Đã thanh toán' || hd.trang_thai === 'Đã hủy';

        let quickNextBtn = '';
        if (hd.trang_thai === 'Chờ xác nhận') {
          quickNextBtn = `<button type="button" data-order-id="${Number(hd.id)}" data-status="Đã xác nhận" class="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/35 text-xs font-semibold cursor-pointer">Xác nhận giữ bàn</button>`;
        } else if (hd.trang_thai === 'Đã xác nhận') {
          quickNextBtn = `<button type="button" data-order-id="${Number(hd.id)}" data-status="Đang phục vụ" class="px-3 py-1.5 rounded-xl bg-[#88f9c0]/15 hover:bg-[#88f9c0]/25 text-[#88f9c0] border border-[#88f9c0]/35 text-xs font-semibold cursor-pointer">Khách vào bàn</button>`;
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
              <span class="text-xs text-[#98a59b]">${itemCount} món đã gọi</span>
              <div class="flex items-center gap-2">
                ${quickNextBtn}
                <button type="button" data-order-id="${Number(hd.id)}" class="${isLocked ? 'ay-btn-ghost' : 'ay-btn-primary'} px-4 py-1.5 text-xs">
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

    document.getElementById('view-orders').addEventListener('click', event => {
      const filter = event.target.closest('[data-order-filter]');
      if (filter) {
        ordersStatusFilter = filter.dataset.orderFilter;
        renderOrdersView();
        return;
      }
      const button = event.target.closest('[data-order-id]');
      if (!button) return;
      const id = Number(button.dataset.orderId);
      if (button.dataset.status) quickTransition(id, button.dataset.status);
      else openInvoiceDrawer(id);
    });
