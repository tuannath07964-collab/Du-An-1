    function renderPreorderCategories() {
      const store = AnyenDB.getDB();
      const cats = store.DANH_MUC || [];
      const pills = document.getElementById('preorder-cat-pills');

      const allBtn = `
        <button type="button" data-preorder-category="ALL"
                class="px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                  activePreorderCatId === 'ALL' ? 'bg-[#88f9c0] text-[#0b140e] font-semibold' : 'bg-white/5 text-[#98a59b] hover:text-white'
                }">Tất cả món</button>
      `;

      pills.innerHTML = allBtn + cats.map(function (c) {
        const active = Number(activePreorderCatId) === Number(c.id);
        return `
          <button type="button" data-preorder-category="${Number(c.id)}"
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
                    <button type="button" data-dish="${Number(d.id)}" data-delta="-1" class="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer">-</button>
                    <span class="text-xs font-bold text-[#88f9c0] w-4 text-center">${qty}</span>
                  ` : ''}
                  <button type="button" data-dish="${Number(d.id)}" data-delta="1" class="px-2.5 py-1 rounded-lg bg-[#88f9c0]/15 hover:bg-[#88f9c0]/30 text-[#88f9c0] text-[11px] font-semibold cursor-pointer">+ Chọn món</button>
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

      const available = new Set(dishes.filter(d => d.con_phuc_vu).map(d => String(d.id)));
      for (const id of Object.keys(cart)) if (!available.has(id)) delete cart[id];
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
                <button type="button" data-dish="${Number(mon.id)}" data-delta="-${Number(qty)}" title="Xóa món" class="text-rose-300 hover:text-rose-200 px-1 cursor-pointer">✕</button>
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

    document.getElementById('panel-reserve').addEventListener('click', event => {
      const category = event.target.closest('[data-preorder-category]');
      if (category) setPreorderCat(category.dataset.preorderCategory);
      const dish = event.target.closest('[data-dish][data-delta]');
      if (dish) adjustCart(Number(dish.dataset.dish), Number(dish.dataset.delta));
    });
