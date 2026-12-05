    let bookingTableRows = [];
    let preferredZoneName = '';
    let availabilityGeneration = 0;

    function getSelectedSlot() {
      return {
        ngayDat: document.getElementById('res-date').value,
        gioDen: BookingUtils.normalizeTime(document.getElementById('res-time').value),
        guests: parseInt(document.getElementById('res-guests').value, 10) || 2
      };
    }

    function getSelectedBookingTable() {
      return bookingTableRows.find(table => table.code === selectedTableCode) || null;
    }

    function setPreferredBookingZone(name) {
      preferredZoneName = name || '';
    }

    function refreshTimeOptions() {
      const now = new Date();
      const today = BookingUtils.formatDate(now);
      const date = document.getElementById('res-date');
      const time = document.getElementById('res-time');
      date.min = today;
      for (const opt of time.options) opt.disabled = date.value === today && opt.value < now.toTimeString().slice(0, 5);
      if (!time.value || time.selectedOptions[0].disabled) {
        time.value = Array.from(time.options).find(opt => !opt.disabled)?.value || '';
      }
    }

    async function handleSlotChange() {
      refreshTimeOptions();
      const slot = getSelectedSlot();
      const run = ++availabilityGeneration;
      const container = document.getElementById('booking-zones-list');
      if (!slot.ngayDat || !slot.gioDen || slot.ngayDat < document.getElementById('res-date').min) {
        bookingTableRows = [];
        selectedTableCode = null;
        container.textContent = 'Vui lòng chọn ngày và khung giờ còn nhận đặt bàn.';
        renderReservationSummary();
        return;
      }

      container.textContent = 'Đang tải tình trạng bàn...';
      try {
        const rows = await BookingApi.tables({
          date: slot.ngayDat,
          time: slot.gioDen,
          guests: slot.guests
        });
        if (run !== availabilityGeneration) return;
        bookingTableRows = rows;
        const selected = getSelectedBookingTable();
        if (!selected || selected.status !== 'free' || selected.capacity < slot.guests) {
          const free = rows.filter(table => table.status === 'free' && table.capacity >= slot.guests);
          const preferred = free.find(table =>
            table.zone === preferredZoneName || String(table.zoneId) === preferredZoneName);
          selectedTableCode = (preferred || free[0] || {}).code || null;
        }
        preferredZoneName = '';
        renderZoneTables();
        renderReservationSummary();
      } catch (error) {
        if (run !== availabilityGeneration) return;
        bookingTableRows = [];
        selectedTableCode = null;
        container.textContent = 'Không tải được danh sách bàn từ máy chủ.';
        AnyenUI.showToast(error.message, 'error');
        renderReservationSummary();
      }
    }

    for (const id of ['res-date', 'res-time', 'res-guests']) {
      document.getElementById(id).addEventListener('change', handleSlotChange);
    }
    document.getElementById('booking-zones-list').addEventListener('click', event => {
      const button = event.target.closest('button[data-table-code]');
      if (button) selectTableCard(button.dataset.tableCode);
    });

    function selectTableCard(code) {
      const table = bookingTableRows.find(row => row.code === code);
      if (!table) return;
      if (table.capacity < getSelectedSlot().guests) {
        AnyenUI.showToast('Bàn không đủ chỗ cho số khách đã chọn.', 'warn');
        return;
      }
      if (table.status !== 'free') {
        openBusyTableModal(table);
        return;
      }
      selectedTableCode = table.code;
      renderZoneTables();
      renderReservationSummary();
    }

    function closeBusyModal() {
      const modal = document.getElementById('table-busy-modal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    function pickFreeTableInstead() {
      const free = bookingTableRows.find(table =>
        table.status === 'free' && table.capacity >= getSelectedSlot().guests);
      if (free) {
        selectedTableCode = free.code;
        renderZoneTables();
        renderReservationSummary();
        AnyenUI.showToast(`Đã chọn bàn trống ${free.code} (${free.capacity} chỗ)`);
      } else {
        AnyenUI.showToast('Không còn bàn trống phù hợp vào khung giờ này. Vui lòng đổi giờ khác.', 'warn');
      }
      closeBusyModal();
    }

    function openBusyTableModal(table) {
      const pending = table.status === 'pending';
      document.getElementById('busy-modal-title').textContent =
        `Bàn ${table.code} ${pending ? 'đang chờ xác nhận' : 'đã được đặt'}`;
      document.getElementById('busy-modal-body').innerHTML = `
        <div class="rounded-2xl ${pending ? 'bg-amber-950/45 border-amber-400/40' : 'bg-rose-950/45 border-rose-400/40'} border p-4 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="ay-serif text-xl text-[#faf6ee]">Bàn ${BookingUtils.escapeHtml(table.code)} · ${table.capacity} chỗ</span>
            <span class="table-status">${pending ? 'Chờ xác nhận' : 'Đã xác nhận'}</span>
          </div>
          <p class="text-xs text-[#e2ece4]">Bàn này không khả dụng trong khung giờ đã chọn. Vui lòng chọn bàn khác hoặc đổi giờ.</p>
        </div>
        <div class="flex gap-2.5">
          <button type="button" onclick="pickFreeTableInstead()" class="ay-btn-primary px-4 py-2.5 text-xs flex-1">Chọn bàn trống khác</button>
          <button type="button" onclick="closeBusyModal()" class="ay-btn-ghost px-4 py-2.5 text-xs">Đóng</button>
        </div>`;
      const modal = document.getElementById('table-busy-modal');
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }

    function renderZoneTables() {
      const container = document.getElementById('booking-zones-list');
      const slot = getSelectedSlot();
      if (!slot.ngayDat || !slot.gioDen) {
        container.textContent = 'Vui lòng chọn ngày và khung giờ còn nhận đặt bàn.';
        return;
      }
      if (!bookingTableRows.length) {
        container.textContent = 'Không có bàn khả dụng cho khung giờ này.';
        return;
      }

      const zones = [...new Set(bookingTableRows.map(table => table.zone))];
      container.innerHTML = zones.map(zone => {
        const tables = bookingTableRows.filter(table => table.zone === zone);
        return `
          <div class="rounded-2xl bg-black/25 border border-white/10 p-4 space-y-3">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <h3 class="text-sm font-semibold text-[#f4efe5]">${BookingUtils.escapeHtml(zone)}</h3>
              <span class="text-[11px] text-[#88f9c0]">${tables.length} bàn</span>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
              ${tables.map(table => {
                const selected = table.code === selectedTableCode && table.status === 'free';
                const fits = table.capacity >= slot.guests;
                const label = table.status === 'free' ? 'Còn bàn' :
                  table.status === 'pending' ? 'Chờ xác nhận' : 'Đã xác nhận';
                return `
                  <button type="button" data-table-code="${BookingUtils.escapeHtml(table.code)}"
                          ${!fits ? 'disabled' : ''}
                          class="text-left rounded-xl p-3 border transition relative ${
                            selected
                              ? 'bg-[#88f9c0]/20 border-[#88f9c0] shadow-[0_0_18px_rgba(136,249,192,0.22)]'
                              : (fits ? 'bg-[#24352a] border-white/15 hover:border-[#88f9c0]/55 cursor-pointer' : 'bg-[#1a261e] border-white/10 opacity-45 cursor-not-allowed')
                          }">
                    <div class="flex items-center justify-between gap-1">
                      <span class="ay-serif font-bold text-base ${selected ? 'text-[#88f9c0]' : 'text-[#f4efe5]'}">${BookingUtils.escapeHtml(table.code)}</span>
                      <span class="table-point" data-table-tone="${table.status === 'free' ? 'free' : table.status === 'pending' ? 'pending' : 'busy'}"></span>
                    </div>
                    <div class="text-[11px] text-[#98a59b] mt-1">${table.capacity} chỗ · ${label}</div>
                    ${!fits ? '<div class="text-[10px] text-amber-300 mt-0.5">Nhỏ hơn số khách</div>' : ''}
                  </button>`;
              }).join('')}
            </div>
          </div>`;
      }).join('');
    }

    function renderReservationSummary() {
      const table = getSelectedBookingTable();
      const slot = getSelectedSlot();
      document.getElementById('selected-table-box').innerHTML = table
        ? `<div class="flex items-center justify-between">
             <span class="text-[#88f9c0] font-semibold">Bàn ${BookingUtils.escapeHtml(table.code)} · ${table.capacity} chỗ</span>
             <span class="table-status">Còn bàn</span>
           </div>
           <div class="text-[#98a59b]">${BookingUtils.escapeHtml(table.zone)}</div>
           <div class="text-[#f4d9a0]">${BookingUtils.escapeHtml(slot.ngayDat)} lúc ${BookingUtils.escapeHtml(slot.gioDen.slice(0, 5))} · ${slot.guests} khách</div>`
        : '<span class="text-[#98a59b]">Chưa có bàn trống phù hợp cho khung giờ và số khách này.</span>';
    }
