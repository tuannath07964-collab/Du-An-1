'use strict';
window.AnyenTables = function ({ getDB, DINING_MINUTES, isValidDateStr, isValidTimeStr }) {
  function getBookableTables() {
    const store = getDB();
    const activeZones = (store.KHU_VUC || [])
      .filter(function (z) { return Boolean(z.con_phuc_vu); })
      .map(function (z) { return Number(z.id); });
    return (store.BAN || []).filter(function (b) {
      return activeZones.includes(Number(b.khu_vuc_id)) && b.trang_thai !== 'Bảo trì';
    });
  }

  const diningMilliseconds = DINING_MINUTES * 60_000;

  // Compare restaurant wall-clock times independently of the device's time zone.
  function bookingTimestamp(date, time) {
    if (!isValidTimeStr(time)) return NaN;
    return Date.parse(`${date}T${time}Z`);
  }

  const priority = new Map([['Đang phục vụ', 0], ['Đã xác nhận', 1], ['Chờ xác nhận', 2]]);
  function slotInvoices(date, time, excludeId) {
    const start = time == null ? null : bookingTimestamp(date, time);
    const byTable = new Map();
    for (const invoice of getDB().HOA_DON) {
      if (!priority.has(invoice.trang_thai) || (excludeId && Number(invoice.id) === Number(excludeId))) continue;
      const arrival = bookingTimestamp(invoice.ngay_dat, invoice.gio_den);
      const overlaps = start === null || !Number.isFinite(arrival)
        ? invoice.ngay_dat === date
        : Math.abs(arrival - start) < diningMilliseconds;
      if (!overlaps) continue;
      const id = Number(invoice.ban_id);
      const previous = byTable.get(id);
      if (!previous || priority.get(invoice.trang_thai) < priority.get(previous.trang_thai)) byTable.set(id, invoice);
    }
    return byTable;
  }

  function findTableConflict(banId, ngayDat, gioDen, excludeHoaDonId) {
    return gioDen ? slotInvoices(ngayDat, gioDen, excludeHoaDonId).get(Number(banId)) || null : null;
  }

  function tableMapState(table, date, time, byTable) {
    const invoice = table.trang_thai === 'Bảo trì' ? null : (byTable || slotInvoices(date, time)).get(Number(table.id)) || null;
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

    const occupied = timed ? slotInvoices(ngayDat, gioDen) : null;
    if (preferredBanId) {
      const chosen = fits.find(function (b) { return Number(b.id) === Number(preferredBanId); });
      if (chosen && !occupied?.has(Number(chosen.id))) return chosen;
    }

    let pool = fits;
    if (timed) {
      pool = pool.filter(function (b) { return !occupied.has(Number(b.id)); });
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
  return { slotInvoices, getBookableTables, findTableConflict, tableMapState, isTableFree, pickAvailableTable };
};
