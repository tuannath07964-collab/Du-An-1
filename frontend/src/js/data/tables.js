'use strict';
window.AnyenTables = function ({ getDB, DINING_MINUTES, timeToMinutes, isValidDateStr, isValidTimeStr }) {
  function getBookableTables() {
    const store = getDB();
    const activeZones = (store.KHU_VUC || [])
      .filter(function (z) { return Boolean(z.con_phuc_vu); })
      .map(function (z) { return Number(z.id); });
    return (store.BAN || []).filter(function (b) {
      return activeZones.includes(Number(b.khu_vuc_id)) && b.trang_thai !== 'Bảo trì';
    });
  }

  // ISO date-only strings use UTC midnight, independent of the device's time zone.
  function bookingMinute(date, time) {
    return Date.parse(date + 'T00:00:00Z') / 60000 + timeToMinutes(time);
  }

  function activeTableInvoice(banId, date, time, excludeId) {
    const start = time == null ? null : bookingMinute(date, time);
    const candidates = getDB().HOA_DON.filter(h =>
      Number(h.ban_id) === Number(banId) &&
      (!excludeId || Number(h.id) !== Number(excludeId)) &&
      (start === null ? h.ngay_dat === date : Math.abs(bookingMinute(h.ngay_dat, h.gio_den) - start) < DINING_MINUTES));
    for (const status of ['Đang phục vụ', 'Đã xác nhận', 'Chờ xác nhận']) {
      const invoice = candidates.find(h => h.trang_thai === status);
      if (invoice) return invoice;
    }
    return null;
  }

  function findTableConflict(banId, ngayDat, gioDen, excludeHoaDonId) {
    return gioDen ? activeTableInvoice(banId, ngayDat, gioDen, excludeHoaDonId) : null;
  }

  function tableMapState(table, date, time) {
    const invoice = table.trang_thai === 'Bảo trì' ? null : activeTableInvoice(table.id, date, time);
    const label = table.trang_thai === 'Bảo trì' ? 'Bảo trì' : invoice?.trang_thai || 'Còn bàn';
    const tone = {'Còn bàn':'free', 'Chờ xác nhận':'pending', 'Bảo trì':'maint'}[label] || 'busy';
    return { label, tone, invoice };
  }

  function isTableFree(banId, ngayDat, gioDen, excludeHoaDonId) {
    return !findTableConflict(banId, ngayDat, gioDen, excludeHoaDonId);
  }

  // Chọn bàn phù hợp nhất (nhỏ nhất đủ chỗ). Không bao giờ trả về bàn thiếu chỗ;
  // trả về null nếu không có bàn nào phù hợp. Truyền thêm ngayDat + gioDen để loại bàn đã bị giữ.
  function pickAvailableTable(soNguoi, preferredBanId, ngayDat, gioDen) {
    const need = Math.max(1, Number(soNguoi) || 2);
    const timed = isValidDateStr(ngayDat) && isValidTimeStr(gioDen);
    const fits = getBookableTables().filter(function (b) { return Number(b.suc_chua) >= need; });

    if (preferredBanId) {
      const chosen = fits.find(function (b) { return Number(b.id) === Number(preferredBanId); });
      if (chosen && (!timed || isTableFree(chosen.id, ngayDat, gioDen))) return chosen;
    }

    let pool = fits;
    if (timed) {
      pool = pool.filter(function (b) { return isTableFree(b.id, ngayDat, gioDen); });
    }
    pool = pool.slice().sort(function (a, b) {
      if (!timed) {
        const fa = a.trang_thai === 'Trống' ? 0 : 1;
        const fb = b.trang_thai === 'Trống' ? 0 : 1;
        if (fa !== fb) return fa - fb;
      }
      return Number(a.suc_chua) - Number(b.suc_chua) || Number(a.id) - Number(b.id);
    });
    return pool[0] || null;
  }
  return { getBookableTables, findTableConflict, tableMapState, isTableFree, pickAvailableTable };
};
