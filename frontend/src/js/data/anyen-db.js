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
  let db = null;
  let loadedSnapshot = null;
  let storageBlocked = false;
  let writerActive = false;
  class StorageFailure extends Error {}

  function storageFailure(message) {
    if (window.AnyenUI) window.AnyenUI.showToast(message, "error");
    else window.alert?.(message);
    return new StorageFailure(message);
  }
  window.addEventListener?.('storage', event => {
    if ((event.key === STORAGE_KEY || event.key === null) && localStorage.getItem(STORAGE_KEY) !== loadedSnapshot) db = null;
  });

  // Older demo snapshots stored two incorrect totals. Match the original
  // invoice and its line items before updating the three monetary fields.
  function repairLegacySeedTotals(seed) {
    const legacyTotals = [
      [3, 1475000, 221250, 1253750],
      [5, 685000, 0, 685000]
    ];
    let changed = false;
    for (const [id, gross, discount, net] of legacyTotals) {
      const row = db.HOA_DON.find(invoice => invoice.id === id);
      if (!row || row.tong_tien_goc !== gross || row.tien_giam !== discount ||
          row.tong_thanh_toan !== net) continue;
      const original = seed.HOA_DON.find(invoice => invoice.id === id);
      const identity = ['khach_hang_id', 'ban_id', 'ghi_chu', 'ma_voucher', 'trang_thai'];
      if (!identity.every(key => row[key] === original[key])) continue;
      const lines = db.CHI_TIET_HOA_DON.filter(line => line.hoa_don_id === id);
      const expected = seed.CHI_TIET_HOA_DON.filter(line => line.hoa_don_id === id);
      const fields = ['id', 'mon_an_id', 'so_luong', 'don_gia', 'thanh_tien'];
      if (lines.length !== expected.length || !expected.every(item =>
        lines.some(line => fields.every(key => line[key] === item[key])))) continue;
      row.tong_tien_goc = original.tong_tien_goc;
      row.tien_giam = original.tien_giam;
      row.tong_thanh_toan = original.tong_thanh_toan;
      changed = true;
    }
    return changed;
  }

  function repairLegacySeedHistory(seed) {
    let changed = false;
    const logs = db.LICH_SU_HOA_DON;
    const matchesSeed = (row, id) => {
      const original = seed.HOA_DON.find(item => item.id === id);
      return row && ['khach_hang_id', 'ban_id', 'ghi_chu', 'trang_thai', 'ma_voucher']
        .every(key => row[key] === original[key]);
    };
    const pending = db.HOA_DON.find(row => row.id === 4);
    const creation = logs.find(log => log.id === 9 && log.hoa_don_id === 4);
    const receptionist = db.NHAN_VIEN.find(row => row.id === 3 && row.tai_khoan_id === 4);
    if (matchesSeed(pending, 4) && pending.nhan_vien_id === null && receptionist &&
        creation && creation.nguoi_thuc_hien_id === receptionist.tai_khoan_id &&
        creation.trang_thai_cu === null && creation.trang_thai_moi === pending.trang_thai &&
        creation.thoi_gian === pending.ngay_tao) {
      pending.nhan_vien_id = receptionist.id;
      changed = true;
    }

    const paid = db.HOA_DON.find(row => row.id === 5);
    const history = logs.filter(log => log.hoa_don_id === 5);
    const first = history.find(log => log.id === 10);
    const last = history.find(log => log.id === 11);
    if (matchesSeed(paid, 5) && history.length === 2 && first && last &&
        first.trang_thai_cu === null && first.trang_thai_moi === 'Chờ xác nhận' &&
        first.nguoi_thuc_hien_id === 3 && first.thoi_gian === paid.ngay_tao &&
        last.trang_thai_cu === 'Đang phục vụ' && last.trang_thai_moi === paid.trang_thai &&
        last.nguoi_thuc_hien_id === 2 && last.thoi_gian === paid.ngay_thanh_toan) {
      const nextId = getNextId('LICH_SU_HOA_DON');
      const missing = seed.LICH_SU_HOA_DON.filter(log => log.hoa_don_id === 5 &&
        ['Đã xác nhận', 'Đang phục vụ'].includes(log.trang_thai_moi));
      logs.splice(logs.indexOf(last), 0, ...missing.map((log, i) =>
        Object.assign({}, log, { id: nextId + i, thoi_gian: paid.ngay_xac_nhan })));
      changed = true;
    }
    return changed;
  }

  function createBookingCode(invoices) {
    const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    let code;
    do {
      const bytes = crypto.getRandomValues(new Uint8Array(8));
      const digits = Array.from(bytes, byte => alphabet[byte % 32]).join('');
      code = 'AY-' + digits.slice(0, 4) + '-' + digits.slice(4);
    } while (invoices.some(row => row.ma_dat_ban === code));
    return code;
  }

  function initializeBookingContacts(store) {
    let changed = false;
    const contacts = new Map(store.KHACH_HANG.map(row => [Number(row.id), row]));
    for (const invoice of store.HOA_DON) {
      if (!invoice.ma_dat_ban) {
        invoice.ma_dat_ban = createBookingCode(store.HOA_DON);
        invoice.ma_cu = String(invoice.id);
        changed = true;
      }
      if (invoice.ten_lien_he == null || invoice.sdt_lien_he == null) {
        const customer = contacts.get(Number(invoice.khach_hang_id));
        invoice.ten_lien_he ??= customer?.ho_ten || 'Khách';
        invoice.sdt_lien_he ??= customer?.so_dien_thoai || '';
        changed = true;
      }
    }
    return changed;
  }

  function loadDB() {
    const seed = createSeedData();
    let stored;
    storageBlocked = false;
    try {
      loadedSnapshot = localStorage.getItem(STORAGE_KEY);
      stored = JSON.parse(loadedSnapshot);
      if (loadedSnapshot !== null && (!stored || typeof stored !== "object" || Array.isArray(stored))) throw new Error();
    } catch (e) {
      storageBlocked = true;
      storageFailure("Chưa đọc được dữ liệu đã lưu. Trang chỉ hiển thị bản mẫu và sẽ không ghi đè dữ liệu.");
      db = seed;
      initializeBookingContacts(db);
      return db;
    }
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) {
      db = seed;
      initializeBookingContacts(db);
      for (const table of db.BAN) syncTableStatusFromInvoices(table.id);
      try { persistLoadedSnapshot(); } catch (error) {
        if (!(error instanceof StorageFailure)) throw error;
        db = seed;
        storageBlocked = true;
      }
      return db;
    }
    db = stored;
    let changed = false;
    for (const entity of ENTITIES) {
      if (!Array.isArray(db[entity.name])) {
        db[entity.name] = seed[entity.name];
        changed = true;
      }
    }
    for (const account of db.TAI_KHOAN) {
      if (typeof account.is_seed === 'boolean') continue;
      const original = seed.TAI_KHOAN.find(row => row.id === Number(account.id));
      const seedRole = original && db.VAI_TRO.find(role => Number(role.id) === original.vai_tro_id);
      // Original demo roles and accounts were created together. Email and the
      // original demo credential also identify older snapshots missing dates.
      const sameCreation = seedRole?.ngay_tao && account.ngay_tao === seedRole.ngay_tao;
      const sameEmail = original && original.email === String(account.email).trim().toLowerCase();
      const sameCredential = original && account.mat_khau_ma_hoa === original.mat_khau_ma_hoa;
      account.is_seed = Boolean(original && ((sameCreation && (sameEmail || sameCredential))
        || (sameEmail && sameCredential)));
      changed = true;
    }
    const totalsChanged = repairLegacySeedTotals(seed);
    const historyChanged = repairLegacySeedHistory(seed);
    for (const table of db.BAN) {
      if (syncTableStatusFromInvoices(table.id)) changed = true;
    }
    const contactsChanged = initializeBookingContacts(db);
    if (changed || totalsChanged || historyChanged || contactsChanged) {
      const upgraded = db;
      try { persistLoadedSnapshot(); } catch (error) {
        if (!(error instanceof StorageFailure)) throw error;
        db = upgraded;
        storageBlocked = true;
      }
    }
    return db;
  }

  function saveDB() {
    if (!db) throw storageFailure("Dữ liệu đã thay đổi. Vui lòng tải lại trước khi lưu.");
    try {
      if (storageBlocked) throw new Error();
      if (localStorage.getItem(STORAGE_KEY) !== loadedSnapshot) {
        throw new StorageFailure("Một tab khác đã lưu thay đổi. Vui lòng tải lại và thử lại.");
      }
      const next = JSON.stringify(db);
      localStorage.setItem(STORAGE_KEY, next);
      loadedSnapshot = next;
    } catch (error) {
      db = null;
      throw storageFailure(error instanceof StorageFailure ? error.message : "Không lưu được dữ liệu. Kiểm tra dung lượng và quyền lưu trữ của trình duyệt.");
    }
  }

  function resetDB() {
    db = createSeedData();
    initializeBookingContacts(db);
    for (const table of db.BAN) syncTableStatusFromInvoices(table.id);
    saveDB();
    return db;
  }

  function getDB() {
    return db || loadDB();
  }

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
  const { getBookableTables, findTableConflict, tableMapState, isTableFree, pickAvailableTable } = global.AnyenTables({ getDB, DINING_MINUTES, timeToMinutes, isValidDateStr, isValidTimeStr });

  function createReservation(payload) {
    if (!payload || typeof payload !== "object") return {ok:false,error:"Thiếu thông tin đặt bàn."};
    const store = getDB();
    const now = formatDatetime(new Date());
    const ctx = getSessionContext();

    const ngayDat = String(payload.ngay_dat || formatDate(new Date())).trim();
    const gioDen = normalizeTime(payload.gio_den || '18:30');
    const soNguoiRaw = Number(payload.so_nguoi === undefined || payload.so_nguoi === '' ? 2 : payload.so_nguoi);
    const ghiChu = String(payload.ghi_chu || '').trim();
    const phuongThuc = String(payload.phuong_thuc || 'Chưa chọn').trim();
    const maVoucher = String(payload.ma_voucher || '').trim().toUpperCase();
    const isStaff = ctx.roleGroup === 'ADMIN' || ctx.roleGroup === 'STAFF';

    // ---------- Kiểm tra đầu vào (trước khi ghi bất cứ dữ liệu nào) ----------
    if (!isValidDateStr(ngayDat)) {
      return { ok: false, error: 'Ngày đặt bàn không hợp lệ.' };
    }
    if (!isValidTimeStr(gioDen)) {
      return { ok: false, error: 'Giờ đến không hợp lệ (định dạng HH:MM).' };
    }
    if (!Number.isInteger(soNguoiRaw) || soNguoiRaw < 1) {
      return { ok: false, error: 'Số khách phải là số nguyên từ 1 trở lên.' };
    }
    const soNguoi = soNguoiRaw;

    // Khách hàng / khách vãng lai không được đặt vào quá khứ (nhân viên được ghi nhận lại đơn đã xảy ra).
    if (!isStaff) {
      const today = formatDate(new Date());
      if (ngayDat < today) {
        return { ok: false, error: 'Không thể đặt bàn cho ngày đã qua.' };
      }
      if (ngayDat === today) {
        const d = new Date();
        if (timeToMinutes(gioDen) < d.getHours() * 60 + d.getMinutes()) {
          return { ok: false, error: 'Giờ đến đã qua, vui lòng chọn khung giờ muộn hơn.' };
        }
      }
    }

    const phone = String(payload.so_dien_thoai || '').trim();
    const guestName = String(payload.ho_ten || '').trim();
    if (phone && !isValidPhone(phone)) {
      return { ok: false, error: 'Số điện thoại không hợp lệ (ví dụ: 0901 234 567).' };
    }
    if (!phone && !isStaff && !ctx.khachHang) {
      return { ok: false, error: 'Vui lòng nhập số điện thoại để nhà hàng liên hệ xác nhận.' };
    }

    const requestedStatus = String(payload.trang_thai || 'Chờ xác nhận');
    if (!PAYMENT_METHODS.includes(phuongThuc)) return {ok:false,error:'Phương thức thanh toán không hợp lệ.'};
    const allowedInitial = isStaff ? ['Chờ xác nhận', 'Đã xác nhận', 'Đang phục vụ'] : ['Chờ xác nhận'];
    if (allowedInitial.indexOf(requestedStatus) === -1) {
      return { ok: false, error: 'Trạng thái ban đầu của đơn không hợp lệ.' };
    }

    if (maVoucher && !VOUCHERS[maVoucher]) {
      return { ok: false, error: `Mã ưu đãi "${maVoucher}" không tồn tại.` };
    }

    if (payload.items != null && !Array.isArray(payload.items)) return {ok:false,error:'Danh sách món không hợp lệ.'};
    const rawItems = Array.isArray(payload.items) ? payload.items : [];
    const normalizedItems = [];
    for (let i = 0; i < rawItems.length; i++) {
      const item = rawItems[i] || {};
      const qty = Number(item.so_luong);
      if (!Number.isInteger(qty) || qty < 1) {
        return { ok: false, error: 'Số lượng món đặt trước phải là số nguyên từ 1 trở lên.' };
      }
      const mon = (store.MON_AN || []).find(function (m) { return Number(m.id) === Number(item.mon_an_id); });
      if (!mon) {
        return { ok: false, error: `Món ăn #${item.mon_an_id} không tồn tại trong thực đơn.` };
      }
      if (!Boolean(mon.con_phuc_vu)) {
        return { ok: false, error: `Món "${mon.ten_mon}" hiện đang tạm ngưng phục vụ.` };
      }
      const existingItem = normalizedItems.find(function (x) { return x.mon.id === mon.id; });
      if (existingItem) existingItem.qty += qty;
      else normalizedItems.push({ mon: mon, qty: qty });
    }

    // ---------- Chọn / kiểm tra bàn ----------
    const bookable = getBookableTables();
    const maxCapacity = bookable.reduce(function (m, b) { return Math.max(m, Number(b.suc_chua) || 0); }, 0);
    if (maxCapacity === 0) {
      return { ok: false, error: 'Hiện chưa có bàn khả dụng.' };
    }
    if (soNguoi > maxCapacity) {
      return { ok: false, error: `Mỗi bàn nhận tối đa ${maxCapacity} khách. Với nhóm đông hơn, vui lòng liên hệ trực tiếp nhà hàng.` };
    }

    let table = null;
    if (payload.ban_id) {
      table = bookable.find(function (b) { return Number(b.id) === Number(payload.ban_id); }) || null;
      if (!table) {
        return { ok: false, error: 'Bàn đã chọn không tồn tại hoặc đang ngừng phục vụ.' };
      }
      if (Number(table.suc_chua) < soNguoi) {
        return { ok: false, error: `Bàn ${table.so_ban} chỉ có ${table.suc_chua} chỗ, không đủ cho ${soNguoi} khách.` };
      }
      const clash = findTableConflict(table.id, ngayDat, gioDen);
      if (clash) {
        return {
          ok: false,
          error: `Bàn ${table.so_ban} đã có đơn #${clash.id} lúc ${String(clash.gio_den).slice(0, 5)} cùng ngày (mỗi lượt dùng bữa giữ bàn khoảng ${DINING_MINUTES / 60} giờ). Vui lòng chọn bàn hoặc giờ khác.`
        };
      }
    } else {
      table = pickAvailableTable(soNguoi, null, ngayDat, gioDen);
      if (!table) {
        return { ok: false, error: 'Không còn bàn trống phù hợp vào khung giờ này. Vui lòng chọn giờ khác.' };
      }
    }

    // ---------- Từ đây mới bắt đầu ghi dữ liệu ----------
    const staffCustomer = isStaff && (payload.khach_hang_id
      ? store.KHACH_HANG.find(k => Number(k.id) === Number(payload.khach_hang_id))
      : phone && store.KHACH_HANG.find(k => normalizePhone(k.so_dien_thoai) === normalizePhone(phone)));
    const memberId = isStaff ? staffCustomer?.id : ctx.khachHang?.id;
    const voucher = maVoucher && availableVouchers(memberId).find(v => v.code === maVoucher);
    if (maVoucher) {
      if (!voucher) return {ok:false,error:'Ưu đãi chưa có trong ví của tài khoản này.'};
      const check = calculateVoucherDiscount(maVoucher, normalizedItems.reduce((sum, item) => sum + item.qty * item.mon.gia, 0));
      if (!check.valid) return {ok:false,error:check.reason};
    }
    const normInputPhone = normalizePhone(phone);
    let khachHang = null;
    if (isStaff && payload.khach_hang_id) {
      khachHang = (store.KHACH_HANG || []).find(function (k) {
        return Number(k.id) === Number(payload.khach_hang_id);
      }) || null;
      if (!khachHang) return {ok:false,error:'Không tìm thấy khách hàng được chỉ định.'};
    } else if (ctx.khachHang) {
      khachHang = ctx.khachHang;
    }

    if (!khachHang) {
      if (normInputPhone && ctx.roleGroup !== "CUSTOMER") {
        khachHang = (store.KHACH_HANG || []).find(function (k) {
          return (isStaff || !k.tai_khoan_id) && normalizePhone(k.so_dien_thoai) === normInputPhone;
        }) || null;
      }
      if (!khachHang) {
        const newKhId = getNextId('KHACH_HANG');
        khachHang = {
          id: newKhId,
          tai_khoan_id: (ctx.authenticated && ctx.roleGroup === 'CUSTOMER') ? Number(ctx.account.id) : null,
          ho_ten: guestName || (phone ? `Khách đặt (${phone})` : 'Thực khách An Yên'),
          so_dien_thoai: phone,
          diem_tich_luy: 0,
          ngay_tao: now,
          ngay_cap_nhat: now
        };
        store.KHACH_HANG.push(khachHang);
      }
    }

    const newHdId = getNextId('HOA_DON');
    let tongGoc = 0;

    normalizedItems.forEach(function (entry) {
      const mon = entry.mon;
      const qty = entry.qty;
      const donGia = Number(mon.gia) || 0;
      const thanhTien = donGia * qty;
      tongGoc += thanhTien;
      store.CHI_TIET_HOA_DON.push({
        id: getNextId('CHI_TIET_HOA_DON'),
        hoa_don_id: newHdId,
        mon_an_id: Number(mon.id),
        so_luong: qty,
        don_gia: donGia,
        thanh_tien: thanhTien,
        ngay_tao: now
      });
    });

    const voucherCheck = calculateVoucherDiscount(maVoucher, tongGoc);
    const tienGiam = voucherCheck.valid ? voucherCheck.discount : 0;
    const tongThanhToan = Math.max(0, tongGoc - tienGiam);
    const initialStatus = requestedStatus;

    const newHoaDon = {
      id: newHdId,
      ma_dat_ban: createBookingCode(store.HOA_DON),
      ten_lien_he: guestName || (ctx.khachHang || isStaff ? khachHang.ho_ten : 'Khách đặt bàn'),
      sdt_lien_he: phone || khachHang.so_dien_thoai || '',
      khach_hang_id: Number(khachHang.id),
      nhan_vien_id: ctx.nhanVien ? Number(ctx.nhanVien.id) : null,
      ban_id: Number(table.id),
      ngay_dat: ngayDat,
      gio_den: gioDen,
      so_nguoi: soNguoi,
      ghi_chu: ghiChu,
      voucher_id: voucher?.id || null,
      ma_voucher: voucherCheck.valid ? maVoucher : '',
      tong_tien_goc: tongGoc,
      tien_giam: tienGiam,
      tong_thanh_toan: tongThanhToan,
      phuong_thuc: phuongThuc,
      trang_thai: initialStatus,
      ngay_xac_nhan: (initialStatus === 'Đã xác nhận' || initialStatus === 'Đang phục vụ') ? now : null,
      ngay_thanh_toan: null,
      ngay_tao: now,
      ngay_cap_nhat: now
    };
    store.HOA_DON.push(newHoaDon);

    const actorId = ctx.authenticated && ctx.account
      ? Number(ctx.account.id)
      : (khachHang.tai_khoan_id ? Number(khachHang.tai_khoan_id) : null);

    appendLichSuHoaDon({
      hoa_don_id: newHdId,
      nguoi_thuc_hien_id: actorId,
      trang_thai_cu: null,
      trang_thai_moi: initialStatus,
      thoi_gian: now
    });

    if (initialStatus === 'Đã xác nhận' || initialStatus === 'Đang phục vụ') {
      syncTableStatusFromInvoices(table.id, initialStatus, now);
    }

    saveDB();
    return { ok: true, hoaDon: newHoaDon, khachHang: khachHang, ban: table };
  }

  function lookupBooking(code, phone) {
    const normalizedCode = String(code || '').toUpperCase().replace(/[\s-]/g, '');
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedCode || !normalizedPhone) return null;
    return getDB().HOA_DON.find(row =>
      (String(row.ma_dat_ban || "").replace(/-/g, '') === normalizedCode || row.ma_cu === normalizedCode) &&
      normalizePhone(row.sdt_lien_he) === normalizedPhone) || null;
  }

  function verifyInvoiceGuestOwnership(hoaDonId, verifyPhone, verifyCode) {
    const store = getDB();
    const hd = (store.HOA_DON || []).find(function (h) { return Number(h.id) === Number(hoaDonId); });
    if (!hd) return { ok: false, error: 'Không tìm thấy đơn đặt bàn.' };
    const ctx = getSessionContext();
    if (ctx.authenticated && (ctx.roleGroup === 'ADMIN' || ctx.roleGroup === 'STAFF')) {
      return { ok: true, hoaDon: hd };
    }
    const kh = (store.KHACH_HANG || []).find(function (k) { return Number(k.id) === Number(hd.khach_hang_id); });
    if (ctx.authenticated && ctx.roleGroup === 'CUSTOMER' && ctx.khachHang && Number(ctx.khachHang.id) === Number(hd.khach_hang_id)) {
      return { ok: true, hoaDon: hd, khachHang: kh };
    }
    const normInput = normalizePhone(verifyPhone);
    const normOwner = normalizePhone(hd.sdt_lien_he);
    if (!normInput) {
      return { ok: false, error: 'Vui lòng nhập SĐT đặt bàn để xác nhận bạn là khách của bàn này.' };
    }
    if (!normOwner || normInput !== normOwner || lookupBooking(verifyCode, verifyPhone)?.id !== hd.id) {
      return { ok: false, error: 'Mã phiếu hoặc số điện thoại chưa khớp với đơn đặt bàn.' };
    }
    return { ok: true, hoaDon: hd, khachHang: kh };
  }

  function requestStaffSupportForInvoice(hoaDonId, verifyPhone, verifyCode) {
    const auth = verifyInvoiceGuestOwnership(hoaDonId, verifyPhone, verifyCode);
    if (!auth.ok) return auth;
    const hd = auth.hoaDon;
    if (hd.trang_thai === 'Đã thanh toán' || hd.trang_thai === 'Đã hủy') {
      return { ok: false, error: 'Đơn đặt bàn đã kết thúc.' };
    }
    const tag = '[Khách gọi phục vụ tại bàn]';
    hd.ghi_chu = hd.ghi_chu ? (hd.ghi_chu.includes(tag) ? hd.ghi_chu : `${hd.ghi_chu} · ${tag}`) : tag;
    hd.ngay_cap_nhat = formatDatetime(new Date());
    saveDB();
    return { ok: true, hoaDon: hd };
  }

  function addDishForTableGuest(hoaDonId, monAnId, qty, verifyPhone, verifyCode) {
    const auth = verifyInvoiceGuestOwnership(hoaDonId, verifyPhone, verifyCode);
    if (!auth.ok) return auth;
    const hd = auth.hoaDon;
    if (hd.trang_thai !== 'Đã xác nhận' && hd.trang_thai !== 'Đang phục vụ') {
      return { ok: false, error: 'Chỉ hỗ trợ gọi thêm món cho bàn đã xác nhận hoặc đang phục vụ.' };
    }
    const count = Number(qty);
    if (!Number.isInteger(count) || count < 1) {
      return { ok: false, error: 'Số lượng món phải là số nguyên từ 1 trở lên.' };
    }
    return updateOrderItem(hoaDonId, monAnId, count);
  }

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

  function checkedWrite(operation) {
    return function (...args) {
      try { return operation(...args); }
      catch (error) {
        if (error instanceof StorageFailure) return { ok: false, error: error.message };
        throw error;
      }
    };
  }

  function authWrite(operation) {
    return async (...args) => {
      try { return await withWriteLock(() => operation(...args)); }
      catch (error) { return { ok: false, error: error instanceof StorageFailure ? error.message : "Không thể hoàn tất xác thực. Kiểm tra quyền lưu trữ và mở trang qua localhost hoặc HTTPS." }; }
    };
  }

  // All interactive writes share one origin lock, including async credential changes.
  function withWriteLock(operation) {
    const locks = global.navigator?.locks;
    if (!locks) return operation();
    return locks.request(STORAGE_KEY, async () => {
      writerActive = true;
      try {
        if (localStorage.getItem(STORAGE_KEY) !== loadedSnapshot) db = null;
        return await operation();
      } finally { writerActive = false; }
    });
  }

  function persistLoadedSnapshot() {
    const expected = db;
    if (!global.navigator?.locks || writerActive) return saveDB();
    withWriteLock(() => { if (db === expected) saveDB(); }).catch(() => {});
  }

  // Initialize immediately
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
