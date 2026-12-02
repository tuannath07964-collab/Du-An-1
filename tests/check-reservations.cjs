'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const source = fs.readFileSync(path.join(__dirname, '../frontend/src/js/data/anyen-db.js'), 'utf8');

function openDatabase(storage = new Map()) {
  const browserStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key)
  };
  const window = {};
  vm.runInNewContext(source, { window, crypto: require('node:crypto').webcrypto, localStorage: browserStorage, sessionStorage: browserStorage });
  return window.AnyenDB;
}

function legacySnapshot(api) {
  const data = api.createSeedData();
  const invoice = id => data.HOA_DON.find(row => row.id === id);
  Object.assign(invoice(3), { tong_tien_goc: 1475000, tien_giam: 221250, tong_thanh_toan: 1253750 });
  invoice(4).nhan_vien_id = null;
  Object.assign(invoice(5), { tong_tien_goc: 685000, tong_thanh_toan: 685000 });
  data.LICH_SU_HOA_DON = data.LICH_SU_HOA_DON.filter(row => row.id !== 11 && row.id !== 12);
  data.LICH_SU_HOA_DON.find(row => row.id === 13).id = 11;
  return data;
}

test('upgrade only matching demo data and preserve later history IDs on reload', () => {
  const storage = new Map();
  const api = openDatabase(storage);
  const old = legacySnapshot(api);
  old.LICH_SU_HOA_DON.push({ id: 21, hoa_don_id: 99, ghi_chu: 'user row' });
  storage.set(api.STORAGE_KEY, JSON.stringify(old));
  const updated = openDatabase(storage).getDB();
  assert.equal(updated.HOA_DON.find(h => h.id === 3).tong_thanh_toan, 1211250);
  assert.equal(updated.HOA_DON.find(h => h.id === 4).nhan_vien_id, 3);
  assert.equal(updated.HOA_DON.find(h => h.id === 5).tong_thanh_toan, 635000);
  const history = updated.LICH_SU_HOA_DON.filter(log => log.hoa_don_id === 5);
  assert.equal(history.length, 4);
  for (let i = 1; i < history.length; i++) assert.equal(history[i].trang_thai_cu, history[i - 1].trang_thai_moi);
  assert.equal(new Set(updated.LICH_SU_HOA_DON.map(log => log.id)).size, updated.LICH_SU_HOA_DON.length);
  const persisted = storage.get(api.STORAGE_KEY);
  openDatabase(storage);
  assert.equal(storage.get(api.STORAGE_KEY), persisted);
  old.HOA_DON.find(h => h.id === 4).nhan_vien_id = 1;
  old.HOA_DON.find(h => h.id === 5).ghi_chu = 'edited';
  storage.set(api.STORAGE_KEY, JSON.stringify(old));
  const custom = openDatabase(storage).getDB();
  assert.equal(custom.HOA_DON.find(h => h.id === 4).nhan_vien_id, 1);
  assert.equal(custom.LICH_SU_HOA_DON.filter(log => log.hoa_don_id === 5).length, 2);
});

test('reservations enforce the two-hour boundary and reject invalid items before writing', () => {
  const api = openDatabase();
  const data = api.getDB();
  const future = new Date();
  future.setDate(future.getDate() + 3);
  const request = { ngay_dat: api.formatDate(future), gio_den: '18:30', so_nguoi: 2, so_dien_thoai: '0909876543' };
  const before = JSON.stringify(data);
  assert.equal(api.createReservation({ ...request, ma_voucher: 'INVALID' }).ok, false);
  assert.equal(api.createReservation({ ...request, items: [{ mon_an_id: 1, so_luong: 1.5 }] }).ok, false);
  assert.equal(JSON.stringify(data), before);
  const first = api.createReservation(request);
  assert.ok(first.ok);
  assert.equal(api.createReservation({ ...request, ban_id: first.ban.id, gio_den: '20:29' }).ok, false);
  assert.ok(api.createReservation({ ...request, ban_id: first.ban.id, gio_den: '20:30' }).ok);
});

test('receipts keep separate contacts on shared phones and survive reload', () => {
  const storage = new Map();
  const api = openDatabase(storage);
  const future = new Date();
  future.setDate(future.getDate() + 3);
  const common = { ngay_dat: api.formatDate(future), gio_den: '18:30', so_nguoi: 2, so_dien_thoai: '0918888877' };
  const first = api.createReservation({ ...common, ho_ten: 'An' }).hoaDon;
  const second = api.createReservation({ ...common, ho_ten: 'Bình' }).hoaDon;
  assert.equal(first.khach_hang_id, second.khach_hang_id);
  assert.notEqual(first.ma_dat_ban, second.ma_dat_ban);
  const reloaded = openDatabase(storage);
  assert.equal(reloaded.lookupBooking(first.ma_dat_ban, '+84918888877').ten_lien_he, 'An');
  assert.equal(reloaded.lookupBooking(second.ma_dat_ban, common.so_dien_thoai).ten_lien_he, 'Bình');
  assert.equal(reloaded.lookupBooking('', common.so_dien_thoai), null);
  assert.equal(reloaded.lookupBooking(first.ma_dat_ban, '0900000000'), null);
  const account = api.getDB().TAI_KHOAN.find(row => row.id === 3);
  assert.ok(api.login(account.email, account.mat_khau_ma_hoa).ok);
  const behalf = api.createReservation({ ...common, ho_ten: 'Guest' }).hoaDon;
  assert.ok(api.getVisibleRowsForTable('HOA_DON').some(row => row.id === behalf.id));
  assert.equal(behalf.ten_lien_he, 'Guest');
});

test('member exchanges, ownership, reservations, cancellation and checkout', () => {
  const storage = new Map();
  let api = openDatabase(storage);
  const login = id => storage.set(api.SESSION_KEY, String(id));
  const req = {ngay_dat:'2099-05-05', gio_den:'18:30', so_nguoi:2, so_dien_thoai:'0912345678', items:[{mon_an_id:1,so_luong:1}]};
  assert.equal(api.exchangeVoucher(1,'ANYEN10').ok,false);
  login(2);
  assert.equal(api.exchangeVoucher(2,'ANYEN10').ok,false);
  assert.equal(api.exchangeVoucher(1,'ANYEN10').ok,true);
  assert.equal(api.getDB().KHACH_HANG[0].diem_tich_luy,270);
  api = openDatabase(storage);
  login(5);
  assert.equal(api.createReservation({...req,ma_voucher:'ANYEN10'}).ok,false);
  login(3);
  const first = api.createReservation({...req,ma_voucher:'ANYEN10'});
  assert.ok(first.ok,first.error);
  assert.equal(api.createReservation({...req,ma_voucher:'ANYEN10'}).ok,false);
  assert.ok(api.transitionInvoiceStatus(first.hoaDon.id,'Đã hủy').ok);
  const next = api.createReservation(req);
  login(2);
  assert.ok(api.applyInvoiceVoucher(next.hoaDon.id,'ANYEN10').ok);
  assert.ok(api.applyInvoiceVoucher(next.hoaDon.id,'').ok);
  assert.equal(api.availableVouchers(1).length,1);
  assert.ok(api.applyInvoiceVoucher(next.hoaDon.id,'ANYEN10').ok);
  for (const status of ['Đã xác nhận','Đang phục vụ','Đã thanh toán']) {
    const result = api.transitionInvoiceStatus(next.hoaDon.id,status,{phuong_thuc:'Tiền mặt'});
    assert.ok(result.ok,result.error);
  }
  assert.equal(openDatabase(storage).availableVouchers(1).length,0);
  assert.equal(api.getDB().KHACH_HANG[0].vouchers[0].used,true);
});
