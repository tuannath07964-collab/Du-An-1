    let selectedBanId = null;
    let activePreorderCatId = 'ALL';
    let cart = {};
    let phoneLookupQuery = '';
    let bookingCodeQuery = '';

    function switchSubTab(tab) {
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

    function getSelectedSlot() {
      return {
        ngayDat: document.getElementById('res-date').value,
        gioDen: AnyenDB.normalizeTime(document.getElementById('res-time').value),
        guests: parseInt(document.getElementById('res-guests').value, 10) || 2
      };
    }

    function handleDateTimeChange() {
      const slot = getSelectedSlot();
      const tables = AnyenDB.getVisibleRowsForTable('BAN');
      const current = tables.find(function (b) { return Number(b.id) === Number(selectedBanId); });
      if (!current || current.trang_thai === 'Bảo trì' || Number(current.suc_chua) < slot.guests || !AnyenDB.isTableFree(current.id, slot.ngayDat, slot.gioDen)) {
        const auto = AnyenDB.pickAvailableTable(slot.guests, null, slot.ngayDat, slot.gioDen);
        selectedBanId = auto ? Number(auto.id) : null;
      }
      renderZoneTables();
      updateSummary();
    }

    function handleGuestsChange() {
      const slot = getSelectedSlot();
      const tables = AnyenDB.getVisibleRowsForTable('BAN');
      const current = tables.find(function (b) { return Number(b.id) === Number(selectedBanId); });
      if (!current || current.trang_thai === 'Bảo trì' || Number(current.suc_chua) < slot.guests || !AnyenDB.isTableFree(current.id, slot.ngayDat, slot.gioDen)) {
        const auto = AnyenDB.pickAvailableTable(slot.guests, null, slot.ngayDat, slot.gioDen);
        selectedBanId = auto ? Number(auto.id) : null;
      }
      renderZoneTables();
      updateSummary();
    }

    function findActiveInvoiceForTable(banId, ngayDat, gioDen) {
      if (ngayDat && gioDen) {
        const clash = AnyenDB.findTableConflict(banId, ngayDat, gioDen);
        if (clash) return clash;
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
          <p class="text-xs text-[#e2ece4] leading-relaxed">${statusDesc}</p>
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
      const phone = getBusyVerifyPhone();
      const res = AnyenDB.requestStaffSupportForInvoice(hdId, phone);
      if (!res.ok) {
        AnyenUI.showToast(res.error, 'error');
        return;
      }
      const tb = AnyenDB.getVisibleRowsForTable('BAN').find(function (b) { return Number(b.id) === Number(banId); });
      AnyenUI.showToast(`Đã báo nhân viên tới hỗ trợ Bàn ${tb ? tb.so_ban : banId} ngay!`);
      closeBusyModal();
    }

    function addDishToActiveTable(banId, hdId) {
      const phone = getBusyVerifyPhone();
      const monId = Number(document.getElementById('busy-dish-select').value);
      const qtyRaw = Number(document.getElementById('busy-dish-qty').value);
      if (!Number.isInteger(qtyRaw) || qtyRaw < 1) {
        AnyenUI.showToast('Số lượng món phải là số nguyên từ 1 trở lên.', 'warn');
        return;
      }
      const res = AnyenDB.addDishForTableGuest(hdId, monId, qtyRaw, phone);
      if (!res.ok) {
        AnyenUI.showToast(res.error, 'error');
        return;
      }
      const tb = AnyenDB.getVisibleRowsForTable('BAN').find(function (b) { return Number(b.id) === Number(banId); });
      AnyenUI.showToast(`Đã thêm món vào Bàn ${tb ? tb.so_ban : banId} (Đơn #${hdId})!`);
      closeBusyModal();
    }

    function renderZoneTables() {
      const zones = AnyenDB.getVisibleRowsForTable('KHU_VUC').filter(function (z) { return Boolean(z.con_phuc_vu); });
      const tables = AnyenDB.getVisibleRowsForTable('BAN');
      const slot = getSelectedSlot();

      if (!selectedBanId) {
        const def = AnyenDB.pickAvailableTable(slot.guests, null, slot.ngayDat, slot.gioDen);
        selectedBanId = def ? def.id : null;
      }

      const container = document.getElementById('booking-zones-list');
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
                const state = AnyenDB.tableMapState(tb, slot.ngayDat, slot.gioDen);
                const conflict = state.invoice;
                const statusLabel = conflict ? state.label + ' (' + String(conflict.gio_den).slice(0, 5) + ')' : state.label;

                return `
                  <button type="button" ${isMaint ? 'disabled' : `onclick="selectTableCard(${tb.id})"`}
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

    function renderPreorderCategories() {
      const store = AnyenDB.getDB();
      const cats = store.DANH_MUC || [];
      const pills = document.getElementById('preorder-cat-pills');

      const allBtn = `
        <button type="button" onclick="setPreorderCat('ALL')"
                class="px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                  activePreorderCatId === 'ALL' ? 'bg-[#88f9c0] text-[#0b140e] font-semibold' : 'bg-white/5 text-[#98a59b] hover:text-white'
                }">Tất cả món</button>
      `;

      pills.innerHTML = allBtn + cats.map(function (c) {
        const active = Number(activePreorderCatId) === Number(c.id);
        return `
          <button type="button" onclick="setPreorderCat(${c.id})"
                  class="px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                    active ? 'bg-[#88f9c0] text-[#0b140e] font-semibold' : 'bg-white/5 text-[#98a59b] hover:text-white'
                  }">${AnyenDB.escapeHtml(c.ten_danh_muc)}</button>
        `;
      }).join('');
    }

    function setPreorderCat(catId) {
      activePreorderCatId = catId;
      renderPreorderCategories();
      renderPreorderDishes();
    }

    function adjustCart(monAnId, delta) {
      const next = Math.max(0, (cart[monAnId] || 0) + delta);
      if (next === 0) {
        delete cart[monAnId];
      } else {
        cart[monAnId] = next;
      }
      renderPreorderDishes();
      updateSummary();
    }

    function clearCart() {
      cart = {};
      renderPreorderDishes();
      updateSummary();
    }

    function renderPreorderDishes() {
      const store = AnyenDB.getDB();
      const cats = store.DANH_MUC || [];
      const q = (document.getElementById('preorder-search').value || '').toLowerCase().trim();
      const dishes = (store.MON_AN || []).filter(function (d) {
        if (!d.con_phuc_vu) return false;
        if (activePreorderCatId !== 'ALL' && Number(d.danh_muc_id) !== Number(activePreorderCatId)) return false;
        if (q && !d.ten_mon.toLowerCase().includes(q) && !(d.mo_ta || '').toLowerCase().includes(q)) return false;
        return true;
      });

      const grid = document.getElementById('preorder-dishes-grid');
      if (dishes.length === 0) {
        grid.innerHTML = '<div class="sm:col-span-2 rounded-xl bg-black/25 border border-white/10 p-6 text-center text-xs text-[#98a59b]">Không có món ăn nào khớp từ khóa tìm kiếm.</div>';
        return;
      }

      grid.innerHTML = dishes.map(function (d) {
        const cat = cats.find(function (c) { return Number(c.id) === Number(d.danh_muc_id); });
        const qty = cart[d.id] || 0;
        return `
          <div class="rounded-xl border ${qty > 0 ? 'border-[#88f9c0]/50 bg-[#88f9c0]/[0.06]' : 'border-white/10 bg-black/25'} p-3.5 flex gap-3.5 items-center transition">
            <div class="w-20 h-20 rounded-xl overflow-hidden shrink-0 border border-white/10">
              ${AnyenUI.renderDishVisual(d, cat ? cat.ten_danh_muc : '')}
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[10px] text-[#88f9c0]/80 uppercase tracking-wider truncate">${cat ? AnyenDB.escapeHtml(cat.ten_danh_muc) : ''}</div>
              <div class="text-sm font-semibold text-[#f4efe5] truncate mt-0.5">${AnyenDB.escapeHtml(d.ten_mon)}</div>
              <div class="text-xs text-[#98a59b] line-clamp-2 mt-0.5 leading-relaxed">${AnyenDB.escapeHtml(d.mo_ta || '')}</div>
              <div class="flex items-center justify-between mt-2.5 gap-2">
                <span class="text-xs font-bold text-[#f4d9a0]">${AnyenDB.formatCurrency(d.gia)}</span>
                <div class="inline-flex items-center gap-1.5">
                  ${qty > 0 ? `
                    <button type="button" onclick="adjustCart(${d.id}, -1)" class="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer">-</button>
                    <span class="text-xs font-bold text-[#88f9c0] w-4 text-center">${qty}</span>
                  ` : ''}
                  <button type="button" onclick="adjustCart(${d.id}, 1)" class="px-2.5 py-1 rounded-lg bg-[#88f9c0]/15 hover:bg-[#88f9c0]/30 text-[#88f9c0] text-[11px] font-semibold cursor-pointer">+ Chọn món</button>
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    function walletLabel(offer, count) {
      return `${offer.label} · còn ${count} lượt`;
    }

    function updateSummary() {
      document.getElementById('clear-cart').disabled = !Object.keys(cart).length;
      const slot = getSelectedSlot();
      const date = slot.ngayDat;
      const time = document.getElementById('res-time').value;
      const guests = slot.guests;
      const tables = AnyenDB.getVisibleRowsForTable('BAN');
      const zones = AnyenDB.getVisibleRowsForTable('KHU_VUC');
      const dishes = AnyenDB.getVisibleRowsForTable('MON_AN');
      const tb = tables.find(function (b) { return Number(b.id) === Number(selectedBanId); });
      const zone = tb ? zones.find(function (z) { return Number(z.id) === Number(tb.khu_vuc_id); }) : null;
      const state = tb && AnyenDB.tableMapState(tb, slot.ngayDat, slot.gioDen);

      document.getElementById('selected-table-box').innerHTML = tb
        ? `
          <div class="flex items-center justify-between">
            <span class="text-[#88f9c0] font-semibold">Bàn ${AnyenDB.escapeHtml(tb.so_ban)} · ${tb.suc_chua} chỗ</span>
            <span class="table-status" data-table-tone="${state.tone}">${state.label}</span>
          </div>
          <div class="text-[#98a59b]">${zone ? AnyenDB.escapeHtml(zone.ten_khu_vuc) : ''}</div>
          <div class="text-[#f4d9a0]">${AnyenDB.escapeHtml(date)} lúc ${AnyenDB.escapeHtml(time)} · ${guests} khách</div>
          ${Number(tb.suc_chua) < Number(guests) ? `<div class="ay-note text-[11px] text-amber-300 pt-1">Lưu ý: Sức chứa bàn (${tb.suc_chua} chỗ) nhỏ hơn ${guests} khách.</div>` : ''}
        `
        : '<span class="text-[#98a59b]">Chưa có bàn trống phù hợp cho khung giờ và số khách này.</span>';

      const itemIds = Object.keys(cart);
      const cartEl = document.getElementById('cart-items-list');
      let subtotal = 0;

      if (itemIds.length === 0) {
        cartEl.innerHTML = '<div class="text-[#98a59b] italic py-1">Chưa chọn món — có thể gọi món khi tới bàn.</div>';
      } else {
        cartEl.innerHTML = itemIds.map(function (id) {
          const mon = dishes.find(function (m) { return Number(m.id) === Number(id); });
          if (!mon) return '';
          const qty = cart[id];
          const lineTotal = (Number(mon.gia) || 0) * qty;
          subtotal += lineTotal;
          return `
            <div class="flex items-center justify-between gap-2 bg-black/25 rounded-lg px-2.5 py-1.5">
              <div class="min-w-0">
                <div class="text-[#f4efe5] truncate">${AnyenDB.escapeHtml(mon.ten_mon)}</div>
                <div class="text-[10px] text-[#98a59b]">${qty} × ${AnyenDB.formatCurrency(mon.gia)}</div>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <span class="text-[#f4d9a0]">${AnyenDB.formatCurrency(lineTotal)}</span>
                <button type="button" onclick="adjustCart(${mon.id}, -${qty})" title="Xóa món" class="text-rose-300 hover:text-rose-200 px-1 cursor-pointer">✕</button>
              </div>
            </div>
          `;
        }).join('');
      }

      const select = document.getElementById('res-voucher');
      const selected = select.value;
      const member = AnyenDB.getSessionContext().khachHang;
      const balances = AnyenDB.voucherBalances(member?.id);
      select.replaceChildren(new Option(balances.length ? 'Không dùng ưu đãi' : 'Chưa có ưu đãi trong ví', ''));
      for (const {offer, count} of balances) {
        const code = offer.code;
        const option = new Option(walletLabel(offer, count), code);
        option.disabled = subtotal < offer.minOrder;
        option.selected = code === selected && !option.disabled;
        select.add(option);
      }
      select.disabled = !balances.length;
      const voucherCode = document.getElementById('res-voucher').value.trim().toUpperCase();
      const vRes = AnyenDB.calculateVoucherDiscount(voucherCode, subtotal);
      const feedback = document.getElementById('voucher-feedback');

      if (!voucherCode) {
        feedback.innerHTML = '';
      } else if (vRes.valid) {
        feedback.innerHTML = `<span class="text-[#88f9c0]">✓ ${AnyenDB.escapeHtml(vRes.voucher.label)}</span>`;
      } else if (vRes.reason) {
        feedback.innerHTML = `<span class="text-amber-300">${AnyenDB.escapeHtml(vRes.reason)}</span>`;
      } else {
        feedback.innerHTML = `<span class="text-rose-300">Mã ưu đãi chưa hợp lệ</span>`;
      }

      const discount = vRes.valid ? vRes.discount : 0;
      const total = Math.max(0, subtotal - discount);

      document.getElementById('sum-subtotal').textContent = AnyenDB.formatCurrency(subtotal);
      document.getElementById('sum-discount').textContent = discount > 0 ? `-${AnyenDB.formatCurrency(discount)}` : '0 đ';
      document.getElementById('sum-total').textContent = AnyenDB.formatCurrency(total);
    }

    function submitFullReservation(event) {
      event.preventDefault();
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
            <span class="text-xs text-[#88f9c0] font-semibold">Phiếu giữ chỗ</span>
            ${AnyenUI.getInvoiceStatusBadge(hd.trang_thai)}
          </div>
          <div class="ay-serif text-xl text-[#f4efe5]">${AnyenDB.escapeHtml(hd.ten_lien_he)} · Bàn ${AnyenDB.escapeHtml(res.ban.so_ban)}</div>
          <div class="text-xs text-[#c4cec6]">
            Thời gian: <strong>${AnyenDB.escapeHtml(hd.ngay_dat)}</strong> lúc <strong>${AnyenDB.escapeHtml(hd.gio_den.slice(0, 5))}</strong> · ${hd.so_nguoi} khách
          </div>
          ${hd.tong_thanh_toan > 0 ? `<div class="text-xs text-[#f4d9a0] pt-1">Tạm tính món đặt trước: ${AnyenDB.formatCurrency(hd.tong_thanh_toan)}</div>` : ''}
        </div>
        <p class="text-xs text-[#98a59b] leading-relaxed">
          Nhà hàng An Yên đã ghi nhận yêu cầu giữ chỗ của bạn và sẽ sớm xác nhận.
        </p>
      `;

      const modal = document.getElementById('booking-success-modal');
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      AnyenUI.showToast(`Đặt bàn #${hd.id} thành công!`);
    }

    function closeSuccessModal() {
      const modal = document.getElementById('booking-success-modal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    // =========================================================================
    // TAB 2: LỊCH HẸN CỦA TÔI & HỘI VIÊN
    // =========================================================================
    function renderMyBookings() {
      const store = AnyenDB.getDB();
      const ctx = AnyenDB.getSessionContext();
      const headerCard = document.getElementById('mine-header-card');
      const listEl = document.getElementById('mine-bookings-list');

      let invoices = [];
      let hasTargetProfile = false;
      if (ctx.authenticated && ctx.khachHang) {
        const kh = ctx.khachHang;
        const tier = AnyenDB.getCustomerTier(kh.diem_tich_luy);
        const balances = AnyenDB.voucherBalances(kh.id);
        hasTargetProfile = true;
        invoices = AnyenDB.getVisibleRowsForTable('HOA_DON')
          .slice()
          .sort(function (a, b) { return Number(b.id) - Number(a.id); });
        headerCard.innerHTML = `
          <div class="member-overview">
            <div class="space-y-1.5">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="text-xs uppercase tracking-widest text-[#88f9c0]">Thẻ thành viên An Yên</span>
                <span class="ay-badge ${tier.cls}">${tier.name}</span>
              </div>
              <h2 class="ay-serif text-2xl text-[#f4efe5]">${AnyenDB.escapeHtml(kh.ho_ten)}</h2>
              <p class="text-xs text-[#98a59b]">${AnyenDB.escapeHtml(ctx.account.email)} · SĐT: ${AnyenDB.escapeHtml(kh.so_dien_thoai || 'Chưa cập nhật')}</p>
            </div>
            <div class="rounded-2xl bg-black/35 border border-[#88f9c0]/30 px-5 py-4 text-center">
              <div class="text-[11px] text-[#98a59b] uppercase tracking-wider">Điểm tích lũy</div>
              <div class="ay-serif text-3xl font-bold text-[#88f9c0] mt-0.5">${Number(kh.diem_tich_luy) || 0}</div>
              <div class="text-[10px] text-[#f4d9a0] mt-0.5">Tự động cộng khi thanh toán</div>
            </div>
            <section class="member-wallet">
              <h3>Ưu đãi khả dụng</h3>
              ${balances.length ? `<ul>${balances.map(({offer,count}) => `<li>${AnyenDB.escapeHtml(walletLabel(offer,count))}</li>`).join('')}</ul>` : '<p>Chưa có ưu đãi</p>'}
            </section>
          </div>
        `;
      } else {
        headerCard.innerHTML = `
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div class="space-y-1">
              <h2 class="ay-serif text-xl text-[#f4d9a0]">Tra cứu lịch hẹn bằng số điện thoại</h2>
              <p class="text-xs text-[#98a59b]">Hoặc <a href="login.html" class="text-[#88f9c0] underline">đăng nhập tài khoản hội viên</a> để xem thẻ tích điểm &amp; toàn bộ lịch hẹn.</p>
            </div>
            <form class="booking-lookup" onsubmit="event.preventDefault();lookupByPhone()">
              <label>Số điện thoại<input id="lookup-phone-input" type="tel" value="${AnyenDB.escapeHtml(phoneLookupQuery)}" class="ay-input" required></label>
              <button class="ay-btn-primary px-4 py-2 text-xs">Tra cứu</button>
            </form>
          </div>
        `;
        if (phoneLookupQuery && !ctx.authenticated) {
          const phone = AnyenDB.normalizePhone(phoneLookupQuery);
          invoices = store.HOA_DON.filter(h => phone && AnyenDB.normalizePhone(h.sdt_lien_he) === phone &&
            (!bookingCodeQuery || h.ma_dat_ban === bookingCodeQuery)).sort((a,b) => b.id-a.id);
          hasTargetProfile = invoices.length > 0;
        }
      }

      if (!hasTargetProfile) {
        listEl.innerHTML = `
          <div class="ay-card rounded-2xl p-10 text-center space-y-3">
            <p class="text-sm text-[#f4efe5]">${ctx.authenticated ? 'Tài khoản này là tài khoản nội bộ chưa có lịch đặt bàn cá nhân.' : (phoneLookupQuery ? 'Chưa tìm thấy lịch hẹn theo số điện thoại này.' : 'Nhập số điện thoại đã dùng để đặt bàn.')}</p>
            <div>
              <button type="button" onclick="switchSubTab('reserve')" class="ay-btn-primary px-4 py-2 text-xs">Đặt bàn mới</button>
            </div>
          </div>
        `;
        return;
      }

      if (invoices.length === 0) {
        listEl.innerHTML = '<div class="ay-card rounded-2xl p-10 text-center text-sm text-[#98a59b]">Bạn chưa có lịch đặt bàn nào.</div>';
        return;
      }

      const tables = AnyenDB.getVisibleRowsForTable('BAN');
      const zones = AnyenDB.getVisibleRowsForTable('KHU_VUC');
      const allDishes = AnyenDB.getVisibleRowsForTable('MON_AN');

      listEl.innerHTML = invoices.map(function (hd) {
        const tb = tables.find(function (b) { return Number(b.id) === Number(hd.ban_id); });
        const zone = tb ? zones.find(function (z) { return Number(z.id) === Number(tb.khu_vuc_id); }) : null;
        if (!ctx.authenticated && AnyenDB.normalizePhone(BookingReceipt.phone(hd.ma_dat_ban)) !== AnyenDB.normalizePhone(phoneLookupQuery) && hd.ma_dat_ban !== bookingCodeQuery) {
          return `<article class="ay-card rounded-2xl p-5"><strong>${AnyenDB.escapeHtml(hd.ngay_dat)} · ${AnyenDB.escapeHtml(hd.gio_den.slice(0,5))}</strong> ${AnyenUI.getInvoiceStatusBadge(hd.trang_thai)}</article>`;
        }
        const details = (store.CHI_TIET_HOA_DON || []).filter(function (c) { return Number(c.hoa_don_id) === Number(hd.id); });
        const history = (store.LICH_SU_HOA_DON || []).filter(function (l) { return Number(l.hoa_don_id) === Number(hd.id); });
        const canCancel = hd.trang_thai === 'Chờ xác nhận';

        return `
          <article id="receipt-${AnyenDB.escapeHtml(hd.ma_dat_ban)}" class="ay-card rounded-2xl p-5 space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3.5">
              <p class="text-xs">${AnyenDB.escapeHtml(hd.ten_lien_he)}</p>
              <div class="space-y-1">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-xs px-2.5 py-0.5 rounded-md bg-white/10 text-[#f4d9a0] font-semibold">Đơn #${hd.id}</span>
                  ${AnyenUI.getInvoiceStatusBadge(hd.trang_thai)}
                  <span class="text-xs text-[#98a59b]">${AnyenDB.escapeHtml(hd.ngay_dat)} · ${AnyenDB.escapeHtml(String(hd.gio_den).slice(0, 5))} · ${hd.so_nguoi} khách</span>
                </div>
                <div class="text-sm font-semibold text-[#f4efe5]">
                  Bàn ${tb ? AnyenDB.escapeHtml(tb.so_ban) : '?'} ${zone ? `· ${AnyenDB.escapeHtml(zone.ten_khu_vuc)}` : ''}
                </div>
              </div>
              <div class="flex items-center gap-3">
                <div class="text-right">
                  <div class="text-[11px] text-[#98a59b]">Tổng thanh toán</div>
                  <div class="text-base font-bold text-[#88f9c0]">${AnyenDB.formatCurrency(hd.tong_thanh_toan)}</div>
                </div>
                ${canCancel ? `<button type="button" onclick="cancelMyBooking(${hd.id})" class="px-3 py-1.5 rounded-xl text-xs bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 border border-rose-500/40 cursor-pointer">Hủy đặt bàn</button>` : ''}
              </div>
            </div>

            ${details.length > 0 ? `
              <div class="rounded-xl bg-black/25 border border-white/5 p-3.5 space-y-1.5 text-xs">
                <div class="text-[11px] font-semibold text-[#f4d9a0]">Các món đã đặt (${details.length})</div>
                ${details.map(function (c) {
                  const mon = allDishes.find(function (m) { return Number(m.id) === Number(c.mon_an_id); });
                  return `
                    <div class="flex justify-between text-[#c4cec6]">
                      <span>${mon ? AnyenDB.escapeHtml(mon.ten_mon) : `Món #${c.mon_an_id}`} × ${c.so_luong}</span>
                      <span class="text-[#f4efe5]">${AnyenDB.formatCurrency(c.thanh_tien)}</span>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : ''}

            <div class="flex items-center gap-2 flex-wrap text-[11px] text-[#98a59b]">
              <span class="text-[#f4d9a0] font-medium">Tiến trình:</span>
              ${history.map(function (h) {
                return `<span class="px-2 py-0.5 rounded-full bg-white/5 border border-white/10">${AnyenDB.escapeHtml(h.trang_thai_moi)} (${AnyenDB.escapeHtml(String(h.thoi_gian).slice(0, 16))})</span>`;
              }).join(' → ')}
            </div>
          </article>
        `;
      }).join('');
    }

    function lookupByPhone() {
      bookingCodeQuery = '';
      phoneLookupQuery = document.getElementById('lookup-phone-input').value.trim();
      renderMyBookings();
    }

    function cancelMyBooking(hoaDonId) {
      AnyenUI.openConfirmDialog({
        title: `Hủy yêu cầu đặt bàn #${hoaDonId}`,
        message: 'Bạn có chắc muốn hủy đặt bàn này không?',
        okLabel: 'Xác nhận hủy',
        onConfirm: function () {
          const res = AnyenDB.transitionInvoiceStatus(hoaDonId, 'Đã hủy', { verifyPhone: phoneLookupQuery });
          if (res.ok) {
            AnyenUI.showToast(`Đã hủy đơn đặt bàn #${hoaDonId}`);
            renderMyBookings();
            renderZoneTables();
            updateSummary();
          } else {
            AnyenUI.showToast(res.error, 'error');
          }
        }
      });
    }

    function applyHashRoute() {
      if (window.location.hash === '#mine') {
        switchSubTab('mine');
      } else {
        switchSubTab('reserve');
        if (window.location.hash === '#menu') {
          setTimeout(function () {
            const el = document.getElementById('step-menu');
            if (el) el.scrollIntoView({ behavior: 'smooth' });
          }, 150);
        }
      }
    }

  window.addEventListener('storage', e => {
    if (e.key === AnyenDB.STORAGE_KEY || e.key === null) { handleDateTimeChange(); renderMyBookings(); }
  });
  window.addEventListener('pageshow', e => { if (e.persisted) handleDateTimeChange(); });
    (function init() {
      const params = new URLSearchParams(window.location.search);
      bookingCodeQuery = (params.get('code') || '').trim();
      const phoneParam = bookingCodeQuery ? BookingReceipt.phone(bookingCodeQuery) : '';
      const zoneParam = params.get('zone');

      document.getElementById('ay-top-nav').innerHTML = AnyenUI.renderTopNav(window.location.hash === '#mine' ? 'mine' : 'booking');
      AnyenUI.bindTopNavEvents(function () { window.location.reload(); });

      document.getElementById('res-date').value = AnyenDB.formatDate(new Date());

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
        const zoneTables = AnyenDB.getVisibleRowsForTable('BAN').filter(function (b) {
          return Number(b.khu_vuc_id) === Number(zoneParam) &&
            b.trang_thai !== 'Bảo trì' &&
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
  
