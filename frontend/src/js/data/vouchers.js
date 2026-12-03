'use strict';
window.AnyenVouchers = function ({ getDB, getSessionContext, saveDB, formatCurrency, formatDatetime, ACTIVE_INVOICE_STATUSES, VOUCHERS }) {
  function isOpenInvoice(id) {
    const invoice = getDB().HOA_DON.find(row => Number(row.id) === Number(id));
    return Boolean(invoice && ACTIVE_INVOICE_STATUSES.includes(invoice.trang_thai));
  }

  function staffSession() {
    return ['ADMIN', 'STAFF'].includes(getSessionContext().roleGroup);
  }

  function availableVouchers(customerId, invoiceId) {
    const store = getDB();
    const member = store.KHACH_HANG.find(k => k.id === Number(customerId));
    if (!member || !member.tai_khoan_id) return [];
    const held = new Set(store.HOA_DON.filter(h => h.id !== invoiceId && h.trang_thai !== 'Đã hủy').map(h => h.voucher_id));
    return (member.vouchers || []).filter(v => v.account === member.tai_khoan_id && VOUCHERS[v.code] && !v.used && !held.has(v.id));
  }

  function voucherBalances(customerId) {
    const counts = new Map();
    for (const voucher of availableVouchers(customerId)) {
      counts.set(voucher.code, (counts.get(voucher.code) || 0) + 1);
    }
    return Array.from(counts, ([code, count]) => ({offer: VOUCHERS[code], count}));
  }

  function exchangeVoucher(customerId, code) {
    const member = getDB().KHACH_HANG.find(k => k.id === Number(customerId));
    const offer = VOUCHERS[code];
    if (!staffSession() || !member?.tai_khoan_id || !offer?.points) return {ok:false,error:'Cần nhân viên, tài khoản hội viên và ưu đãi hợp lệ.'};
    if (!(Number(member.diem_tich_luy) >= offer.points)) return {ok:false,error:'Hội viên chưa đủ điểm để đổi ưu đãi.'};
    const voucher = {id:Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join(''), account:member.tai_khoan_id, code, used:false};
    (member.vouchers ||= []).push(voucher);
    member.diem_tich_luy -= offer.points;
    saveDB();
    return {ok:true};
  }

  function applyInvoiceVoucher(invoiceId, code) {
    code = String(code || '').trim().toUpperCase();
    const invoice = getDB().HOA_DON.find(h => h.id === Number(invoiceId));
    if (!staffSession() || !invoice || !ACTIVE_INVOICE_STATUSES.includes(invoice.trang_thai)) return {ok:false,error:'Chỉ nhân viên được sửa ưu đãi trên hóa đơn đang mở.'};
    if (code === invoice.ma_voucher) return {ok:true};
    const voucher = availableVouchers(invoice.khach_hang_id, invoice.id).find(v => v.code === code);
    if (code && !voucher) return {ok:false,error:'Ưu đãi không còn trong ví của hội viên.'};
    const discount = calculateVoucherDiscount(code, invoice.tong_tien_goc);
    if (code && !discount.valid) return {ok:false,error:discount.reason};
    invoice.ma_voucher = code;
    invoice.voucher_id = voucher?.id || null;
    recalculateHoaDonTotals(invoice.id);
    return {ok:true};
  }

  function calculateVoucherDiscount(code, subtotal) {
    const clean = String(code || '').trim().toUpperCase();
    const base = Math.max(0, Number(subtotal) || 0);
    if (!clean || !VOUCHERS[clean]) {
      return { valid: false, code: clean, discount: 0, voucher: null };
    }
    const v = VOUCHERS[clean];
    if (!base) return {valid:false,code:clean,discount:0,voucher:v,reason:'Đơn chưa có tiền món.'};
    if (base < v.minOrder) {
      return { valid: false, code: clean, discount: 0, voucher: v, reason: `Đơn tối thiểu ${formatCurrency(v.minOrder)}` };
    }
    const rawDiscount = v.type === 'percent' ? Math.round((base * v.value) / 100) : v.value;
    return {
      valid: true,
      code: clean,
      discount: Math.min(base, rawDiscount),
      voucher: v
    };
  }

  function recalculateHoaDonTotals(hoaDonId, timestamp, persist = true) {
    const store = getDB();
    const hdIdx = (store.HOA_DON || []).findIndex(function (h) { return Number(h.id) === Number(hoaDonId); });
    if (hdIdx === -1) return null;

    const hd = store.HOA_DON[hdIdx];
    const details = (store.CHI_TIET_HOA_DON || []).filter(function (c) {
      return Number(c.hoa_don_id) === Number(hoaDonId);
    });
    const tongTienGoc = details.reduce(function (sum, c) {
      return sum + (Number(c.thanh_tien) || 0);
    }, 0);

    let tienGiam = 0;
    const cleanCode = String(hd.ma_voucher || '').trim().toUpperCase();
    const hasVoucher = Boolean(cleanCode && VOUCHERS[cleanCode] && tongTienGoc >= VOUCHERS[cleanCode].minOrder && tongTienGoc > 0);
    if (hasVoucher) {
      const check = calculateVoucherDiscount(cleanCode, tongTienGoc);
      tienGiam = check.valid ? check.discount : 0;
    }

    store.HOA_DON[hdIdx] = Object.assign({}, hd, {
      ma_voucher: hasVoucher ? cleanCode : '',
      voucher_id: hasVoucher ? hd.voucher_id : null,
      tong_tien_goc: tongTienGoc,
      tien_giam: Math.min(tongTienGoc, Math.max(0, tienGiam)),
      tong_thanh_toan: Math.max(0, tongTienGoc - Math.min(tongTienGoc, Math.max(0, tienGiam))),
      ngay_cap_nhat: timestamp || formatDatetime(new Date())
    });
    if (persist) saveDB();
    return store.HOA_DON[hdIdx];
  }
  return { isOpenInvoice, staffSession, availableVouchers, voucherBalances, exchangeVoucher, applyInvoiceVoucher, calculateVoucherDiscount, recalculateHoaDonTotals };
};
