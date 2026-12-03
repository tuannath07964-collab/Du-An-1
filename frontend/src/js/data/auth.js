'use strict';
window.AnyenAuth = function ({ getDB, saveDB, getNextId, formatDatetime, normalizePhone, isValidEmail, isValidPhone, normalizeRoleName, SESSION_KEY, ENTITIES }) {
  const global = window;
  function getCurrentAccountId() {
    let raw;
    try { raw = localStorage.getItem(SESSION_KEY); } catch { return null; }
    return raw ? Number(raw) : null;
  }

  function getCurrentAccount() {
    const store = getDB();
    const id = getCurrentAccountId();
    if (!id) return null;
    return (store.TAI_KHOAN || []).find(function (t) {
      return Number(t.id) === id && Boolean(t.dang_hoat_dong);
    }) || null;
  }

  function getRoleForAccount(acc) {
    if (!acc) return null;
    const store = getDB();
    return (store.VAI_TRO || []).find(function (v) {
      return Number(v.id) === Number(acc.vai_tro_id);
    }) || null;
  }

  function getRoleGroup(roleName) {
    const code = normalizeRoleName(roleName);
    if (code === 'ADMIN' || code === 'QUAN_LY' || code === 'QUAN_TRI') return 'ADMIN';
    if (code === 'NHAN_VIEN' || code === 'LE_TAN' || code === 'THU_NGAN') return 'STAFF';
    if (code === 'KHACH_HANG') return 'CUSTOMER';
    return 'GUEST';
  }

  function getSessionContext() {
    const store = getDB();
    const account = getCurrentAccount();
    if (!account) {
      return {
        authenticated: false,
        account: null,
        role: null,
        roleName: '',
        roleGroup: 'GUEST',
        nhanVien: null,
        khachHang: null,
        displayName: 'Khách vãng lai'
      };
    }
    const role = getRoleForAccount(account);
    const roleName = role ? role.ten_vai_tro : 'Người dùng';
    const roleGroup = getRoleGroup(roleName);
    const nhanVien = (store.NHAN_VIEN || []).find(function (nv) {
      return Number(nv.tai_khoan_id) === Number(account.id);
    }) || null;
    const khachHang = (store.KHACH_HANG || []).find(function (kh) {
      return kh.tai_khoan_id !== null && Number(kh.tai_khoan_id) === Number(account.id);
    }) || null;

    const displayName = nhanVien
      ? nhanVien.ho_ten
      : (khachHang ? khachHang.ho_ten : account.email);

    return {
      authenticated: true,
      account: account,
      role: role,
      roleName: roleName,
      roleGroup: roleGroup,
      nhanVien: nhanVien,
      khachHang: khachHang,
      displayName: displayName
    };
  }

  async function login(email, password) {
    const store = getDB();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const pass = String(password || '');
    const found = (store.TAI_KHOAN || []).find(function (t) {
      return String(t.email || '').toLowerCase() === cleanEmail;
    });

    const saved = found?.mat_khau_ma_hoa;
    if (!found || !await global.AnyenCredentials.verify(pass, saved) || found.mat_khau_ma_hoa !== saved) {
      return { ok: false, error: 'Sai email hoặc mật khẩu.' };
    }
    if (!Boolean(found.dang_hoat_dong)) {
      return { ok: false, error: 'Tài khoản này đang bị tạm khóa.' };
    }

    const now = formatDatetime(new Date());
    if (!found.is_seed && !global.AnyenCredentials.encoded(found.mat_khau_ma_hoa)) {
      found.mat_khau_ma_hoa = await global.AnyenCredentials.hash(pass);
    }
    if (getDB() !== store || !store.TAI_KHOAN.includes(found) || !found.dang_hoat_dong) return { ok:false, error:"Tài khoản đã thay đổi, vui lòng thử lại." };
    found.lan_dang_nhap_cuoi = now;
    found.ngay_cap_nhat = now;
    saveDB();

    localStorage.setItem(SESSION_KEY, String(found.id));
    return { ok: true, context: getSessionContext() };
  }

  async function registerCustomer(input) {
    if (!input || typeof input !== "object") return {ok:false,error:"Thiếu thông tin hội viên."};
    const email = String(input.email || '').trim().toLowerCase();
    const password = String(input.mat_khau || '');
    const hoTen = String(input.ho_ten || '').trim();
    const sdt = String(input.so_dien_thoai || '').trim();

    if (!hoTen || !email || !password.trim()) {
      return { ok: false, error: 'Vui lòng nhập đầy đủ họ tên, email và mật khẩu.' };
    }
    if (hoTen.length < 2) {
      return { ok: false, error: 'Họ tên quá ngắn.' };
    }
    if (!isValidEmail(email)) {
      return { ok: false, error: 'Email không đúng định dạng.' };
    }
    if (password.trim().length < 4) {
      return { ok: false, error: 'Mật khẩu cần tối thiểu 4 ký tự.' };
    }
    if (sdt && !isValidPhone(sdt)) {
      return { ok: false, error: 'Số điện thoại không hợp lệ (ví dụ: 0901 234 567).' };
    }

    const encodedPassword = await global.AnyenCredentials.hash(password);
    const store = getDB();
    const dup = (store.TAI_KHOAN || []).some(function (t) {
      return String(t.email || '').toLowerCase() === email;
    });
    if (dup) {
      return { ok: false, error: 'Email này đã được đăng ký, vui lòng dùng email khác.' };
    }

    const customerRole = (store.VAI_TRO || []).find(function (v) {
      return getRoleGroup(v.ten_vai_tro) === 'CUSTOMER';
    });
    if (!customerRole) return { ok:false, error:'Chưa có vai trò hội viên. Vui lòng liên hệ quản trị viên.' };
    const vaiTroId = Number(customerRole.id);
    const now = formatDatetime(new Date());
    const newAccId = getNextId('TAI_KHOAN');

    store.TAI_KHOAN.push({
      id: newAccId,
      is_seed: false,
      vai_tro_id: vaiTroId,
      email: email,
      mat_khau_ma_hoa: encodedPassword,
      dang_hoat_dong: true,
      lan_dang_nhap_cuoi: now,
      ngay_tao: now,
      ngay_cap_nhat: now
    });

    const newKhId = getNextId('KHACH_HANG');
    store.KHACH_HANG.push({
      id: newKhId,
      tai_khoan_id: newAccId,
      ho_ten: hoTen,
      so_dien_thoai: normalizePhone(sdt),
      diem_tich_luy: 50, // Quà chào mừng hội viên mới
      ngay_tao: now,
      ngay_cap_nhat: now
    });

    saveDB();
    try { localStorage.setItem(SESSION_KEY, String(newAccId)); }
    catch { return { ok:true, requiresLogin:true }; }
    return { ok: true, context: getSessionContext() };
  }

  function logout() {
    try { localStorage.removeItem(SESSION_KEY); }
    catch { window.AnyenUI?.showToast("Trình duyệt chưa thể kết thúc phiên.", "error"); throw new Error("Không thể đăng xuất."); }
  }

  // =========================================================================
  // ROLE-BASED ACCESS CONTROL (11 TABLES)
  // =========================================================================
  function getAllowedEntitiesForRole(roleGroup) {
    const group = roleGroup || getSessionContext().roleGroup;
    if (group === 'ADMIN') {
      return ENTITIES.map(function (e) { return e.name; });
    }
    if (group === 'STAFF') {
      return ['HOA_DON', 'CHI_TIET_HOA_DON', 'LICH_SU_HOA_DON', 'BAN', 'KHACH_HANG', 'DANH_MUC', 'MON_AN'];
    }
    if (group === 'CUSTOMER') {
      return ['HOA_DON', 'DANH_MUC', 'MON_AN', 'KHACH_HANG'];
    }
    return [];
  }

  function canCreateInTable(tableName, roleGroup) {
    const group = roleGroup || getSessionContext().roleGroup;
    if (group === 'ADMIN') return true;
    if (group === 'STAFF') {
      return ['HOA_DON', 'CHI_TIET_HOA_DON', 'KHACH_HANG', 'BAN'].includes(tableName);
    }
    if (group === 'CUSTOMER') {
      return tableName === 'HOA_DON';
    }
    return false;
  }

  function canUpdateInTable(tableName, roleGroup) {
    const group = roleGroup || getSessionContext().roleGroup;
    if (group === 'ADMIN') return true;
    if (group === 'STAFF') {
      return ['HOA_DON', 'CHI_TIET_HOA_DON', 'BAN', 'KHACH_HANG'].includes(tableName);
    }
    return false;
  }

  function canDeleteInTable(tableName, roleGroup) {
    const group = roleGroup || getSessionContext().roleGroup;
    if (group === 'ADMIN') return true;
    if (group === 'STAFF') {
      return tableName === 'CHI_TIET_HOA_DON';
    }
    return false;
  }

  function getVisibleRowsForTable(tableName) {
    const store = getDB();
    const rows = store[tableName] || [];
    const ctx = getSessionContext();
    if (ctx.roleGroup === 'ADMIN') return rows;

    // Bảng tài khoản chứa mật khẩu: chỉ quản lý được đọc.
    if (tableName === 'TAI_KHOAN') return [];
    if (ctx.roleGroup === 'STAFF' && getAllowedEntitiesForRole('STAFF').includes(tableName)) return rows;

    const publicTables = ['DANH_MUC', 'MON_AN', 'KHU_VUC', 'BAN'];
    if (publicTables.indexOf(tableName) !== -1) return rows;

    // Khách vãng lai (chưa đăng nhập) hoặc khách hàng: chỉ thấy dữ liệu của chính mình.
    if (ctx.roleGroup !== 'CUSTOMER') return [];
    const kh = ctx.khachHang;
    if (!kh) return [];

    if (tableName === 'NHAN_VIEN' || tableName === 'VAI_TRO') return [];

    if (tableName === 'KHACH_HANG') {
      return rows.filter(function (r) { return Number(r.id) === Number(kh.id); });
    }
    if (tableName === 'HOA_DON') {
      return rows.filter(function (r) { return Number(r.khach_hang_id) === Number(kh.id); });
    }
    if (tableName === 'CHI_TIET_HOA_DON' || tableName === 'LICH_SU_HOA_DON') {
      const myInvoiceIds = (store.HOA_DON || [])
        .filter(function (h) { return Number(h.khach_hang_id) === Number(kh.id); })
        .map(function (h) { return Number(h.id); });
      return rows.filter(function (r) { return myInvoiceIds.includes(Number(r.hoa_don_id)); });
    }
    return [];
  }
  return { getCurrentAccountId, getCurrentAccount, getRoleForAccount, getRoleGroup, getSessionContext, login, registerCustomer, logout, getAllowedEntitiesForRole, canCreateInTable, canUpdateInTable, canDeleteInTable, getVisibleRowsForTable };
};
