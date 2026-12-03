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
      return AnyenDB.withWriteLock(() => {
        const code = document.getElementById('exchange-' + id).value;
        const result = AnyenDB.exchangeVoucher(id, code);
        AnyenUI.showToast(result.ok ? 'Đã đổi điểm và thêm ưu đãi vào ví hội viên.' : result.error, result.ok ? 'success' : 'warn');
        refreshAllActiveViews();
      });
    }

    function openFriendlyCustomerModal(id) {
      openEntityModal('KHACH_HANG', id);
    }

    // =======================================================================
    // VIEW 4: TỔNG QUAN DOANH THU (ADMIN)
    // =======================================================================
