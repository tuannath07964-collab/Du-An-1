    function openNewBookingModal(preselectedBanId) {
      const store = AnyenDB.getDB();
      document.getElementById('nb-date').value = AnyenDB.formatDate(new Date());
      document.getElementById('nb-time').value = '18:30';
      document.getElementById('nb-guests').value = '4';
      document.getElementById('nb-name').value = '';
      document.getElementById('nb-phone').value = '';
      document.getElementById('nb-note').value = '';

      const tables = AnyenDB.getBookableTables();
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
      return AnyenDB.withWriteLock(() => {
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
      });
    }

    // =======================================================================
    // SHARED ENTITY MODAL (HUMAN-READABLE LABELS)
    // =======================================================================
