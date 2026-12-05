(function () {
  'use strict';

  const dateEl = document.getElementById('date');
  const timeEl = document.getElementById('time');
  const peopleEl = document.getElementById('people');
  const nameEl = document.getElementById('name');
  const phoneEl = document.getElementById('phone');
  const formEl = document.getElementById('bookform');
  const resultEl = document.getElementById('result');
  let pendingRequest = null;
  if (dateEl && !dateEl.value) dateEl.value = BookingUtils.formatDate(new Date());

  const statusLabels = {
    free: 'Còn bàn',
    pending: 'Chờ xác nhận',
    confirmed: 'Đã xác nhận',
    serving: 'Đang phục vụ',
    maintenance: 'Bảo trì',
    unavailable: 'Ngừng phục vụ'
  };

  function idempotencyKey() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    return Array.from(window.crypto.getRandomValues(new Uint8Array(16)),
      value => value.toString(16).padStart(2, '0')).join('');
  }

  function tableTone(status) {
    if (status === 'pending') return 'pending';
    if (status === 'confirmed' || status === 'serving') return 'busy';
    if (status === 'maintenance' || status === 'unavailable') return 'maint';
    return 'free';
  }

  function showUnavailable(message) {
    document.getElementById('opsTodayCount').textContent = '—';
    document.getElementById('opsPendingCount').textContent = 'Chưa kết nối';
    document.getElementById('opsBusyCount').textContent = '—';
    document.getElementById('opsCapacityPct').textContent = '—';
    document.getElementById('opsGuestCount').textContent = '—';
    document.getElementById('opsMapSummary').textContent = 'SQL chưa sẵn sàng';
    document.getElementById('opsPreviewRows').innerHTML =
      `<div class="row"><span style="grid-column:1/-1;color:var(--muted)">${BookingUtils.escapeHtml(message)}</span></div>`;
    document.getElementById('opsPreviewFloor').replaceChildren();
  }

  async function hydrateOpsPreview() {
    try {
      const board = await BookingApi.todayBoard();
      const summary = board.summary;
      const tables = board.tables;
      document.getElementById('opsTodayCount').textContent = String(summary.reservations).padStart(2, '0');
      document.getElementById('opsPendingCount').textContent = `${summary.pending} chờ xác nhận`;
      document.getElementById('opsBusyCount').textContent = `${String(summary.busy).padStart(2, '0')} / ${tables.length}`;
      document.getElementById('opsCapacityPct').textContent =
        `${tables.length ? Math.round((summary.busy / tables.length) * 100) : 0}% bàn đang phục vụ`;
      document.getElementById('opsGuestCount').textContent = String(summary.guests);
      document.getElementById('opsMapSummary').textContent = `${board.date} · ${tables.length} bàn`;

      const rows = document.getElementById('opsPreviewRows');
      rows.innerHTML = '<div class="row head"><span>Bàn</span><span>Trạng thái</span><span>Lượt đặt</span><span>Khách</span></div>' +
        (tables.length ? tables.map(table =>
          `<div class="row"><span>${BookingUtils.escapeHtml(table.code)}</span>` +
          `<span class="badge ${tableTone(table.status)}">${statusLabels[table.status] || 'Không rõ'}</span>` +
          `<span>${table.reservations}</span><span>${table.guests}</span></div>`
        ).join('') : '<div class="row"><span style="grid-column:1/-1;color:var(--muted)">Chưa có bàn trong hệ thống.</span></div>');

      document.getElementById('opsPreviewFloor').innerHTML = tables.map(table =>
        `<div class="table" data-table-tone="${tableTone(table.status)}">Bàn ${BookingUtils.escapeHtml(table.code)} · ${statusLabels[table.status] || 'Không rõ'}</div>`
      ).join('');
    } catch (error) {
      showUnavailable(error.message);
    }
  }

  if (formEl) {
    formEl.addEventListener('submit', async function (event) {
      event.preventDefault();
      const payload = {
        date: dateEl.value,
        time: timeEl.value,
        guests: Number(peopleEl.value),
        name: nameEl.value.trim(),
        phone: phoneEl.value.trim(),
        note: 'Đặt nhanh từ trang chủ'
      };
      const fingerprint = JSON.stringify(payload);
      if (!pendingRequest || pendingRequest.fingerprint !== fingerprint) {
        pendingRequest = { fingerprint, key: idempotencyKey() };
      }

      const submit = formEl.querySelector('[type="submit"]');
      submit.disabled = true;
      try {
        const row = await BookingApi.create(payload, pendingRequest.key);
        pendingRequest = null;
        const [date, time] = row.arrival.split('T');
        const mineHref = 'dat-ban.html?code=' + encodeURIComponent(row.receipt) + '#mine';
        resultEl.innerHTML = `Đã gửi yêu cầu giữ chỗ (Bàn <strong>${BookingUtils.escapeHtml(row.table)}</strong> · ${BookingUtils.escapeHtml(date)} ${BookingUtils.escapeHtml(time.slice(0, 5))}). <a href="${mineHref}" style="text-decoration:underline;font-weight:700;margin-left:6px;">Xem đơn vừa đặt ↗</a>`;
        nameEl.value = '';
        phoneEl.value = '';
        await hydrateOpsPreview();
      } catch (error) {
        resultEl.textContent = error.message;
      } finally {
        submit.disabled = false;
      }
    });
  }

  hydrateOpsPreview();
})();
