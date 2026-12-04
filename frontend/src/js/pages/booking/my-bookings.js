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
              <h2 class="ay-serif text-xl text-[#f4d9a0]">Tra cứu lịch hẹn bằng mã phiếu và số điện thoại</h2>
              <p class="text-xs text-[#98a59b]">Hoặc <a href="login.html?next=dat-ban.html%23mine" class="text-[#88f9c0] underline">đăng nhập tài khoản hội viên</a> để xem thẻ tích điểm &amp; toàn bộ lịch hẹn.</p>
            </div>
            <form class="booking-lookup" onsubmit="event.preventDefault();lookupByPhone()">
              <label>Mã phiếu<input id="lookup-code-input" value="${AnyenDB.escapeHtml(bookingCodeQuery)}" class="ay-input" required></label>
              <label>Số điện thoại<input id="lookup-phone-input" type="tel" value="${AnyenDB.escapeHtml(phoneLookupQuery)}" class="ay-input" required></label>
              <button class="ay-btn-primary px-4 py-2 text-xs">Tra cứu</button>
            </form>
          </div>
        `;
        if (phoneLookupQuery && !ctx.authenticated) {
          const invoice = AnyenDB.lookupBooking(bookingCodeQuery, phoneLookupQuery);
          invoices = invoice ? [invoice] : [];
          hasTargetProfile = invoices.length > 0;
        }
      }

      if (!hasTargetProfile) {
        listEl.innerHTML = `
          <div class="ay-card rounded-2xl p-10 text-center space-y-3">
            <p class="text-sm text-[#f4efe5]">${ctx.authenticated ? 'Tài khoản này là tài khoản nội bộ chưa có lịch đặt bàn cá nhân.' : (phoneLookupQuery ? 'Chưa tìm thấy lịch hẹn khớp với mã phiếu và số điện thoại.' : 'Nhập mã phiếu và số điện thoại đã dùng để đặt bàn.')}</p>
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
      bookingCodeQuery = document.getElementById('lookup-code-input').value.trim();
      phoneLookupQuery = document.getElementById('lookup-phone-input').value.trim();
      renderMyBookings();
    }

    function cancelMyBooking(hoaDonId) {
      AnyenUI.openConfirmDialog({
        title: `Hủy yêu cầu đặt bàn #${hoaDonId}`,
        message: 'Bạn có chắc muốn hủy đặt bàn này không?',
        okLabel: 'Xác nhận hủy',
        onConfirm: function () {
          const res = AnyenDB.transitionInvoiceStatus(hoaDonId, 'Đã hủy', { verifyPhone: phoneLookupQuery, verifyCode: bookingCodeQuery });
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
