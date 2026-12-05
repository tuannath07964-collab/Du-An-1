    let selectedTableCode = null;
    let phoneLookupQuery = '';
    let bookingCodeQuery = '';
    let pendingReservationRequest = null;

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
        renderReservationSummary();
      }
    }

    function submitFullReservation(event) {
      event.preventDefault();
      const payload = {
        date: document.getElementById('res-date').value,
        time: document.getElementById('res-time').value,
        guests: Number(document.getElementById('res-guests').value),
        table: selectedTableCode || '',
        name: document.getElementById('guest-name').value,
        phone: document.getElementById('guest-phone').value,
        note: document.getElementById('guest-note').value
      };
      const fingerprint = JSON.stringify(payload);
      if (!pendingReservationRequest || pendingReservationRequest.fingerprint !== fingerprint) {
        pendingReservationRequest = {
          fingerprint,
          key: globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function'
            ? globalThis.crypto.randomUUID()
            : Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, '0')).join('')
        };
      }

      const form = event.currentTarget;
      const submit = form.querySelector('[type="submit"]');
      submit.disabled = true;
      BookingApi.create(payload, pendingReservationRequest.key).then(row => {
        pendingReservationRequest = null;
        bookingCodeQuery = row.receipt;
        phoneLookupQuery = payload.phone;
        currentBookingLookup = { ...row, name: payload.name };

        const [date, time] = row.arrival.split('T');
        document.getElementById('success-modal-body').innerHTML = `
          <div class="rounded-2xl bg-[#88f9c0]/10 border border-[#88f9c0]/30 p-4 space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-xs text-[#88f9c0] font-semibold">Mã phiếu <strong id="success-booking-code">${BookingUtils.escapeHtml(row.receipt)}</strong></span>
              ${AnyenUI.getInvoiceStatusBadge('Chờ xác nhận')}
            </div>
            <div class="ay-serif text-xl text-[#f4efe5]">${BookingUtils.escapeHtml(payload.name)} · Bàn ${BookingUtils.escapeHtml(row.table)}</div>
            <div class="text-xs text-[#c4cec6]">
              Thời gian: <strong>${BookingUtils.escapeHtml(date)}</strong> lúc <strong>${BookingUtils.escapeHtml(time.slice(0, 5))}</strong> · ${row.guests} khách
            </div>
          </div>
          <p class="text-xs text-[#98a59b] leading-relaxed">
            Hãy lưu mã phiếu. Mã và số điện thoại không được lưu trong trình duyệt; cần nhập lại để tra cứu.
          </p>`;
        const modal = document.getElementById('booking-success-modal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        AnyenUI.showToast('Đặt bàn thành công.');
        switchSubTab('mine');
      }).catch(error => {
        AnyenUI.showToast(error.message, 'error');
      }).finally(() => {
        submit.disabled = false;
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

    window.addEventListener('pageshow', e => { if (e.persisted) handleSlotChange(); });
    (function init() {
      const params = new URLSearchParams(window.location.search);
      bookingCodeQuery = (params.get('code') || '').trim();
      const zoneParam = params.get('zone');

      document.getElementById('ay-top-nav').innerHTML = AnyenUI.renderTopNav(window.location.hash === '#mine' ? 'mine' : 'booking');
      AnyenUI.bindTopNavEvents(function () { window.location.reload(); });

      document.getElementById('res-date').value = BookingUtils.formatDate(new Date());
      refreshTimeOptions();

      if (zoneParam) {
        setPreferredBookingZone(zoneParam);
      }

      handleSlotChange();
      renderReservationSummary();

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
