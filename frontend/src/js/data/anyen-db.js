/* ==========================================================================
   AN YÊN — 11-ENTITY ERD DATABASE ENGINE, AUTH, RBAC & BUSINESS TRIGGERS
   Works seamlessly over both file:// and http(s):// (non-ESM global AnyenDB)
   ========================================================================== */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'erd_11_thuc_the_nha_hang_v1';
  const SESSION_KEY = 'erd_11_thuc_the_session_tai_khoan_id';
  const SEED_ACCOUNT_IDS = [1, 2, 3, 4, 5, 6];

  const VOUCHERS = {
    ANYEN10: { code: 'ANYEN10', points: 50, type: 'percent', value: 10, minOrder: 0, label: 'Giảm 10% tổng món' },
    LINHLONG50K: { code: 'LINHLONG50K', points: 100, type: 'fixed', value: 50000, minOrder: 250000, label: 'Giảm 50.000đ (đơn từ 250k)' },
    VIP15: { code: 'VIP15', points: 150, type: 'percent', value: 15, minOrder: 500000, label: 'Ưu đãi VIP 15% (đơn từ 500k)' }
  };

  const INVOICE_STATUSES = ['Chờ xác nhận', 'Đã xác nhận', 'Đang phục vụ', 'Đã thanh toán', 'Đã hủy'];
  const TABLE_STATUSES = ['Trống', 'Đã xác nhận', 'Đang phục vụ', 'Bảo trì'];
  const PAYMENT_METHODS = ['Chưa chọn', 'Tiền mặt', 'Chuyển khoản VietQR', 'Thẻ tín dụng', 'Ví điện tử'];

  // Một lượt dùng bữa giữ bàn khoảng 120 phút: hai đơn cùng bàn, cùng ngày, cách nhau < 120 phút là trùng.
  const DINING_MINUTES = 120;
  // Các trạng thái còn "giữ" bàn (đơn đã thanh toán / đã hủy thì nhả bàn).
  const ACTIVE_INVOICE_STATUSES = ['Chờ xác nhận', 'Đã xác nhận', 'Đang phục vụ'];
  // Luồng trạng thái hợp lệ của hóa đơn: không được nhảy cóc, không mở lại đơn đã chốt.
  const INVOICE_STATUS_FLOW = {
    'Chờ xác nhận': ['Đã xác nhận', 'Đã hủy'],
    'Đã xác nhận': ['Đang phục vụ', 'Đã hủy'],
    'Đang phục vụ': ['Đã thanh toán', 'Đã hủy'],
    'Đã thanh toán': [],
    'Đã hủy': []
  };

  const ENTITIES = global.AnyenSchema(TABLE_STATUSES, PAYMENT_METHODS, INVOICE_STATUSES);

  // =========================================================================
  // FORMATTERS & UTILITIES
  // =========================================================================
  const { formatDate, formatDatetime, normalizeTime, isValidDateStr, isValidTimeStr, timeToMinutes, normalizePhone, isValidPhone, isValidEmail, formatCurrency, normalizeRoleName, escapeHtml } = global.AnyenFormatters;

  // =========================================================================
  // RICH SEED DATA (11 TABLES)
  // =========================================================================
  const createSeedData = global.AnyenSeed;

  // =========================================================================
  // STATE & STORAGE
  // =========================================================================
  const { getDB, saveDB, resetDB, loadDB, createBookingCode, checkedWrite, authWrite, withWriteLock } = global.AnyenStorage({
    STORAGE_KEY, ENTITIES, createSeedData, syncTableStatusFromInvoices, getNextId
  });

  function getEntity(tableName) {
    return ENTITIES.find(function (e) { return e.name === tableName; }) || null;
  }

  function getNextId(tableName) {
    const store = getDB();
    const rows = store[tableName] || [];
    if (rows.length === 0) return 1;
    return rows.reduce((max, row) => Math.max(max, Number(row.id) || 0), 0) + 1;
  }

  // =========================================================================
  // AUTHENTICATION & SESSION CONTEXT
  // =========================================================================
  const { getCurrentAccountId, getCurrentAccount, getRoleForAccount, getRoleGroup, getSessionContext, login, registerCustomer, logout, getAllowedEntitiesForRole, canCreateInTable, canUpdateInTable, canDeleteInTable, getVisibleRowsForTable } = global.AnyenAuth({ getDB, saveDB, getNextId, formatDatetime, normalizePhone, isValidEmail, isValidPhone, normalizeRoleName, SESSION_KEY, ENTITIES });

  const { isOpenInvoice, staffSession, availableVouchers, voucherBalances, exchangeVoucher, applyInvoiceVoucher, calculateVoucherDiscount, recalculateHoaDonTotals } = global.AnyenVouchers({ getDB, getSessionContext, saveDB, formatCurrency, formatDatetime, ACTIVE_INVOICE_STATUSES, VOUCHERS });

  function getActorAccountId(fallbackId) {
    const ctx = getSessionContext();
    if (ctx.authenticated && ctx.account) return Number(ctx.account.id);
    return fallbackId !== undefined && fallbackId !== null && fallbackId !== '' ? Number(fallbackId) : null;
  }

  function appendLichSuHoaDon(entry) {
    const store = getDB();
    const lsList = store.LICH_SU_HOA_DON || [];
    const actor = entry.nguoi_thuc_hien_id !== undefined ? entry.nguoi_thuc_hien_id : getActorAccountId();
    lsList.push({
      id: getNextId('LICH_SU_HOA_DON'),
      hoa_don_id: Number(entry.hoa_don_id),
      nguoi_thuc_hien_id: actor === null || actor === undefined || actor === '' ? null : Number(actor),
      trang_thai_cu: entry.trang_thai_cu ?? null,
      trang_thai_moi: String(entry.trang_thai_moi),
      thoi_gian: entry.thoi_gian || formatDatetime(new Date())
    });
    store.LICH_SU_HOA_DON = lsList;
  }

  function syncTableStatusFromInvoices(banId, preferredStatus, timestamp) {
    const store = getDB();
    const banIdx = (store.BAN || []).findIndex(function (b) { return Number(b.id) === Number(banId); });
    if (banIdx === -1) return;
    const ban = store.BAN[banIdx];
    if (ban.trang_thai === 'Bảo trì') return;

    const now = timestamp || formatDatetime(new Date());
    const at = Date.parse(now.replace(" ", "T"));
    const activeTodayForTable = (store.HOA_DON || []).filter(function (h) {
      return Number(h.ban_id) === Number(banId) &&
        at >= Date.parse(h.ngay_dat + "T" + h.gio_den) &&
        at < Date.parse(h.ngay_dat + "T" + h.gio_den) + DINING_MINUTES * 60000 &&
        !['Đã thanh toán', 'Đã hủy'].includes(h.trang_thai);
    });

    const status = ['Đang phục vụ', 'Đã xác nhận'].find(value =>
      activeTodayForTable.some(invoice => invoice.trang_thai === value)) || 'Trống';
    if (ban.trang_thai === status) return false;
    ban.trang_thai = status;
    ban.ngay_cap_nhat = now;
    return true;
  }

  function transitionInvoiceStatus(hoaDonId, newStatus, extra) {
    const store = getDB();
    const idx = (store.HOA_DON || []).findIndex(function (h) { return Number(h.id) === Number(hoaDonId); });
    if (idx === -1) return { ok: false, error: 'Không tìm thấy hóa đơn.' };
    if (INVOICE_STATUSES.indexOf(newStatus) === -1) {
      return { ok: false, error: 'Trạng thái không hợp lệ.' };
    }

    if (extra?.phuong_thuc && !PAYMENT_METHODS.includes(extra.phuong_thuc)) return {ok:false,error:'Phương thức thanh toán không hợp lệ.'};
    const oldRow = store.HOA_DON[idx];
    const oldStatus = oldRow.trang_thai;
    const now = formatDatetime(new Date());
    const ctx = getSessionContext();
    const isStaff = ctx.authenticated && (ctx.roleGroup === 'ADMIN' || ctx.roleGroup === 'STAFF');

    if ((oldStatus === 'Đã thanh toán' || oldStatus === 'Đã hủy') && oldStatus !== newStatus) {
      return { ok: false, error: 'Hóa đơn đã chốt, không thể thay đổi trạng thái.' };
    }

    if (!isStaff) {
      const khRow = (store.KHACH_HANG || []).find(function (k) {
        return Number(k.id) === Number(oldRow.khach_hang_id);
      });
      const isCustomerOwner = Boolean(
        ctx.authenticated &&
        ctx.roleGroup === 'CUSTOMER' &&
        ctx.khachHang &&
        Number(oldRow.khach_hang_id) === Number(ctx.khachHang.id)
      );
      const isPhoneVerifiedGuest = Boolean(
        !ctx.authenticated &&
        extra &&
        extra.verifyPhone &&
        khRow &&
        normalizePhone(oldRow.sdt_lien_he) &&
        lookupBooking(extra.verifyCode, extra.verifyPhone)?.id === oldRow.id
      );
      if (!isCustomerOwner && !isPhoneVerifiedGuest) {
        return { ok: false, error: 'Bạn không có quyền thao tác trên đơn đặt bàn này.' };
      }
      if (oldStatus !== 'Chờ xác nhận' || newStatus !== 'Đã hủy') {
        return { ok: false, error: 'Khách hàng chỉ có thể hủy đơn khi đang ở trạng thái "Chờ xác nhận".' };
      }
    }

    if (oldStatus === newStatus && (!ACTIVE_INVOICE_STATUSES.includes(oldStatus) || !(extra && extra.phuong_thuc))) {
      return { ok: true, hoaDon: oldRow };
    }

    if (oldStatus !== newStatus) {
      const nextAllowed = INVOICE_STATUS_FLOW[oldStatus] || [];
      if (nextAllowed.indexOf(newStatus) === -1) {
        return {
          ok: false,
          error: `Không thể chuyển từ "${oldStatus}" sang "${newStatus}". Bước hợp lệ tiếp theo: ${nextAllowed.join(' / ') || 'không có'}.`
        };
      }
    }

    let ngayXacNhan = oldRow.ngay_xac_nhan;
    let ngayThanhToan = oldRow.ngay_thanh_toan;
    let nhanVienId = oldRow.nhan_vien_id;

    if (!nhanVienId && ctx.nhanVien) {
      nhanVienId = Number(ctx.nhanVien.id);
    }

    if (newStatus === 'Đã xác nhận' && !ngayXacNhan) {
      ngayXacNhan = now;
    }
    if (newStatus === 'Đang phục vụ' && !ngayXacNhan) {
      ngayXacNhan = now;
    }
    if (newStatus === 'Đã thanh toán' && !ngayThanhToan) {
      if (oldRow.voucher_id) {
        const voucher = availableVouchers(oldRow.khach_hang_id, oldRow.id).find(v => v.id === oldRow.voucher_id && v.code === oldRow.ma_voucher);
        if (!voucher) return {ok:false,error:'Ưu đãi không còn thuộc ví của hội viên.'};
        if (oldRow.tien_giam > 0) voucher.used = true;
        else {
          oldRow.voucher_id = null;
          oldRow.ma_voucher = '';
        }
      }
      ngayThanhToan = now;
      // Award loyalty points once upon payment
      const khIdx = (store.KHACH_HANG || []).findIndex(function (k) {
        return Number(k.id) === Number(oldRow.khach_hang_id);
      });
      if (khIdx !== -1 && oldStatus !== 'Đã thanh toán' && Number(oldRow.tong_thanh_toan) > 0) {
        const earned = Math.max(10, Math.floor((Number(oldRow.tong_thanh_toan) || 0) / 10000));
        store.KHACH_HANG[khIdx].diem_tich_luy = (Number(store.KHACH_HANG[khIdx].diem_tich_luy) || 0) + earned;
        store.KHACH_HANG[khIdx].ngay_cap_nhat = now;
      }
    }

    const updated = Object.assign({}, oldRow, {
      nhan_vien_id: nhanVienId,
      trang_thai: newStatus,
      phuong_thuc: (extra && extra.phuong_thuc) ? extra.phuong_thuc : oldRow.phuong_thuc,
      ngay_xac_nhan: ngayXacNhan,
      ngay_thanh_toan: ngayThanhToan,
      ngay_cap_nhat: now
    });
    store.HOA_DON[idx] = updated;

    if (oldStatus !== newStatus) {
      const khActor = (store.KHACH_HANG || []).find(function (k) {
        return Number(k.id) === Number(oldRow.khach_hang_id);
      });
      const actorId = ctx.authenticated && ctx.account
        ? Number(ctx.account.id)
        : (khActor && khActor.tai_khoan_id ? Number(khActor.tai_khoan_id) : null);
      appendLichSuHoaDon({
        hoa_don_id: oldRow.id,
        nguoi_thuc_hien_id: actorId,
        trang_thai_cu: oldStatus,
        trang_thai_moi: newStatus,
        thoi_gian: now
      });
    }

    syncTableStatusFromInvoices(updated.ban_id, newStatus, now);
    saveDB();
    return { ok: true, hoaDon: updated };
  }

  function addOrUpdateOrderItem(hoaDonId, monAnId, deltaQty, setExactQty) {
    if (!staffSession()) return { ok: false, error: 'Chỉ nhân viên được chỉnh sửa món trên đơn.' };
    return updateOrderItem(hoaDonId, monAnId, deltaQty, setExactQty);
  }

  function addOrderItems(hoaDonId, quantities) {
    if (!staffSession() || !isOpenInvoice(hoaDonId)) return {ok:false,error:"Chỉ nhân viên được thêm món trên hóa đơn đang mở."};
    const items = Object.entries(quantities || {});
    if (!items.length || items.some(([id, count]) => !Number.isSafeInteger(count) || count <= 0 ||
        !getDB().MON_AN.some(dish => Number(dish.id) === Number(id) && dish.con_phuc_vu))) {
      return { ok:false, error:"Món hoặc số lượng đã thay đổi. Vui lòng kiểm tra lại." };
    }
    for (const [id, count] of items) updateOrderItem(hoaDonId, id, count, undefined, true);
    return {ok:true,hoaDon:recalculateHoaDonTotals(hoaDonId)};
  }

  function updateOrderItem(hoaDonId, monAnId, deltaQty, setExactQty, batch = false) {
    const store = getDB();
    const hd = (store.HOA_DON || []).find(function (h) { return Number(h.id) === Number(hoaDonId); });
    if (!hd) return { ok: false, error: 'Không tìm thấy đơn đặt bàn.' };
    if (hd.trang_thai === 'Đã thanh toán' || hd.trang_thai === 'Đã hủy') {
      return { ok: false, error: 'Hóa đơn đã chốt, không thể thêm hoặc chỉnh sửa món.' };
    }
    const mon = (store.MON_AN || []).find(function (m) { return Number(m.id) === Number(monAnId); });
    if (!mon) return { ok: false, error: 'Không tìm thấy món ăn.' };

    if (setExactQty !== undefined) {
      const exactNum = Number(setExactQty);
      if (!Number.isInteger(exactNum) || exactNum < 0) {
        return { ok: false, error: 'Số lượng món phải là số nguyên không âm.' };
      }
    } else if (deltaQty !== undefined) {
      const deltaNum = Number(deltaQty);
      if (!Number.isInteger(deltaNum)) {
        return { ok: false, error: 'Số lượng thay đổi phải là số nguyên.' };
      }
    }

    const now = formatDatetime(new Date());
    const idx = (store.CHI_TIET_HOA_DON || []).findIndex(function (c) {
      return Number(c.hoa_don_id) === Number(hoaDonId) && Number(c.mon_an_id) === Number(monAnId);
    });

    const donGia = Number(mon.gia) || 0;
    if (idx !== -1) {
      const currentQty = Number(store.CHI_TIET_HOA_DON[idx].so_luong) || 0;
      const nextQty = setExactQty !== undefined ? Number(setExactQty) : currentQty + Number(deltaQty || 0);
      if (nextQty > currentQty && !Boolean(mon.con_phuc_vu)) {
        return { ok: false, error: `Món "${mon.ten_mon}" hiện đang tạm ngưng phục vụ.` };
      }
      if (nextQty <= 0) {
        store.CHI_TIET_HOA_DON.splice(idx, 1);
      } else {
        store.CHI_TIET_HOA_DON[idx].so_luong = nextQty;
        store.CHI_TIET_HOA_DON[idx].don_gia = donGia;
        store.CHI_TIET_HOA_DON[idx].thanh_tien = donGia * nextQty;
      }
    } else {
      const qty = setExactQty !== undefined ? Number(setExactQty) : Number(deltaQty ?? 1);
      if (qty > 0) {
        if (!Boolean(mon.con_phuc_vu)) {
          return { ok: false, error: `Món "${mon.ten_mon}" hiện đang tạm ngưng phục vụ.` };
        }
        store.CHI_TIET_HOA_DON.push({
          id: getNextId('CHI_TIET_HOA_DON'),
          hoa_don_id: Number(hoaDonId),
          mon_an_id: Number(monAnId),
          so_luong: qty,
          don_gia: donGia,
          thanh_tien: donGia * qty,
          ngay_tao: now
        });
      }
    }

    if (batch) return { ok: true };
    const updatedHd = recalculateHoaDonTotals(hoaDonId, now);
    return { ok: true, hoaDon: updatedHd };
  }

  // =========================================================================
  // CUSTOMER & PUBLIC RESERVATION CREATOR
  // =========================================================================
  const { slotInvoices, getBookableTables, findTableConflict, tableMapState, isTableFree, pickAvailableTable } = global.AnyenTables({ getDB, DINING_MINUTES, timeToMinutes, isValidDateStr, isValidTimeStr });

  const { createReservation, lookupBooking, verifyInvoiceGuestOwnership, requestStaffSupportForInvoice, addDishForTableGuest } = global.AnyenReservations({
    getDB, saveDB, getNextId, getSessionContext,
    getBookableTables, pickAvailableTable, findTableConflict, DINING_MINUTES,
    availableVouchers, calculateVoucherDiscount, VOUCHERS, PAYMENT_METHODS,
    createBookingCode, appendLichSuHoaDon, syncTableStatusFromInvoices, updateOrderItem
  });

  // =========================================================================
  // FOREIGN KEY INTEGRITY CHECK ON DELETE
  // =========================================================================
  function findChildReferences(tableName, recordId) {
    const store = getDB();
    const id = Number(recordId);
    const conflicts = [];

    ENTITIES.forEach(function (ent) {
      ent.fields.forEach(function (f) {
        if (f.key === 'FK' && f.refTable === tableName) {
          const count = (store[ent.name] || []).filter(function (row) {
            return row[f.col] !== null && row[f.col] !== undefined && Number(row[f.col]) === id;
          }).length;
          if (count > 0) {
            conflicts.push({ table: ent.name, column: f.col, count: count });
          }
        }
      });
    });
    return conflicts;
  }

  function deleteRecord(tableName, recordId) {
    const store = getDB();
    if (!canDeleteInTable(tableName)) return { ok: false, error: 'Bạn không có quyền xóa bản ghi này.' };
    if (tableName === 'HOA_DON' && !isOpenInvoice(recordId)) return {ok:false,error:'Hóa đơn đã chốt hoặc không tồn tại.'};
    const conflicts = findChildReferences(tableName, recordId).filter(ref =>
      !(tableName === 'HOA_DON' && ref.table === 'LICH_SU_HOA_DON'));
    if (conflicts.length > 0) {
      const msg = conflicts.map(function (c) {
        return `${c.table}.${c.column} (${c.count} dòng)`;
      }).join(', ');
      return {
        ok: false,
        error: `Không thể xóa bản ghi #${recordId} vì đang được tham chiếu bởi: ${msg}.`
      };
    }

    const rows = store[tableName] || [];
    const target = rows.find(function (r) { return Number(r.id) === Number(recordId); });
    if (!target) {
      return { ok: false, error: 'Không tìm thấy bản ghi cần xóa.' };
    }

    if (tableName === 'CHI_TIET_HOA_DON' && !isOpenInvoice(target.hoa_don_id)) {
      return { ok: false, error: 'Chỉ được xóa món trên hóa đơn đang mở.' };
    }
    store[tableName] = rows.filter(function (r) { return Number(r.id) !== Number(recordId); });

    if (tableName === 'CHI_TIET_HOA_DON') {
      recalculateHoaDonTotals(target.hoa_don_id, formatDatetime(new Date()), false);
    }
    if (tableName === 'HOA_DON') {
      store.LICH_SU_HOA_DON = store.LICH_SU_HOA_DON.filter(log => Number(log.hoa_don_id) !== Number(recordId));
      syncTableStatusFromInvoices(target.ban_id, null, formatDatetime(new Date()));
    }

    saveDB();
    return { ok: true };
  }

  // =========================================================================
  // LOOKUP HELPERS FOR UI
  // =========================================================================
  function isSeedAccount(taiKhoanId) {
    return getDB().TAI_KHOAN.find(account => Number(account.id) === Number(taiKhoanId))?.is_seed === true;
  }

  function getActorDisplayName(taiKhoanId) {
    if (taiKhoanId === null || taiKhoanId === undefined || taiKhoanId === '') {
      return 'Khách vãng lai';
    }
    const store = getDB();
    const acc = (store.TAI_KHOAN || []).find(function (t) { return Number(t.id) === Number(taiKhoanId); });
    if (!acc) return `#${taiKhoanId}`;
    const nv = (store.NHAN_VIEN || []).find(function (n) { return Number(n.tai_khoan_id) === Number(acc.id); });
    if (nv) return `${nv.ho_ten} (${acc.email})`;
    const kh = (store.KHACH_HANG || []).find(function (k) { return Number(k.tai_khoan_id) === Number(acc.id); });
    if (kh) return `${kh.ho_ten} (${acc.email})`;
    return acc.email;
  }

  function getCustomerTier(points) {
    const p = Number(points) || 0;
    if (p >= 500) return { name: 'Linh Long Kim Cương', cls: 'ay-badge-mint' };
    if (p >= 200) return { name: 'Hổ Phách Vàng', cls: 'ay-badge-amber' };
    return { name: 'Thanh Ngọc Hội Viên', cls: 'ay-badge-slate' };
  }

  loadDB();

  global.AnyenDB = {
    STORAGE_KEY: STORAGE_KEY,
    SESSION_KEY: SESSION_KEY,
    SEED_ACCOUNT_IDS: SEED_ACCOUNT_IDS,
    ENTITIES: ENTITIES,
    availableVouchers, voucherBalances, exchangeVoucher: checkedWrite(exchangeVoucher), applyInvoiceVoucher: checkedWrite(applyInvoiceVoucher),
    VOUCHERS: VOUCHERS,
    INVOICE_STATUSES: INVOICE_STATUSES,
    TABLE_STATUSES: TABLE_STATUSES,
    PAYMENT_METHODS: PAYMENT_METHODS,
    withWriteLock,
    loadDB: loadDB,
    saveDB: saveDB,
    resetDB: () => { if (!staffSession() || getSessionContext().roleGroup !== "ADMIN") throw new Error("Cần quyền quản lý."); return resetDB(); },
    getDB: getDB,
    getEntity: getEntity,
    getNextId: getNextId,
    createSeedData: createSeedData,
    formatDate: formatDate,
    formatDatetime: formatDatetime,
    normalizeTime: normalizeTime,
    normalizePhone: normalizePhone,
    formatCurrency: formatCurrency,
    normalizeRoleName: normalizeRoleName,
    escapeHtml: escapeHtml,
    isSeedAccount: isSeedAccount,
    getCurrentAccountId: getCurrentAccountId,
    getCurrentAccount: getCurrentAccount,
    getRoleForAccount: getRoleForAccount,
    getRoleGroup: getRoleGroup,
    getSessionContext: getSessionContext,
    login: authWrite(login),
    registerCustomer: authWrite(registerCustomer),
    logout: logout,
    getAllowedEntitiesForRole: getAllowedEntitiesForRole,
    canCreateInTable: canCreateInTable,
    canUpdateInTable: canUpdateInTable,
    canDeleteInTable: canDeleteInTable,
    getVisibleRowsForTable: getVisibleRowsForTable,
    calculateVoucherDiscount: calculateVoucherDiscount,
    recalculateHoaDonTotals: (...args) => staffSession() ? recalculateHoaDonTotals(...args) : null,
    appendLichSuHoaDon: appendLichSuHoaDon,
    syncTableStatusFromInvoices: syncTableStatusFromInvoices,
    transitionInvoiceStatus: checkedWrite(transitionInvoiceStatus),
    isOpenInvoice,
    addOrderItems: checkedWrite(addOrderItems),
    addOrUpdateOrderItem: checkedWrite(addOrUpdateOrderItem),
    pickAvailableTable: pickAvailableTable,
    getBookableTables,
    isTableFree: isTableFree,
    slotInvoices,
    tableMapState,
    findTableConflict: findTableConflict,
    isValidPhone: isValidPhone,
    isValidEmail: isValidEmail,
    DINING_MINUTES: DINING_MINUTES,
    INVOICE_STATUS_FLOW: INVOICE_STATUS_FLOW,
    createReservation: checkedWrite(createReservation),
    lookupBooking: lookupBooking,
    verifyInvoiceGuestOwnership: verifyInvoiceGuestOwnership,
    requestStaffSupportForInvoice: checkedWrite(requestStaffSupportForInvoice),
    addDishForTableGuest: checkedWrite(addDishForTableGuest),
    findChildReferences: findChildReferences,
    deleteRecord: checkedWrite(deleteRecord),
    getActorDisplayName: getActorDisplayName,
    getCustomerTier: getCustomerTier
  };
})(window);
