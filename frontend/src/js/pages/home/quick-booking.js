(function(){
  if (typeof AnyenDB === 'undefined') return;
  const dateEl = document.getElementById('date');
  const timeEl = document.getElementById('time');
  const peopleEl = document.getElementById('people');
  const phoneEl = document.getElementById('phone');
  const formEl = document.getElementById('bookform');
  const resultEl = document.getElementById('result');
  if (dateEl && !dateEl.value) dateEl.value = AnyenDB.formatDate(new Date());

  function hydrateOpsPreview() {
    const store = AnyenDB.getDB();
    const today = AnyenDB.formatDate(new Date());
    const invoices = store.HOA_DON || [];
    const tables = store.BAN || [];
    const todayInv = invoices.filter(h => h.ngay_dat === today && h.trang_thai !== 'Đã hủy');
    const pending = todayInv.filter(h => h.trang_thai === 'Chờ xác nhận').length;
    const busy = new Set(todayInv.filter(h => h.trang_thai === 'Đang phục vụ').map(h => Number(h.ban_id))).size;
    const totalGuests = todayInv.reduce((s, h) => s + (Number(h.so_nguoi) || 0), 0);

    const tc = document.getElementById('opsTodayCount');
    const pc = document.getElementById('opsPendingCount');
    const bc = document.getElementById('opsBusyCount');
    const cp = document.getElementById('opsCapacityPct');
    const gc = document.getElementById('opsGuestCount');
    const ms = document.getElementById('opsMapSummary');
    if (tc) tc.textContent = String(todayInv.length).padStart(2, '0');
    if (pc) pc.textContent = `${pending} chờ xác nhận`;
    if (bc) bc.textContent = `${String(busy).padStart(2, '0')} / ${tables.length}`;
    if (cp) cp.textContent = `${tables.length ? Math.round((busy / tables.length) * 100) : 0}% công suất`;
    if (gc) gc.textContent = String(totalGuests);
    if (ms) ms.textContent = `${(store.KHU_VUC || []).length} khu vực · ${tables.length} bàn`;

    const rowsEl = document.getElementById('opsPreviewRows');
    if (rowsEl) {
      const recent = todayInv.slice().sort((a, b) => Number(b.id) - Number(a.id)).slice(0, 4);
      rowsEl.innerHTML = '<div class="row head"><span>Bàn</span><span>Giờ đến</span><span>Khách</span><span>Trạng thái</span></div>' +
        (recent.length ? recent.map(h => {

          const tb = (store.BAN || []).find(b => Number(b.id) === Number(h.ban_id));
          const badgeClass = h.trang_thai === 'Chờ xác nhận' ? 'pending' : ['Đã xác nhận','Đang phục vụ'].includes(h.trang_thai) ? 'busy' : '';
          return `<div class="row"><span>${AnyenDB.escapeHtml(tb ? tb.so_ban : '?')}</span><span>${AnyenDB.escapeHtml(String(h.gio_den).slice(0, 5))}</span><span>${String(h.so_nguoi).padStart(2, '0')}</span><span class="badge ${badgeClass}">${AnyenDB.escapeHtml(h.trang_thai)}</span></div>`;
        }).join('') : '<div class="row"><span style="grid-column:1/-1;color:var(--muted)">Chưa có lịch hẹn nào trong hôm nay.</span></div>');
    }

    const floorEl = document.getElementById('opsPreviewFloor');
    if (floorEl) {
      const occupied = AnyenDB.slotInvoices(today);
      floorEl.innerHTML = tables.map(t => {
        const state = AnyenDB.tableMapState(t, today, null, occupied);
        return `<div class="table" data-table-tone="${state.tone}">Bàn ${AnyenDB.escapeHtml(t.so_ban)} · ${state.label}</div>`;
      }).join('');
    }
  }

  if (formEl) {
    formEl.addEventListener('submit', async function (e) {
      e.preventDefault();
      const submittedPhone = phoneEl ? phoneEl.value.trim() : '';
      const res = await AnyenDB.withWriteLock(() => AnyenDB.createReservation({
        ngay_dat: dateEl ? dateEl.value : AnyenDB.formatDate(new Date()),
        gio_den: timeEl ? timeEl.value : '18:30',
        so_nguoi: peopleEl ? peopleEl.value : 4,
        so_dien_thoai: submittedPhone,
        ghi_chu: 'Đặt nhanh từ trang chủ index.html'
      }));
      if (!res.ok) {
        if (resultEl) resultEl.textContent = res.error;
        return;
      }
      if (resultEl) {
        const code = res.hoaDon.ma_dat_ban;
        BookingReceipt.remember(res.hoaDon);
        const mineHref = 'dat-ban.html?code=' + encodeURIComponent(code) + '#mine';
        resultEl.innerHTML = `Đã gửi yêu cầu giữ chỗ (Bàn <strong>${AnyenDB.escapeHtml(res.ban.so_ban)}</strong> · ${res.hoaDon.ngay_dat} ${String(res.hoaDon.gio_den).slice(0, 5)}). <a href="${mineHref}" style="text-decoration:underline;font-weight:700;margin-left:6px;">Xem đơn vừa đặt ↗</a>`;
      }
      if (phoneEl) phoneEl.value = '';
      hydrateOpsPreview();
    });
  }

  // Trang chủ không hiển thị link Cổng Quản lý nội bộ
  window.addEventListener('storage', e => {
    if (e.key === AnyenDB.STORAGE_KEY || e.key === null) hydrateOpsPreview();
  });
  window.addEventListener('pageshow', e => { if (e.persisted) hydrateOpsPreview(); });
  hydrateOpsPreview();
})();
