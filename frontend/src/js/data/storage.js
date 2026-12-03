window.AnyenStorage = function ({ STORAGE_KEY, ENTITIES, createSeedData, syncTableStatusFromInvoices, getNextId }) {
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
      if (loadedSnapshot !== null) {
        const known = ENTITIES.filter(entity => Object.hasOwn(stored || {}, entity.name));
        if (!known.length || known.some(({name}) => !Array.isArray(stored[name]) ||
            stored[name].some(row => !row || typeof row !== 'object' || Array.isArray(row)))) {
          throw new Error('Invalid snapshot');
        }
      }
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
    const locks = window.navigator?.locks;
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
    if (!window.navigator?.locks || writerActive) return saveDB();
    withWriteLock(() => { if (db === expected) saveDB(); }).catch(() => {});
  }

  return { getDB, saveDB, resetDB, loadDB, createBookingCode, checkedWrite, authWrite, withWriteLock };
};
