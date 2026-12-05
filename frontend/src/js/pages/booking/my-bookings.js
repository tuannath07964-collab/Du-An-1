    let currentBookingLookup = null;

    function renderMyBookings() {
      const headerCard = document.getElementById('mine-header-card');
      const listEl = document.getElementById('mine-bookings-list');
      headerCard.innerHTML = `
        <div class="flex flex-col gap-4">
          <div class="space-y-1">
            <h2 class="ay-serif text-xl text-[#f4d9a0]">Tra cứu lịch hẹn bằng mã phiếu và số điện thoại</h2>
            <p class="text-xs text-[#98a59b]">Thông tin được kiểm tra trực tiếp với máy chủ; trình duyệt không lưu mã phiếu hoặc số điện thoại.</p>
          </div>
          <form class="booking-lookup" onsubmit="event.preventDefault();lookupByPhone()">
            <label>Mã phiếu<input id="lookup-code-input" value="${BookingUtils.escapeHtml(bookingCodeQuery)}" class="ay-input" autocomplete="off" required></label>
            <label>Số điện thoại<input id="lookup-phone-input" type="tel" value="${BookingUtils.escapeHtml(phoneLookupQuery)}" class="ay-input" autocomplete="tel" required></label>
            <button type="submit" class="ay-btn-primary px-4 py-2 text-xs">Tra cứu</button>
          </form>
        </div>`;

      if (!currentBookingLookup) {
        listEl.innerHTML = `
          <div class="ay-card rounded-2xl p-10 text-center space-y-3">
            <p class="text-sm text-[#98a59b]">Nhập mã phiếu và số điện thoại đã dùng để đặt bàn.</p>
            <button type="button" onclick="switchSubTab('reserve')" class="ay-btn-primary px-4 py-2 text-xs">Đặt bàn mới</button>
          </div>`;
        return;
      }

      const row = currentBookingLookup;
      const [date, time] = row.arrival.split('T');
      const canCancel = row.status === 'pending';
      listEl.innerHTML = `
        <article class="ay-card rounded-2xl p-5 space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="space-y-2">
              <p class="text-xs text-[#f4efe5]">${BookingUtils.escapeHtml(row.name)}</p>
              <div class="flex items-center gap-2 flex-wrap">
                <span class="text-xs px-2.5 py-0.5 rounded-md bg-white/10 text-[#f4d9a0] font-semibold">
                  Mã ${BookingUtils.escapeHtml(row.receipt)}
                </span>
                ${AnyenUI.getInvoiceStatusBadge(
                  row.status === 'pending' ? 'Chờ xác nhận' :
                    row.status === 'cancelled' ? 'Đã hủy' : 'Đã xác nhận')}
                <span class="text-xs text-[#98a59b]">${BookingUtils.escapeHtml(date)} · ${BookingUtils.escapeHtml(time.slice(0, 5))} · ${row.guests} khách</span>
              </div>
              <div class="text-sm font-semibold text-[#f4efe5]">Bàn ${BookingUtils.escapeHtml(row.table)}</div>
            </div>
            ${canCancel ? `
              <button type="button" onclick="cancelMyBooking('${BookingUtils.escapeHtml(row.receipt)}')"
                      class="px-3 py-1.5 rounded-xl text-xs bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 border border-rose-500/40 cursor-pointer">
                Hủy đặt bàn
              </button>` : ''}
          </div>
        </article>`;
    }

    async function lookupByPhone() {
      bookingCodeQuery = document.getElementById('lookup-code-input').value.trim();
      phoneLookupQuery = document.getElementById('lookup-phone-input').value.trim();
      currentBookingLookup = null;
      renderMyBookings();
      try {
        currentBookingLookup = await BookingApi.lookup(bookingCodeQuery, phoneLookupQuery);
        renderMyBookings();
      } catch (error) {
        renderMyBookings();
        AnyenUI.showToast(error.message, 'error');
      }
    }

    function cancelMyBooking(receipt) {
      AnyenUI.openConfirmDialog({
        title: 'Hủy yêu cầu đặt bàn',
        message: 'Bạn có chắc muốn hủy đặt bàn này không?',
        okLabel: 'Xác nhận hủy',
        onConfirm: async function () {
          try {
            currentBookingLookup = await BookingApi.cancel(receipt, phoneLookupQuery);
            currentBookingLookup = await BookingApi.lookup(receipt, phoneLookupQuery);
            AnyenUI.showToast('Đã hủy đặt bàn.');
            renderMyBookings();
            handleSlotChange();
          } catch (error) {
            AnyenUI.showToast(error.message, 'error');
          }
        }
      });
    }
