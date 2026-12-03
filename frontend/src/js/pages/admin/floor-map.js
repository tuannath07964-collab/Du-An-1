    function renderFloorMap() {
      const today = AnyenDB.formatDate(new Date());
      const zones = AnyenDB.getVisibleRowsForTable('KHU_VUC');
      const tables = AnyenDB.getVisibleRowsForTable('BAN');
      const invoices = AnyenDB.getVisibleRowsForTable('HOA_DON');
      const currentTime = Date.now();
      const byTable = new Map();
      for (const invoice of invoices) {
        if (['Đã thanh toán','Đã hủy'].includes(invoice.trang_thai)) continue;
        const id = Number(invoice.ban_id);
        if (!byTable.has(id)) byTable.set(id, []);
        byTable.get(id).push(invoice);
      }

      document.getElementById('floor-map-zones').innerHTML = zones.map(function (zone) {
        const zTables = tables.filter(function (t) { return Number(t.khu_vuc_id) === Number(zone.id); });
        return `
          <div class="ay-card rounded-2xl p-5 space-y-4">
            <div class="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 class="ay-serif text-lg text-[#f4d9a0]">${AnyenDB.escapeHtml(zone.ten_khu_vuc)}</h2>
                <p class="text-xs text-[#98a59b]">${AnyenDB.escapeHtml(zone.mo_ta || '')}</p>
              </div>
              <span class="ay-badge ${zone.con_phuc_vu ? 'ay-badge-mint' : 'ay-badge-rose'}">
                ${zone.con_phuc_vu ? 'Đang phục vụ' : 'Tạm ngưng'}
              </span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
              ${zTables.map(function (tb) {
                const tableActiveInvs = byTable.get(Number(tb.id)) || [];
                const priority = { 'Đang phục vụ': 1, 'Đã xác nhận': 2, 'Chờ xác nhận': 3 };
                tableActiveInvs.sort(function (a, b) {
                  const aToday = a.ngay_dat === today ? 0 : 1;
                  const bToday = b.ngay_dat === today ? 0 : 1;
                  if (aToday !== bToday) return aToday - bToday;
                  const pa = priority[a.trang_thai] || 9;
                  const pb = priority[b.trang_thai] || 9;
                  if (pa !== pb) return pa - pb;
                  return String(a.ngay_dat + a.gio_den).localeCompare(String(b.ngay_dat + b.gio_den));
                });
                const currentInvoice = tableActiveInvs.find(h => {
                  const start = Date.parse(h.ngay_dat + "T" + h.gio_den);
                  return start <= currentTime && currentTime < start + AnyenDB.DINING_MINUTES * 60000;
                });
                if (currentInvoice) tableActiveInvs.unshift(...tableActiveInvs.splice(tableActiveInvs.indexOf(currentInvoice), 1));
                const activeInv = tableActiveInvs[0] || null;
                const extraCount = Math.max(0, tableActiveInvs.length - 1);

                return `
                  <div class="rounded-2xl bg-black/30 border border-white/10 hover:border-[#88f9c0]/45 p-4 flex flex-col justify-between gap-3 transition">
                    <div class="space-y-2">
                      <div class="flex items-center justify-between">
                        <span class="ay-serif text-xl font-bold text-[#f4efe5]">${AnyenDB.escapeHtml(tb.so_ban)}</span>
                        <span class="text-[11px] text-[#98a59b]">${tb.suc_chua} chỗ</span>
                      </div>
                      <div class="flex items-center justify-between gap-1 flex-wrap">
                        ${AnyenUI.getTableStatusBadge(tb.trang_thai === "Bảo trì" ? tb.trang_thai : currentInvoice?.trang_thai || "Trống")}
                        ${extraCount > 0 ? `<details class="text-xs"><summary class="cursor-pointer text-[#f4d9a0]">+${extraCount} lịch hẹn</summary>
                          ${tableActiveInvs.slice(1).map(h => `<button type="button" class="ay-btn-ghost w-full py-1" onclick="openInvoiceDrawer(${Number(h.id)})">#${Number(h.id)} · ${AnyenDB.escapeHtml(h.ngay_dat)} · ${AnyenDB.escapeHtml(String(h.gio_den).slice(0,5))}</button>`).join('')}
                        </details>` : ''}
                      </div>
                      ${activeInv ? `
                        <div class="text-xs text-[#c4cec6] pt-2 border-t border-white/5 space-y-0.5">
                          <div class="font-medium text-[#f4d9a0] truncate">${AnyenDB.escapeHtml(activeInv.ten_lien_he)}</div>
                          <div class="text-[11px] text-[#98a59b]">${activeInv.ngay_dat !== today ? AnyenDB.escapeHtml(activeInv.ngay_dat) + ' · ' : ''}${AnyenDB.escapeHtml(String(activeInv.gio_den).slice(0, 5))} · ${AnyenDB.formatCurrency(activeInv.tong_thanh_toan)}</div>
                        </div>
                      ` : '<div class="text-xs text-[#98a59b] pt-2">Sẵn sàng đón khách</div>'}
                    </div>

                    <div class="pt-1 space-y-1.5">
                      ${activeInv
                        ? `<button type="button" onclick="openInvoiceDrawer(${Number(activeInv.id)})" class="ay-btn-primary w-full py-2 text-xs">Mở đơn #${activeInv.id}</button>`
                        : `<button type="button" ${tb.trang_thai === 'Bảo trì' ? 'disabled' : `onclick="openNewBookingModal(${tb.id})"`} class="ay-btn-ghost w-full py-2 text-xs">${tb.trang_thai === 'Bảo trì' ? 'Đang bảo trì' : '+ Nhận khách vào bàn'}</button>`
                      }
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        `;
      }).join('');
    }

    // =======================================================================
    // VIEW 2: ĐƠN ĐẶT BÀN & HÓA ĐƠN
    // =======================================================================
