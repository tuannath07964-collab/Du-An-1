    function renderCatalogView() {
      const store = AnyenDB.getDB();
      const zones = store.KHU_VUC || [];
      const tables = store.BAN || [];
      const cats = store.DANH_MUC || [];
      const dishes = store.MON_AN || [];

      document.getElementById('catalog-zones-section').innerHTML = `
        <div class="ay-card rounded-2xl p-5 space-y-4">
          <h2 class="ay-serif text-lg text-[#f4d9a0]">Khu vực &amp; Bàn ăn (${zones.length} khu vực · ${tables.length} bàn)</h2>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            ${zones.map(function (z) {
              const zTables = tables.filter(function (t) { return Number(t.khu_vuc_id) === Number(z.id); });
              return `
                <div class="rounded-xl bg-black/25 border border-white/10 p-4 space-y-3">
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <div class="font-semibold text-sm text-[#f4efe5]">${AnyenDB.escapeHtml(z.ten_khu_vuc)}</div>
                      <div class="text-[11px] text-[#98a59b]">${zTables.length} bàn</div>
                    </div>
                    <button type="button" onclick="openEntityModal('KHU_VUC', ${z.id})" class="ay-btn-ghost px-2.5 py-1 text-[11px]">Sửa</button>
                  </div>
                  <div class="flex flex-wrap gap-1.5">
                    ${zTables.map(function (t) {
                      return `<button type="button" onclick="openEntityModal('BAN', ${t.id})" class="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-[#f4efe5] cursor-pointer">${AnyenDB.escapeHtml(t.so_ban)} (${t.suc_chua}c)</button>`;
                    }).join('')}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;

      document.getElementById('catalog-menu-section').innerHTML = cats.map(function (cat) {
        const list = dishes.filter(function (d) { return Number(d.danh_muc_id) === Number(cat.id); });
        return `
          <div class="ay-card rounded-2xl p-5 space-y-4">
            <div class="flex items-center justify-between border-b border-white/10 pb-3">
              <div class="flex items-center gap-2.5">
                <h2 class="ay-serif text-lg text-[#f4d9a0]">${AnyenDB.escapeHtml(cat.ten_danh_muc)}</h2>
                <button type="button" onclick="openEntityModal('DANH_MUC', ${cat.id})" class="text-xs text-[#98a59b] hover:text-[#88f9c0] cursor-pointer">Đổi tên</button>
              </div>
              <span class="text-xs text-[#98a59b]">${list.length} món</span>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              ${list.map(function (d) {
                return `
                  <div class="rounded-xl bg-black/30 border border-white/10 overflow-hidden flex flex-col justify-between">
                    <div>
                      <div class="h-32 overflow-hidden border-b border-white/10">${AnyenUI.renderDishVisual(d, cat.ten_danh_muc)}</div>
                      <div class="p-3.5 space-y-1">
                        <div class="flex items-start justify-between gap-2">
                          <h3 class="text-sm font-semibold text-[#f4efe5]">${AnyenDB.escapeHtml(d.ten_mon)}</h3>
                          <span class="text-xs font-bold text-[#88f9c0] shrink-0">${AnyenDB.formatCurrency(d.gia)}</span>
                        </div>
                        <p class="text-xs text-[#98a59b] leading-relaxed">${AnyenDB.escapeHtml(d.mo_ta || '')}</p>
                      </div>
                    </div>
                    <div class="px-3.5 py-2.5 border-t border-white/5 flex items-center justify-between text-xs gap-2">
                      <button type="button" onclick="toggleDishAvailability(${d.id})" class="${d.con_phuc_vu ? 'text-[#88f9c0]' : 'text-rose-300'} font-medium hover:underline cursor-pointer">
                        ${d.con_phuc_vu ? 'Đang bán (Nhấn để tạm hết)' : 'Đang tạm hết (Mở lại)'}
                      </button>
                      <button type="button" onclick="openEntityModal('MON_AN', ${d.id})" class="ay-btn-ghost px-2.5 py-1 text-[11px]">Sửa món</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        `;
      }).join('');
    }

    function toggleDishAvailability(monAnId) {
      return AnyenDB.withWriteLock(() => {
        if (AnyenDB.getSessionContext().roleGroup !== "ADMIN") return;
        const store = AnyenDB.getDB();
        const dish = (store.MON_AN || []).find(function (m) { return Number(m.id) === Number(monAnId); });
        if (!dish) return;
        dish.con_phuc_vu = !Boolean(dish.con_phuc_vu);
        dish.ngay_cap_nhat = AnyenDB.formatDatetime(new Date());
        AnyenDB.saveDB();
        AnyenUI.showToast(`Đã cập nhật trạng thái món "${dish.ten_mon}"`);
        renderCatalogView();
      });
    }

    // =======================================================================
    // VIEW 6: NHÂN SỰ & TÀI KHOẢN (ADMIN)
    // =======================================================================
