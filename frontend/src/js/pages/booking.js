    let selectedBanId = null;
    let activePreorderCatId = 'ALL';
    let cart = {};
    let phoneLookupQuery = '';
    let bookingCodeQuery = '';

    function switchSubTab(tab) {
      if (tab === 'mine' && location.hash !== '#mine') history.replaceState(null, '', '#mine');
      if (tab === 'reserve' && location.hash === '#mine') history.replaceState(null, '', location.pathname + location.search);
      const panels = {
        reserve: document.getElementById('panel-reserve'),
        mine: document.getElementById('panel-mine')
      };
      const buttons = {
        reserve: document.getElementById('subtab-reserve'),
        mine: document.getElementById('subtab-mine')
      };

      Object.keys(panels).forEach(function (k) {
        if (k === tab) {
          panels[k].classList.remove('hidden');
          buttons[k].className = 'px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer bg-[#88f9c0] text-[#0b140e]';
        } else {
          panels[k].classList.add('hidden');
          buttons[k].className = 'px-4 py-2 rounded-xl text-xs font-medium transition cursor-pointer text-[#98a59b] hover:text-[#f4efe5]';
        }
      });

      document.getElementById('ay-top-nav').innerHTML = AnyenUI.renderTopNav(tab === 'mine' ? 'mine' : 'booking');
      AnyenUI.bindTopNavEvents(function () { window.location.reload(); });

      if (tab === 'mine') {
        renderMyBookings();
        document.getElementById('receipt-' + bookingCodeQuery)?.scrollIntoView({ block: 'nearest' });
      }
      if (tab === 'reserve') {
        renderZoneTables();
        renderPreorderDishes();
        updateSummary();
      }
    }

    function submitFullReservation(event) {
      event.preventDefault();
      return AnyenDB.withWriteLock(() => {
        const items = Object.keys(cart).map(function (id) {
          return { mon_an_id: Number(id), so_luong: cart[id] };
        });

        const res = AnyenDB.createReservation({
          ho_ten: document.getElementById('guest-name').value,
          so_dien_thoai: document.getElementById('guest-phone').value,
          ghi_chu: document.getElementById('guest-note').value,
          ngay_dat: document.getElementById('res-date').value,
          gio_den: document.getElementById('res-time').value,
          so_nguoi: document.getElementById('res-guests').value,
          ban_id: selectedBanId,
          ma_voucher: document.getElementById('res-voucher').value,
          items: items
        });

        if (!res.ok) {
          AnyenUI.showToast(res.error, 'error');
          return;
        }

        const ctx = AnyenDB.getSessionContext();
        bookingCodeQuery = res.hoaDon.ma_dat_ban;
        if (!ctx.khachHang) {
          BookingReceipt.remember(res.hoaDon);
          phoneLookupQuery = res.hoaDon.sdt_lien_he;
        }

        cart = {};
        renderPreorderDishes();
        renderZoneTables();
        updateSummary();

        const hd = res.hoaDon;
        document.getElementById('success-modal-body').innerHTML = `
          <div class="rounded-2xl bg-[#88f9c0]/10 border border-[#88f9c0]/30 p-4 space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-xs text-[#88f9c0] font-semibold">Mã phiếu <strong id="success-booking-code">${AnyenDB.escapeHtml(hd.ma_dat_ban)}</strong></span>
              ${AnyenUI.getInvoiceStatusBadge(hd.trang_thai)}
            </div>
            <div class="ay-serif text-xl text-[#f4efe5]">${AnyenDB.escapeHtml(hd.ten_lien_he)} · Bàn ${AnyenDB.escapeHtml(res.ban.so_ban)}</div>
            <div class="text-xs text-[#c4cec6]">
              Thời gian: <strong>${AnyenDB.escapeHtml(hd.ngay_dat)}</strong> lúc <strong>${AnyenDB.escapeHtml(hd.gio_den.slice(0, 5))}</strong> · ${hd.so_nguoi} khách
            </div>
            ${hd.tong_thanh_toan > 0 ? `<div class="text-xs text-[#f4d9a0] pt-1">Tạm tính món đặt trước: ${AnyenDB.formatCurrency(hd.tong_thanh_toan)}</div>` : ''}
          </div>
          <p class="text-xs text-[#98a59b] leading-relaxed">
            Lưu mã phiếu để tra lại lịch hẹn bằng số điện thoại đã đặt bàn.
          </p>
        `;

        const modal = document.getElementById('booking-success-modal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        AnyenUI.showToast(`Đặt bàn #${hd.id} thành công!`);
      });
    }

    function closeSuccessModal() {
      const modal = document.getElementById('booking-success-modal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    // =========================================================================
    // TAB 2: LỊCH HẸN CỦA TÔI & HỘI VIÊN
    // =========================================================================
    function applyHashRoute() {
      if (window.location.hash === '#mine') {
        switchSubTab('mine');
      } else {
        switchSubTab('reserve');
        if (['#menu', '#step-menu'].includes(window.location.hash)) {
          setTimeout(function () {
            const el = document.getElementById('step-menu');
            if (el) el.scrollIntoView({ behavior: 'smooth' });
          }, 150);
        }
      }
    }

  window.addEventListener('storage', e => {
    if (e.key === AnyenDB.STORAGE_KEY || e.key === null) {
      const fields = ['lookup-code-input', 'lookup-phone-input'].map(id => [id, document.getElementById(id)?.value]);
      handleSlotChange(); renderPreorderDishes(); renderMyBookings();
      for (const [id,value] of fields) if (value !== undefined && document.getElementById(id)) document.getElementById(id).value = value;
    }
  });
  window.addEventListener('pageshow', e => { if (e.persisted) handleSlotChange(); });
    (function init() {
      const params = new URLSearchParams(window.location.search);
      bookingCodeQuery = (params.get('code') || '').trim();
      const phoneParam = bookingCodeQuery ? BookingReceipt.phone(bookingCodeQuery) : '';
      const zoneParam = params.get('zone');

      document.getElementById('ay-top-nav').innerHTML = AnyenUI.renderTopNav(window.location.hash === '#mine' ? 'mine' : 'booking');
      AnyenUI.bindTopNavEvents(function () { window.location.reload(); });

      document.getElementById('res-date').value = AnyenDB.formatDate(new Date());
      refreshTimeOptions();

      const ctx = AnyenDB.getSessionContext();
      if (ctx.khachHang) {
        document.getElementById('guest-name').value = ctx.khachHang.ho_ten || '';
        document.getElementById('guest-phone').value = ctx.khachHang.so_dien_thoai || '';
      } else if (phoneParam) {
        phoneLookupQuery = phoneParam;
        document.getElementById('guest-phone').value = phoneParam;
      }

      if (zoneParam) {
        const slot = getSelectedSlot();
        const zoneTables = AnyenDB.getBookableTables().filter(function (b) {
          return Number(b.khu_vuc_id) === Number(zoneParam) &&
            Number(b.suc_chua) >= slot.guests &&
            AnyenDB.isTableFree(b.id, slot.ngayDat, slot.gioDen);
        }).sort(function (a, b) {
          return Number(a.suc_chua) - Number(b.suc_chua) || Number(a.id) - Number(b.id);
        });
        if (zoneTables.length > 0) {
          selectedBanId = Number(zoneTables[0].id);
        }
      }

      renderZoneTables();
      renderPreorderCategories();
      renderPreorderDishes();
      updateSummary();

      window.addEventListener('hashchange', applyHashRoute);
      if (window.location.hash === '#mine' || window.location.hash === '#menu') {
        applyHashRoute();
      } else if (zoneParam) {
        setTimeout(function () {
          const el = document.getElementById('step-tables');
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }, 150);
      }
    })();
  

    AnyenUI.bindDialog('booking-success-modal', closeSuccessModal);
    AnyenUI.bindDialog('table-busy-modal', closeBusyModal);
