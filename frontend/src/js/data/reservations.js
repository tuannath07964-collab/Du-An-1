window.AnyenReservations = function ({
    getDB, saveDB, getNextId, getSessionContext,
    getBookableTables, pickAvailableTable, findTableConflict, DINING_MINUTES,
    availableVouchers, calculateVoucherDiscount, VOUCHERS, PAYMENT_METHODS,
    createBookingCode, appendLichSuHoaDon, syncTableStatusFromInvoices, updateOrderItem
  }) {
  const { formatDate, formatDatetime, normalizeTime, isValidDateStr, isValidTimeStr, timeToMinutes, normalizePhone, isValidPhone } = window.AnyenFormatters;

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
        const arrival = isValidTimeStr(clash.gio_den) ? ` lúc ${clash.gio_den}` : '';
        return {
          ok: false,
          error: `Bàn ${table.so_ban} đã có đơn #${clash.id} ngày ${clash.ngay_dat}${arrival} (mỗi lượt dùng bữa giữ bàn khoảng ${DINING_MINUTES / 60} giờ). Vui lòng chọn bàn hoặc giờ khác.`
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

  return { createReservation, lookupBooking, verifyInvoiceGuestOwnership, requestStaffSupportForInvoice, addDishForTableGuest };
};
