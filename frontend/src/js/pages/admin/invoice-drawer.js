    function openInvoiceDrawer(hoaDonId) {
      openDrawerHoaDonId = Number(hoaDonId);
      drawerMode = 'VIEW';
      stagedAddCart = {};
      const drawer = document.getElementById('invoice-drawer');
      drawer.classList.remove('hidden');
      drawer.classList.add('flex');
      renderInvoiceDrawerBody();
    }

    function closeInvoiceDrawer() {
      openDrawerHoaDonId = null;
      drawerMode = 'VIEW';
      stagedAddCart = {};
      const drawer = document.getElementById('invoice-drawer');
      drawer.classList.add('hidden');
      drawer.classList.remove('flex');
    }

    function setDrawerMode(mode) {
      drawerMode = mode;
      if (mode !== 'ADD_STAGED') stagedAddCart = {};
      renderInvoiceDrawerBody();
    }

    function stageDishDelta(monAnId, delta) {
      const next = Math.max(0, (stagedAddCart[monAnId] || 0) + delta);
      if (next === 0) delete stagedAddCart[monAnId];
      else stagedAddCart[monAnId] = next;
      renderInvoiceDrawerBody();
    }

    function commitStagedDishes() {
      return AnyenDB.withWriteLock(() => {
        const ids = Object.keys(stagedAddCart);
        if (ids.length === 0) {
          AnyenUI.showToast('Bạn chưa chọn món mới nào để thêm.', 'warn');
          return;
        }
        const result = AnyenDB.addOrderItems(openDrawerHoaDonId, stagedAddCart);
        if (!result.ok) { AnyenUI.showToast(result.error, 'error'); return; }
        const count = ids.reduce(function (s, id) { return s + stagedAddCart[id]; }, 0);
        stagedAddCart = {};
        drawerMode = 'VIEW';
        AnyenUI.showToast(`Đã xác nhận thêm ${count} phần món mới vào đơn #${openDrawerHoaDonId}`);
        renderInvoiceDrawerBody();
        refreshAllActiveViews();
      });
    }

    function lookupDishName(monAnId) {
      const store = AnyenDB.getDB();
      const mon = (store.MON_AN || []).find(function (m) { return Number(m.id) === Number(monAnId); });
      return mon ? mon.ten_mon : `Món #${monAnId}`;
    }

    function confirmAdjustExistingDish(monAnId, delta) {
      const invoiceId = openDrawerHoaDonId;
      if (!invoiceId) return;
      const dishName = lookupDishName(monAnId);
      const actionLabel = delta < 0 ? 'giảm 1 phần' : 'tăng 1 phần';
      AnyenUI.openConfirmDialog({
        title: 'Xác nhận điều chỉnh món đã gọi',
        message: `Bạn có chắc muốn ${actionLabel} món "${dishName}" trong đơn #${openDrawerHoaDonId}?`,
        okLabel: 'Xác nhận điều chỉnh',
        danger: delta < 0,
        onConfirm: function () {
          if (openDrawerHoaDonId !== invoiceId) return;
          const res = AnyenDB.addOrUpdateOrderItem(invoiceId, monAnId, delta);
          if (!res.ok) {
            AnyenUI.showToast(res.error, 'error');
            return;
          }
          AnyenUI.showToast(`Đã cập nhật món "${dishName}"`);
          renderInvoiceDrawerBody();
          refreshAllActiveViews();
        }
      });
    }

    function confirmRemoveExistingDish(monAnId) {
      const invoiceId = openDrawerHoaDonId;
      if (!invoiceId) return;
      const dishName = lookupDishName(monAnId);
      AnyenUI.openConfirmDialog({
        title: 'Hủy món khỏi đơn',
        message: `Xóa hoàn toàn món "${dishName}" khỏi đơn #${openDrawerHoaDonId}?`,
        okLabel: 'Xóa món này',
        onConfirm: function () {
          if (openDrawerHoaDonId !== invoiceId) return;
          const res = AnyenDB.addOrUpdateOrderItem(invoiceId, monAnId, 0, 0);
          if (!res.ok) {
            AnyenUI.showToast(res.error, 'error');
            return;
          }
          AnyenUI.showToast(`Đã xóa món "${dishName}" khỏi đơn`);
          renderInvoiceDrawerBody();
          refreshAllActiveViews();
        }
      });
    }

    function renderInvoiceDrawerBody() {
      if (!openDrawerHoaDonId) return;
      const bodyEl = document.getElementById('drawer-invoice-body');
      const prevBodyScroll = bodyEl ? bodyEl.scrollTop : 0;
      const prevStagedGrid = document.getElementById('staged-dishes-grid');
      const prevGridScroll = prevStagedGrid ? prevStagedGrid.scrollTop : 0;
      const store = AnyenDB.getDB();
      const hd = (store.HOA_DON || []).find(function (h) { return Number(h.id) === openDrawerHoaDonId; });
      if (!hd) { closeInvoiceDrawer(); return; }

      const tb = (store.BAN || []).find(function (b) { return Number(b.id) === Number(hd.ban_id); });
      const nv = hd.nhan_vien_id ? (store.NHAN_VIEN || []).find(function (n) { return Number(n.id) === Number(hd.nhan_vien_id); }) : null;
      const details = (store.CHI_TIET_HOA_DON || []).filter(function (c) { return Number(c.hoa_don_id) === Number(hd.id); });
      const history = (store.LICH_SU_HOA_DON || []).filter(function (l) { return Number(l.hoa_don_id) === Number(hd.id); });
      const dishes = (store.MON_AN || []).filter(function (m) { return Boolean(m.con_phuc_vu); });

      const isPaid = hd.trang_thai === 'Đã thanh toán';
      const isCancelled = hd.trang_thai === 'Đã hủy';
      const isLocked = isPaid || isCancelled;
      const canAddOrModifyDishes = hd.trang_thai === 'Đã xác nhận' || hd.trang_thai === 'Đang phục vụ';

      document.getElementById('drawer-invoice-badge').textContent = `Đơn #${hd.id} · ${hd.ma_dat_ban} · ${hd.ngay_dat} lúc ${String(hd.gio_den).slice(0, 5)} · ${hd.so_nguoi} khách`;
      document.getElementById('drawer-invoice-title').textContent = `${hd.ten_lien_he} — Bàn ${tb ? tb.so_ban : '?'}`;

      // Stepper indicator
      const steps = AnyenDB.INVOICE_STATUSES.filter(status => status !== 'Đã hủy');

      // Next-step action buttons ONLY (zero confusing backward/random status buttons)
      let nextActionsHtml = '';
      if (hd.trang_thai === 'Chờ xác nhận') {
        nextActionsHtml = `
          <button type="button" onclick="drawerTransitionWithConfirm('Đã xác nhận')" class="ay-btn-primary px-4 py-2 text-xs">Xác nhận giữ bàn →</button>
          <button type="button" onclick="drawerCancelOrder()" class="px-3.5 py-2 rounded-xl text-xs bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 border border-rose-500/40 cursor-pointer">Hủy đơn</button>
        `;
      } else if (hd.trang_thai === 'Đã xác nhận') {
        nextActionsHtml = `
          <button type="button" onclick="drawerTransitionWithConfirm('Đang phục vụ')" class="ay-btn-primary px-4 py-2 text-xs">Khách đã vào bàn →</button>
          <button type="button" onclick="drawerCancelOrder()" class="px-3.5 py-2 rounded-xl text-xs bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 border border-rose-500/40 cursor-pointer">Hủy đơn</button>
        `;
      } else if (hd.trang_thai === 'Đang phục vụ') {
        nextActionsHtml = `
          <button type="button" onclick="drawerCheckoutOrder()" class="ay-btn-primary px-4 py-2 text-xs">Thanh toán &amp; Chốt đơn (${AnyenDB.formatCurrency(hd.tong_thanh_toan)}) →</button>
        `;
      }

      // Staged Add Panel calculation
      const stagedIds = Object.keys(stagedAddCart);
      let stagedTotal = 0;
      let stagedQtySum = 0;
      const stagedRowsHtml = stagedIds.map(function (id) {
        const mon = (store.MON_AN || []).find(function (m) { return Number(m.id) === Number(id); });
        if (!mon) return '';
        const q = stagedAddCart[id];
        const amt = (Number(mon.gia) || 0) * q;
        stagedTotal += amt;
        stagedQtySum += q;
        return `
          <div class="flex items-center justify-between gap-2 py-1.5 text-xs">
            <span class="text-[#f4efe5] truncate">${AnyenDB.escapeHtml(mon.ten_mon)}</span>
            <div class="flex items-center gap-2 shrink-0">
              <button type="button" onclick="stageDishDelta(${mon.id}, -1)" class="w-6 h-6 rounded bg-white/10 hover:bg-white/20 cursor-pointer">-</button>
              <span class="font-bold text-[#88f9c0] w-4 text-center">${q}</span>
              <button type="button" onclick="stageDishDelta(${mon.id}, 1)" class="w-6 h-6 rounded bg-white/10 hover:bg-white/20 cursor-pointer">+</button>
              <span class="text-[#f4d9a0] w-20 text-right">${AnyenDB.formatCurrency(amt)}</span>
            </div>
          </div>
        `;
      }).join('');

      document.getElementById('drawer-invoice-body').innerHTML = `
        <!-- 1. Tiến trình xử lý & Khóa trạng thái -->
        <div class="ay-card rounded-2xl p-4 space-y-4">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2">
              <span class="text-xs text-[#98a59b]">Trạng thái:</span>
              ${AnyenUI.getInvoiceStatusBadge(hd.trang_thai)}
            </div>
            <div class="text-xs text-[#98a59b]">Phụ trách: <strong class="text-[#f4efe5]">${nv ? AnyenDB.escapeHtml(nv.ho_ten) : 'Chưa gán'}</strong></div>
          </div>

          <!-- Progress Stepper -->
          ${!isCancelled ? `
            <div class="invoice-steps">
              ${steps.map(function (st, idx) {
                const current = st === hd.trang_thai;
                return `
                  <div class="invoice-step ${current ? AnyenUI.statusClass(st) : ''}" ${current ? 'aria-current="step"' : ''}>
                    ${idx + 1}. ${st}
                  </div>
                `;
              }).join('')}
            </div>
          ` : ''}

          ${isLocked ? `
            <div class="ay-note rounded-xl bg-emerald-950/35 border border-emerald-500/30 px-3.5 py-2.5 flex items-center gap-2 text-xs text-emerald-200">
              ${AnyenUI.icon('lock', 'w-4 h-4 shrink-0')}
              <span>${isPaid ? 'Hóa đơn đã thanh toán &amp; chốt sổ — Đã khóa chỉnh sửa để tránh tính trùng tiền.' : 'Đơn đã hủy — Chỉ xem lại thông tin.'}</span>
            </div>
          ` : `
            <div class="grid gap-3 pt-1">
              <label>Ưu đãi hội viên<select class="ay-select text-xs" onchange="drawerVoucher(this.value)">
                <option value="">Không áp dụng</option>
                ${Array.from(new Set([hd.ma_voucher, ...AnyenDB.availableVouchers(hd.khach_hang_id, hd.id).map(v => v.code)].filter(Boolean))).map(code => `<option value="${AnyenDB.escapeHtml(code)}" ${code === hd.ma_voucher ? "selected" : ""}>${AnyenDB.escapeHtml(code)}</option>`).join("")}
              </select></label>
              <div>
                <label class="block text-[11px] text-[#98a59b] mb-1">Hình thức thanh toán</label>
                <select id="drawer-payment-select" onchange="drawerUpdatePayment(this.value)" class="ay-select text-xs py-2">
                  ${AnyenDB.PAYMENT_METHODS.map(function (pm) {
                    return `<option value="${pm}" ${hd.phuong_thuc === pm ? 'selected' : ''}>${pm}</option>`;
                  }).join('')}
                </select>
              </div>
            </div>
            <div class="flex flex-wrap gap-2 pt-1">${nextActionsHtml}</div>
          `}
        </div>

        <!-- 2. CÁC MÓN ĐANG GỌI (Mặc định CHỈ XEM - Không có nút + bên cạnh để tránh bấm nhầm x2!) -->
        <div class="ay-card rounded-2xl p-4 space-y-3">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 class="ay-serif text-base text-[#f4d9a0]">${isLocked ? 'Chi tiết món đã dùng' : 'Các món đang gọi'}</h3>
              <p class="ay-note text-[11px] text-[#98a59b]">${isLocked ? 'Danh sách đã chốt khi thanh toán' : 'Chế độ xem an toàn — không tự cộng thêm khi kiểm tra món'}</p>
            </div>
            ${canAddOrModifyDishes ? `
              <div class="flex items-center gap-1.5">
                <button type="button" onclick="setDrawerMode(drawerMode === 'EDIT_EXISTING' ? 'VIEW' : 'EDIT_EXISTING')"
                        class="ay-btn-ghost px-2.5 py-1.5 text-[11px] ${drawerMode === 'EDIT_EXISTING' ? 'border-amber-400 text-amber-200' : ''}">
                  ${drawerMode === 'EDIT_EXISTING' ? 'Xong điều chỉnh' : 'Điều chỉnh món'}
                </button>
                <button type="button" onclick="setDrawerMode(drawerMode === 'ADD_STAGED' ? 'VIEW' : 'ADD_STAGED')"
                        class="ay-btn-primary px-3 py-1.5 text-[11px]">
                  ${drawerMode === 'ADD_STAGED' ? 'Đóng chọn món' : '+ Gọi thêm món'}
                </button>
              </div>
            ` : ''}
          </div>

          <!-- Safe Read-Only List (or explicit Edit Mode) -->
          <div class="rounded-xl bg-black/25 border border-white/5 divide-y divide-white/5">
            ${details.length === 0 ? '<div class="p-4 text-center text-xs text-[#98a59b]">Chưa có món nào trong đơn.</div>' : details.map(function (c) {
              const mon = (store.MON_AN || []).find(function (m) { return Number(m.id) === Number(c.mon_an_id); });
              const dishName = mon ? mon.ten_mon : `Món #${c.mon_an_id}`;
              return `
                <div class="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div class="min-w-0">
                    <div class="font-medium text-[#f4efe5] truncate">${AnyenDB.escapeHtml(dishName)}</div>
                    <div class="text-[11px] text-[#98a59b]">${AnyenDB.formatCurrency(c.don_gia)} / phần</div>
                  </div>
                  <div class="flex items-center gap-3 shrink-0">
                    ${drawerMode === 'EDIT_EXISTING' && canAddOrModifyDishes ? `
                      <div class="inline-flex items-center gap-1.5 bg-amber-950/30 border border-amber-500/30 rounded-lg px-1.5 py-0.5">
                        <button type="button" onclick="confirmAdjustExistingDish(${c.mon_an_id}, -1)" class="w-5 h-5 rounded bg-white/10 hover:bg-white/20 cursor-pointer">-</button>
                        <span class="font-bold text-amber-200 w-5 text-center">${c.so_luong}</span>
                        <button type="button" onclick="confirmAdjustExistingDish(${c.mon_an_id}, 1)" class="w-5 h-5 rounded bg-white/10 hover:bg-white/20 cursor-pointer">+</button>
                        <button type="button" onclick="confirmRemoveExistingDish(${c.mon_an_id})" class="text-rose-300 hover:text-rose-200 px-1 cursor-pointer" title="Xóa món">✕</button>
                      </div>
                    ` : `
                      <span class="px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-[#f4efe5] font-semibold">× ${c.so_luong}</span>
                    `}
                    <span class="font-semibold text-[#f4d9a0] w-24 text-right">${AnyenDB.formatCurrency(c.thanh_tien)}</span>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <!-- Staged Add-New-Dishes Panel (Separate from Existing Dishes!) -->
          ${drawerMode === 'ADD_STAGED' && canAddOrModifyDishes ? `
            <div class="rounded-2xl bg-[#88f9c0]/[0.06] border border-[#88f9c0]/35 p-4 space-y-3 ay-animate-in">
              <div class="flex items-center justify-between">
                <span class="ay-note text-xs font-semibold text-[#88f9c0]">Chọn món muốn gọi thêm cho bàn</span>
                <span class="ay-note text-[11px] text-[#98a59b]">Chưa cộng tiền cho tới khi bạn xác nhận</span>
              </div>

              <div id="staged-dishes-grid" class="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                ${dishes.map(function (m) {
                  const q = stagedAddCart[m.id] || 0;
                  return `
                    <div class="rounded-xl bg-black/35 border ${q > 0 ? 'border-[#88f9c0]/60' : 'border-white/10'} p-2.5 flex items-center justify-between gap-2 text-xs">
                      <div class="min-w-0">
                        <div class="text-[#f4efe5] font-medium truncate">${AnyenDB.escapeHtml(m.ten_mon)}</div>
                        <div class="text-[11px] text-[#f4d9a0]">${AnyenDB.formatCurrency(m.gia)}</div>
                      </div>
                      <button type="button" onclick="stageDishDelta(${m.id}, 1)" class="px-2.5 py-1 rounded-lg bg-[#88f9c0]/15 hover:bg-[#88f9c0]/30 text-[#88f9c0] font-semibold shrink-0 cursor-pointer">
                        ${q > 0 ? `+1 (${q})` : '+ Chọn'}
                      </button>
                    </div>
                  `;
                }).join('')}
              </div>

              ${stagedIds.length > 0 ? `
                <div class="rounded-xl bg-black/40 border border-white/10 p-3 space-y-2">
                  <div class="text-[11px] font-semibold text-[#f4d9a0]">Món sắp thêm (Chưa lưu):</div>
                  <div class="divide-y divide-white/5">${stagedRowsHtml}</div>
                  <div class="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                    <span class="text-xs text-[#98a59b]">Sẽ cộng thêm: <strong class="text-[#88f9c0]">+${AnyenDB.formatCurrency(stagedTotal)}</strong></span>
                    <button type="button" onclick="commitStagedDishes()" class="ay-btn-primary px-4 py-2 text-xs">
                      Xác nhận thêm ${stagedQtySum} phần vào đơn ✓
                    </button>
                  </div>
                </div>
              ` : ''}
            </div>
          ` : ''}

          <!-- Financial Totals -->
          <div class="pt-2 space-y-1.5 text-xs">
            <div class="flex justify-between text-[#98a59b]">
              <span>Tạm tính các món</span>
              <span class="text-[#f4efe5]">${AnyenDB.formatCurrency(hd.tong_tien_goc)}</span>
            </div>
            <div class="flex justify-between text-[#98a59b]">
              <span>Giảm giá ${hd.ma_voucher ? `(${AnyenDB.escapeHtml(hd.ma_voucher)})` : ''}</span>
              <span class="text-[#88f9c0]">-${AnyenDB.formatCurrency(hd.tien_giam)}</span>
            </div>
            <div class="flex justify-between text-sm font-bold pt-2 border-t border-white/10">
              <span class="ay-note text-[#f4d9a0]">Tổng thanh toán</span>
              <span class="ay-note text-[#88f9c0] text-lg">${AnyenDB.formatCurrency(hd.tong_thanh_toan)}</span>
            </div>
          </div>
        </div>

        <!-- 3. Nhật ký xử lý đơn -->
        <div class="ay-card rounded-2xl p-4 space-y-2.5">
          <h3 class="ay-serif text-base text-[#f4d9a0]">Nhật ký phục vụ</h3>
          <div class="space-y-1.5">
            ${history.slice().reverse().map(function (l) {
              return `
                <div class="rounded-xl bg-black/25 border border-white/5 px-3 py-2 text-xs flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <span class="text-[#98a59b]">${l.trang_thai_cu ? AnyenDB.escapeHtml(l.trang_thai_cu) + ' → ' : ''}</span>
                    ${AnyenUI.getInvoiceStatusBadge(l.trang_thai_moi)}
                    <span class="text-[11px] text-[#98a59b] ml-1.5">· ${AnyenDB.escapeHtml(AnyenDB.getActorDisplayName(l.nguoi_thuc_hien_id))}</span>
                  </div>
                  <span class="text-[11px] text-[#98a59b]">${AnyenDB.escapeHtml(l.thoi_gian)}</span>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
      if (bodyEl) bodyEl.scrollTop = prevBodyScroll;
      const newStagedGrid = document.getElementById('staged-dishes-grid');
      if (newStagedGrid) newStagedGrid.scrollTop = prevGridScroll;
    }

    function drawerTransitionWithConfirm(nextStatus) {
      return AnyenDB.withWriteLock(() => {
        const res = AnyenDB.transitionInvoiceStatus(openDrawerHoaDonId, nextStatus);
        if (res.ok) {
          AnyenUI.showToast(`Đã chuyển đơn #${openDrawerHoaDonId} sang "${nextStatus}"`);
          renderInvoiceDrawerBody();
          refreshAllActiveViews();
        } else {
          AnyenUI.showToast(res.error, 'error');
        }
      });
    }

    function drawerVoucher(code) {
      return AnyenDB.withWriteLock(() => {
        const result = AnyenDB.applyInvoiceVoucher(openDrawerHoaDonId, code);
        if (!result.ok) AnyenUI.showToast(result.error, 'error');
        renderInvoiceDrawerBody();
      });
    }

    function drawerCheckoutOrder() {
      const stagedCount = Object.keys(stagedAddCart).reduce(function (s, id) {
        return s + (Number(stagedAddCart[id]) || 0);
      }, 0);
      if (stagedCount > 0) {
        AnyenUI.showToast(`Bạn đang chọn dở ${stagedCount} phần món chưa bấm "Xác nhận thêm". Vui lòng xác nhận hoặc đóng chọn món trước khi thanh toán.`, 'warn');
        return;
      }
      const store = AnyenDB.getDB();
      const hd = (store.HOA_DON || []).find(function (h) { return Number(h.id) === openDrawerHoaDonId; });
      if (!hd) return;
      const pmEl = document.getElementById('drawer-payment-select');
      const pm = pmEl ? pmEl.value : hd.phuong_thuc;
      if (!pm || pm === 'Chưa chọn') {
        AnyenUI.showToast('Vui lòng chọn Hình thức thanh toán trước khi chốt đơn.', 'warn');
        return;
      }
      AnyenUI.openConfirmDialog({
        title: `Xác nhận thanh toán đơn #${hd.id}`,
        message: `Thu ${AnyenDB.formatCurrency(hd.tong_thanh_toan)} qua ${pm}. Sau khi thanh toán, hóa đơn sẽ khóa chỉnh sửa theo số tiền thực thu.`,
        okLabel: 'Hoàn tất thanh toán',
        danger: false,
        onConfirm: function () {
          const latest = AnyenDB.getDB().HOA_DON.find(row => row.id === hd.id);
          if (!latest || latest.tong_thanh_toan !== hd.tong_thanh_toan || openDrawerHoaDonId !== hd.id) {
            AnyenUI.showToast('Phiếu đã thay đổi. Hãy kiểm tra số tiền và xác nhận lại.', 'warn');
            renderInvoiceDrawerBody();
            return;
          }
          const payRes = AnyenDB.transitionInvoiceStatus(hd.id, 'Đã thanh toán', { phuong_thuc: pm });
          if (!payRes.ok) {
            AnyenUI.showToast(payRes.error, 'error');
            return;
          }
          AnyenUI.showToast(`Đã thanh toán thành công đơn #${hd.id}`);
          drawerMode = 'VIEW';
          stagedAddCart = {};
          renderInvoiceDrawerBody();
          refreshAllActiveViews();
        }
      });
    }

    function drawerCancelOrder() {
      const invoiceId = openDrawerHoaDonId;
      if (!invoiceId) return;
      AnyenUI.openConfirmDialog({
        title: `Hủy đơn đặt bàn #${openDrawerHoaDonId}`,
        message: 'Bàn gắn với đơn này sẽ được giải phóng về trạng thái Trống. Bạn chắc chắn muốn hủy?',
        okLabel: 'Xác nhận hủy đơn',
        onConfirm: function () {
          if (openDrawerHoaDonId !== invoiceId) return;
          const cancelRes = AnyenDB.transitionInvoiceStatus(invoiceId, 'Đã hủy');
          if (!cancelRes.ok) {
            AnyenUI.showToast(cancelRes.error, 'error');
            return;
          }
          AnyenUI.showToast(`Đã hủy đơn #${openDrawerHoaDonId}`);
          renderInvoiceDrawerBody();
          refreshAllActiveViews();
        }
      });
    }

    function drawerUpdatePayment(method) {
      return AnyenDB.withWriteLock(() => {
        const store = AnyenDB.getDB();
        const hd = (store.HOA_DON || []).find(function (h) { return Number(h.id) === openDrawerHoaDonId; });
        if (!hd || hd.trang_thai === 'Đã thanh toán' || hd.trang_thai === 'Đã hủy') return;
        const result = AnyenDB.transitionInvoiceStatus(hd.id, hd.trang_thai, {phuong_thuc:method});
        if (!result.ok) { AnyenUI.showToast(result.error, 'error'); return; }
        AnyenUI.showToast(`Đã chọn hình thức: ${method}`);
        refreshAllActiveViews();
      });
    }

    // =======================================================================
    // VIEW 3: KHÁCH HÀNG
    // =======================================================================
