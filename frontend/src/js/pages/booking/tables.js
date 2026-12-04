    function getSelectedSlot() {
      return {
        ngayDat: document.getElementById('res-date').value,
        gioDen: AnyenDB.normalizeTime(document.getElementById('res-time').value),
        guests: parseInt(document.getElementById('res-guests').value, 10) || 2
      };
    }

    function refreshTimeOptions() {
      const now = new Date();
      const today = AnyenDB.formatDate(now);
      const date = document.getElementById('res-date');
      const time = document.getElementById('res-time');
      date.min = today;
      for (const opt of time.options) opt.disabled = date.value === today && opt.value < now.toTimeString().slice(0,5);
      if (!time.value || time.selectedOptions[0].disabled) time.value = Array.from(time.options).find(opt => !opt.disabled)?.value || '';
    }

    function handleSlotChange() {
      refreshTimeOptions();
      const slot = getSelectedSlot();
      const tables = AnyenDB.getBookableTables();
      const current = tables.find(function (b) { return Number(b.id) === Number(selectedBanId); });
      if (!current || Number(current.suc_chua) < slot.guests || !AnyenDB.isTableFree(current.id, slot.ngayDat, slot.gioDen)) {
        const auto = AnyenDB.pickAvailableTable(slot.guests, null, slot.ngayDat, slot.gioDen);
        selectedBanId = auto ? Number(auto.id) : null;
      }
      renderZoneTables();
      updateSummary();
    }

    for (const id of ['res-date', 'res-time', 'res-guests']) {
      document.getElementById(id).addEventListener('change', handleSlotChange);
    }
    document.getElementById('booking-zones-list').addEventListener('click', event => {
      const button = event.target.closest('button[data-table-id]');
      if (button) selectTableCard(Number(button.dataset.tableId));
    });

    function findActiveInvoiceForTable(banId, ngayDat, gioDen) {
      if (ngayDat && gioDen) {
        return AnyenDB.findTableConflict(banId, ngayDat, gioDen);
      }
      const store = AnyenDB.getDB();
      const priority = { 'Đang phục vụ': 1, 'Đã xác nhận': 2, 'Chờ xác nhận': 3 };
      return (store.HOA_DON || [])
        .filter(function (h) {
          return Number(h.ban_id) === Number(banId) &&
            (h.trang_thai === 'Đang phục vụ' || h.trang_thai === 'Đã xác nhận' || h.trang_thai === 'Chờ xác nhận');
        })
        .sort(function (a, b) {
          return (priority[a.trang_thai] || 9) - (priority[b.trang_thai] || 9) || Number(b.id) - Number(a.id);
        })[0] || null;
    }

    function selectTableCard(banId) {
      const tables = AnyenDB.getVisibleRowsForTable('BAN');
      const tb = tables.find(function (b) { return Number(b.id) === Number(banId); });
      if (!tb || tb.trang_thai === 'Bảo trì') return;

      const slot = getSelectedSlot();
      const conflict = AnyenDB.findTableConflict(tb.id, slot.ngayDat, slot.gioDen);
      if (conflict) {
        openBusyTableModal(tb, conflict);
        return;
      }

      if (Number(tb.suc_chua) < slot.guests) { AnyenUI.showToast('Bàn không đủ chỗ cho số khách đã chọn.', 'warn'); return; }
      selectedBanId = Number(banId);
      renderZoneTables();
      updateSummary();
    }

    function closeBusyModal() {
      const modal = document.getElementById('table-busy-modal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    function pickFreeTableInstead() {
      const slot = getSelectedSlot();
      const free = AnyenDB.pickAvailableTable(slot.guests, null, slot.ngayDat, slot.gioDen);
      if (free) {
        selectedBanId = Number(free.id);
        renderZoneTables();
        updateSummary();
        AnyenUI.showToast(`Đã chọn bàn trống ${free.so_ban} (${free.suc_chua} chỗ)`);
      } else {
        AnyenUI.showToast('Không còn bàn trống phù hợp vào khung giờ này. Vui lòng đổi giờ khác.', 'warn');
      }
      closeBusyModal();
    }

    function openBusyTableModal(tb, conflictHd) {
      const store = AnyenDB.getDB();
      const slot = getSelectedSlot();
      const hd = conflictHd || findActiveInvoiceForTable(tb.id, slot.ngayDat, slot.gioDen);
      const ctx = AnyenDB.getSessionContext();
      const state = AnyenDB.tableMapState(tb, slot.ngayDat, slot.gioDen);
      const invStatus = state.label;
      const isSeated = invStatus === 'Đang phục vụ';
      const isPending = invStatus === 'Chờ xác nhận';
      const statusTitle = isSeated
        ? `Bàn ${tb.so_ban} hiện đang có khách ngồi`
        : (isPending ? `Bàn ${tb.so_ban} đang có đơn chờ xác nhận` : `Bàn ${tb.so_ban} đã có người đặt trước`);
      const statusDesc = isSeated
        ? `Vị trí bàn này đang phục vụ thực khách${hd ? ` (${hd.ngay_dat} lúc ${String(hd.gio_den).slice(0, 5)})` : ''}. Vui lòng chọn bàn trống hoặc khung giờ khác.`
        : `Vị trí bàn này đã được giữ chỗ${hd ? ` (${hd.ngay_dat} lúc ${String(hd.gio_den).slice(0, 5)})` : ''}. Vui lòng chọn bàn trống hoặc khung giờ cách nhau ít nhất 2 tiếng.`;

      const isOwnerLoggedIn = Boolean(ctx.authenticated && ctx.khachHang && hd && Number(ctx.khachHang.id) === Number(hd.khach_hang_id));
      const canAddDishesToBusy = Boolean(hd && (hd.trang_thai === 'Đã xác nhận' || hd.trang_thai === 'Đang phục vụ'));
      const dishes = AnyenDB.getVisibleRowsForTable('MON_AN').filter(function (m) { return Boolean(m.con_phuc_vu); });

      document.getElementById('busy-modal-title').textContent = statusTitle;
      document.getElementById('busy-modal-body').innerHTML = `
        <div class="rounded-2xl ${isSeated ? 'bg-rose-950/45 border-rose-400/40' : 'bg-amber-950/45 border-amber-400/40'} border p-4 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="ay-serif text-xl text-[#faf6ee]">Bàn ${AnyenDB.escapeHtml(tb.so_ban)} · ${tb.suc_chua} chỗ</span>
            <span class="table-status" data-table-tone="${state.tone}">${state.label}</span>
          </div>
          <p class="text-xs text-[#e2ece4] leading-relaxed">${AnyenDB.escapeHtml(statusDesc)}</p>
        </div>

        <div class="flex flex-wrap gap-2.5">
          <button type="button" onclick="pickFreeTableInstead()" class="ay-btn-primary px-4 py-2.5 text-xs flex-1">
            Chọn bàn trống khác
          </button>
          <button type="button" onclick="closeBusyModal()" class="ay-btn-ghost px-4 py-2.5 text-xs">
            Đóng
          </button>
        </div>

        ${hd ? `
          <div class="border-t border-white/15 pt-4 space-y-3">
            <div class="ay-note text-xs font-semibold text-[#f4d9a0]">
              Bạn chính là khách đang ngồi / đã đặt bàn ${AnyenDB.escapeHtml(tb.so_ban)}?
            </div>
            ${!isOwnerLoggedIn ? `
              <div>
                <label class="block text-[11px] text-[#c4d1c7] mb-1">Nhập SĐT đặt bàn để xác nhận thao tác tại bàn</label>
                <label>Mã phiếu<input id="busy-verify-code" class="ay-input text-xs" autocomplete="off" /></label>
                <input id="busy-verify-phone" type="tel" placeholder="Ví dụ: 0912345678" class="ay-input text-xs" />
              </div>
            ` : '<div class="text-[11px] text-[#88f9c0]">✓ Đã xác thực đúng tài khoản đặt bàn này.</div>'}

            <div class="grid grid-cols-1 ${canAddDishesToBusy ? 'sm:grid-cols-2' : ''} gap-2.5">
              <button type="button" onclick="callStaffForTable(${tb.id}, ${hd.id})"
                      class="ay-btn-gold px-3.5 py-2.5 text-xs font-semibold">
                🔔 Gọi nhân viên phục vụ
              </button>
              ${canAddDishesToBusy ? `
                <button type="button" onclick="document.getElementById('busy-add-dish-box').classList.toggle('hidden')"
                        class="ay-btn-ghost px-3.5 py-2.5 text-xs font-semibold text-[#88f9c0] border-[#88f9c0]/35">
                  + Gọi thêm món vào bàn
                </button>
              ` : ''}
            </div>

            ${canAddDishesToBusy ? `
              <div id="busy-add-dish-box" class="hidden rounded-2xl bg-[#18241c] border border-[#88f9c0]/25 p-3.5 space-y-3">
                <div class="flex gap-2">
                  <select id="busy-dish-select" class="ay-select text-xs flex-1">
                    ${dishes.map(function (m) {
                      return `<option value="${m.id}">${AnyenDB.escapeHtml(m.ten_mon)} — ${AnyenDB.formatCurrency(m.gia)}</option>`;
                    }).join('')}
                  </select>
                  <input id="busy-dish-qty" type="number" min="1" max="20" value="1" class="ay-input w-20 text-xs text-center" />
                </div>
                <button type="button" onclick="addDishToActiveTable(${tb.id}, ${hd.id})"
                        class="ay-btn-primary w-full py-2 text-xs">
                  Gửi thêm món vào hóa đơn bàn #${hd.id}
                </button>
              </div>
            ` : '<div class="text-[11px] text-[#c4d1c7]">Đơn đang chờ xác nhận — sau khi lễ tân xác nhận bàn, bạn có thể gọi thêm món tại đây.</div>'}
          </div>
        ` : ''}
      `;

      const modal = document.getElementById('table-busy-modal');
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }

    function getBusyVerifyPhone() {
      const input = document.getElementById('busy-verify-phone');
      return input ? input.value.trim() : '';
    }

    function callStaffForTable(banId, hdId) {
      return AnyenDB.withWriteLock(() => {
        const phone = getBusyVerifyPhone();
        const res = AnyenDB.requestStaffSupportForInvoice(hdId, phone, document.getElementById('busy-verify-code')?.value);
        if (!res.ok) {
          AnyenUI.showToast(res.error, 'error');
          return;
        }
        const tb = AnyenDB.getVisibleRowsForTable('BAN').find(function (b) { return Number(b.id) === Number(banId); });
        AnyenUI.showToast(`Đã báo nhân viên tới hỗ trợ Bàn ${tb ? tb.so_ban : banId} ngay!`);
        closeBusyModal();
      });
    }

    function addDishToActiveTable(banId, hdId) {
      return AnyenDB.withWriteLock(() => {
        const phone = getBusyVerifyPhone();
        const monId = Number(document.getElementById('busy-dish-select').value);
        const qtyRaw = Number(document.getElementById('busy-dish-qty').value);
        if (!Number.isInteger(qtyRaw) || qtyRaw < 1) {
          AnyenUI.showToast('Số lượng món phải là số nguyên từ 1 trở lên.', 'warn');
          return;
        }
        const res = AnyenDB.addDishForTableGuest(hdId, monId, qtyRaw, phone, document.getElementById('busy-verify-code')?.value);
        if (!res.ok) {
          AnyenUI.showToast(res.error, 'error');
          return;
        }
        const tb = AnyenDB.getVisibleRowsForTable('BAN').find(function (b) { return Number(b.id) === Number(banId); });
        AnyenUI.showToast(`Đã thêm món vào Bàn ${tb ? tb.so_ban : banId} (Đơn #${hdId})!`);
        closeBusyModal();
      });
    }

    function renderZoneTables() {
      const zones = AnyenDB.getVisibleRowsForTable('KHU_VUC').filter(function (z) { return Boolean(z.con_phuc_vu); });
      const tables = AnyenDB.getVisibleRowsForTable('BAN');
      const slot = getSelectedSlot();

      const container = document.getElementById('booking-zones-list');
      if (!slot.ngayDat || !slot.gioDen || slot.ngayDat < document.getElementById('res-date').min) {
        selectedBanId = null;
        container.textContent = 'Vui lòng chọn ngày và khung giờ còn nhận đặt bàn.';
        return;
      }
      if (!selectedBanId) {
        const def = AnyenDB.pickAvailableTable(slot.guests, null, slot.ngayDat, slot.gioDen);
        selectedBanId = def ? def.id : null;
      }

      const occupied = AnyenDB.slotInvoices(slot.ngayDat, slot.gioDen);
      container.innerHTML = zones.map(function (zone) {
        const zoneTables = tables.filter(function (t) { return Number(t.khu_vuc_id) === Number(zone.id); });
        return `
          <div class="rounded-2xl bg-black/25 border border-white/10 p-4 space-y-3">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 class="text-sm font-semibold text-[#f4efe5]">${AnyenDB.escapeHtml(zone.ten_khu_vuc)}</h3>
                <p class="text-[11px] text-[#98a59b]">${AnyenDB.escapeHtml(zone.mo_ta || '')}</p>
              </div>
              <span class="text-[11px] text-[#88f9c0]">${zoneTables.length} bàn</span>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
              ${zoneTables.map(function (tb) {
                const isSelected = Number(tb.id) === Number(selectedBanId);
                const isMaint = tb.trang_thai === 'Bảo trì';
                const fits = Number(tb.suc_chua) >= slot.guests;
                const state = AnyenDB.tableMapState(tb, slot.ngayDat, slot.gioDen, occupied);
                const conflict = state.invoice;
                const statusLabel = conflict ? state.label + ' (' + String(conflict.gio_den).slice(0, 5) + ')' : state.label;

                return `
                  <button type="button" ${isMaint ? 'disabled' : `data-table-id="${Number(tb.id)}"`}
                          class="text-left rounded-xl p-3 border transition relative ${
                            isSelected && !conflict
                              ? 'bg-[#88f9c0]/20 border-[#88f9c0] shadow-[0_0_18px_rgba(136,249,192,0.22)]'
                              : (isMaint ? 'bg-[#1a261e] border-white/10 opacity-45 cursor-not-allowed' : 'bg-[#24352a] border-white/15 hover:border-[#88f9c0]/55 cursor-pointer')
                          }">
                    <div class="flex items-center justify-between gap-1">
                      <span class="ay-serif font-bold text-base ${isSelected && !conflict ? 'text-[#88f9c0]' : 'text-[#f4efe5]'}">${AnyenDB.escapeHtml(tb.so_ban)}</span>
                      <span class="table-point" data-table-tone="${state.tone}"></span>
                    </div>
                    <div class="text-[11px] text-[#98a59b] mt-1">${tb.suc_chua} chỗ · ${AnyenDB.escapeHtml(statusLabel)}</div>
                    ${!fits && !isMaint ? '<div class="text-[10px] text-amber-300 mt-0.5">Nhỏ hơn số khách</div>' : ''}
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        `;
      }).join('');
    }
