'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const source = new vm.Script(['frontend/src/js/core/formatters.js', 'frontend/src/js/core/credentials.js', 'frontend/src/js/data/schema.js', 'frontend/src/js/data/seed.js', 'frontend/src/js/data/auth.js', 'frontend/src/js/data/vouchers.js', 'frontend/src/js/data/tables.js', 'frontend/src/js/data/reservations.js', 'frontend/src/js/data/storage.js', 'frontend/src/js/data/anyen-db.js']
  .map(file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8')).join('\n'));

function openDatabase(storage = new Map(), window = {}) {
  const browserStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(String(key), String(value)),
    removeItem: key => storage.delete(key)
  };
  source.runInNewContext( { window, TextEncoder, crypto: require('node:crypto').webcrypto, localStorage: browserStorage, sessionStorage: browserStorage });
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

test('upgrade only matching demo data and preserve later history IDs on reload', async () => {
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

test('reservations enforce the two-hour boundary and reject invalid items before writing', async () => {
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

test('receipts keep separate contacts on shared phones and survive reload', async () => {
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
  assert.ok((await api.login(account.email, account.mat_khau_ma_hoa)).ok);
  const behalf = api.createReservation({ ...common, ho_ten: 'Guest' }).hoaDon;
  assert.ok(api.getVisibleRowsForTable('HOA_DON').some(row => row.id === behalf.id));
  assert.equal(behalf.ten_lien_he, 'Guest');
});

test('member exchanges, ownership, reservations, cancellation and checkout', async () => {
  const storage = new Map();
  let api = openDatabase(storage);
  const login = async id => {
    const account = api.getDB().TAI_KHOAN.find(row => row.id === id);
    assert.ok((await api.login(account.email, account.mat_khau_ma_hoa)).ok);
  };
  const req = {ngay_dat:'2099-05-05', gio_den:'18:30', so_nguoi:2, so_dien_thoai:'0912345678', items:[{mon_an_id:1,so_luong:1}]};
  assert.equal(api.exchangeVoucher(1,'ANYEN10').ok,false);
  await login(2);
  assert.equal(api.exchangeVoucher(2,'ANYEN10').ok,false);
  assert.equal(api.exchangeVoucher(1,'ANYEN10').ok,true);
  assert.equal(api.getDB().KHACH_HANG[0].diem_tich_luy,270);
  api = openDatabase(storage);
  await login(5);
  assert.equal(api.createReservation({...req,ma_voucher:'ANYEN10'}).ok,false);
  await login(3);
  const first = api.createReservation({...req,ma_voucher:'ANYEN10'});
  assert.ok(first.ok,first.error);
  assert.equal(api.createReservation({...req,ma_voucher:'ANYEN10'}).ok,false);
  assert.ok(api.transitionInvoiceStatus(first.hoaDon.id,'Đã hủy').ok);
  const next = api.createReservation(req);
  await login(2);
  assert.ok(api.applyInvoiceVoucher(next.hoaDon.id,'ANYEN10').ok);
  assert.ok(api.applyInvoiceVoucher(next.hoaDon.id,'').ok);
  assert.equal(api.availableVouchers(1).length,1);
  assert.ok(api.applyInvoiceVoucher(next.hoaDon.id,'ANYEN10').ok);
  for (const status of ['Đã xác nhận','Đang phục vụ','Đã thanh toán']) {
    const result = api.transitionInvoiceStatus(next.hoaDon.id,status,{phuong_thuc:'Tiền mặt'});
    assert.ok(result.ok,result.error);
  }
  api = openDatabase(storage);
  assert.equal(api.availableVouchers(1).length,0);
  assert.equal(api.getDB().KHACH_HANG[0].vouchers[0].used,true);
});
test('table map and reservations share the two-hour boundary across New Year', async () => {
  const api = openDatabase();
  const request = { ngay_dat: '2098-12-31', gio_den: '23:30', so_nguoi: 2, so_dien_thoai: '0909876543' };
  const first = api.createReservation(request);
  assert.ok(first.ok, first.error);
  const next = { ...request, ngay_dat: '2099-01-01', ban_id: first.ban.id };
  for (const time of ['00:15', '01:29']) {
    assert.equal(api.tableMapState(first.ban, next.ngay_dat, time).invoice?.id, first.hoaDon.id);
    assert.equal(api.createReservation({ ...next, gio_den: time }).ok, false);
  }
  assert.equal(api.tableMapState(first.ban, next.ngay_dat, '01:30').invoice, null);
  assert.ok(api.createReservation({ ...next, gio_den: '01:30' }).ok);
});

test('table holds preserve arrival seconds and handle a malformed legacy time', () => {
  const storage = new Map();
  const api = openDatabase(storage);
  const request = { ngay_dat: '2098-12-31', gio_den: '23:30:45', so_nguoi: 2, so_dien_thoai: '0909876543' };
  const first = api.createReservation(request);
  assert.ok(first.ok, first.error);
  const next = { ...request, ban_id: first.ban.id, ngay_dat: '2099-01-01' };
  const overlap = api.createReservation({ ...next, gio_den: '01:30:44' });
  assert.equal(overlap.ok, false);
  assert.match(overlap.error, /2098-12-31 lúc 23:30:45/);
  assert.ok(api.createReservation({ ...next, gio_den: '01:30:45' }).ok);

  const saved = JSON.parse(storage.get(api.STORAGE_KEY));
  saved.HOA_DON.find(invoice => invoice.id === first.hoaDon.id).gio_den = '99:99';
  storage.set(api.STORAGE_KEY, JSON.stringify(saved));
  const reopened = openDatabase(storage);
  assert.equal(reopened.tableMapState(first.ban, request.ngay_dat, '12:00').invoice?.id, first.hoaDon.id);
  assert.equal(reopened.createReservation({ ...request, ban_id: first.ban.id, gio_den: '12:00' }).ok, false);
});

test('member login page uses SQL API and has no seeded local accounts or browser DB layer', () => {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'login.html'), 'utf8');
  const source = fs.readFileSync(path.join(root, 'frontend/src/js/pages/login/login-page.js'), 'utf8');
  const scripts = Array.from(html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/gi), match => match[1]);
  assert.ok(scripts.includes('frontend/src/js/data/api-client.js'));
  assert.ok(scripts.includes('frontend/src/js/data/member-api.js'));
  assert.equal(scripts.includes('frontend/src/js/data/anyen-db.js'), false);
  assert.doesNotMatch(html, /\b(?:localStorage|sessionStorage)\b/);
  assert.doesNotMatch(html, /demo-accounts-grid|tài khoản hội viên mẫu|khach1@gmail\.com/i);
  assert.doesNotMatch(source, /\bAnyenDB\b|demo-accounts-grid|quickLoginById/);
  assert.match(source, /memberApi\.register/);
  assert.match(source, /memberApi\.login/);
  assert.match(source, /memberApi\.refresh/);
});

test('role boundaries, verified guest additions and closed invoice immutability', async () => {
  const api = openDatabase();
  const store = api.getDB();
  assert.equal(api.getRoleGroup('Chưa phân quyền'), 'GUEST');
  const phone = '0901234567';
  const { hoaDon } = api.createReservation({ ngay_dat:'2099-09-12', gio_den:'17:30', so_nguoi:2, so_dien_thoai:phone });
  const signIn = async id => {
    const acc = store.TAI_KHOAN.find(row => row.id === id);
    assert.ok((await api.login(acc.email, acc.mat_khau_ma_hoa)).ok);
  };
  assert.equal(api.addOrUpdateOrderItem(hoaDon.id, 1, 1).ok, false);
  await signIn(3);
  assert.equal(api.addOrUpdateOrderItem(hoaDon.id, 1, 1).ok, false);
  await signIn(2);
  assert.ok(api.transitionInvoiceStatus(hoaDon.id, 'Đã xác nhận').ok);
  api.logout();
  assert.equal(api.addDishForTableGuest(hoaDon.id, 1, 1, '0909999999').ok, false);
  assert.equal(api.addDishForTableGuest(hoaDon.id, 1, 1, phone).ok, false);
  assert.ok(api.addDishForTableGuest(hoaDon.id, 1, 1, phone, hoaDon.ma_dat_ban).ok);
  await signIn(1);
  assert.ok(api.addOrUpdateOrderItem(hoaDon.id, 1, 1).ok);
  assert.ok(api.transitionInvoiceStatus(hoaDon.id, 'Đã hủy').ok);
  const detail = store.CHI_TIET_HOA_DON.find(row => row.hoa_don_id === hoaDon.id);
  const before = JSON.stringify(store);
  assert.equal(api.deleteRecord('CHI_TIET_HOA_DON', detail.id).ok, false);
  assert.ok(api.transitionInvoiceStatus(hoaDon.id, 'Đã hủy', { phuong_thuc:'Tiền mặt' }).ok);
  assert.equal(JSON.stringify(store), before);
});

test('static entry points load the correct data layer and local dependencies', async () => {
  for (const file of ['index.html', 'dat-ban.html', 'login.html', 'admin.html']) {
    const root = path.join(__dirname, '..');
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    const scripts = Array.from(html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/gi), m => m[1]);
    for (const script of scripts) assert.ok(fs.existsSync(path.join(root, script)), file + ' references ' + script);
    if (file === 'dat-ban.html') {
      assert.equal(scripts.includes('frontend/src/js/data/storage.js'), false);
      assert.equal(scripts.includes('frontend/src/js/data/anyen-db.js'), false);
      assert.equal(scripts.includes('frontend/src/js/ui/booking-receipt.js'), false);
      assert.doesNotMatch(html, /\b(?:localStorage|sessionStorage)\b/);
      const utilities = scripts.indexOf('frontend/src/js/data/booking-utils.js');
      const api = scripts.indexOf('frontend/src/js/data/booking-api.js');
      const tables = scripts.indexOf('frontend/src/js/pages/booking/tables.js');
      assert.ok(utilities >= 0 && utilities < api && api < tables);
      const apiClient = fs.readFileSync(path.join(root, 'frontend/src/js/data/booking-api.js'), 'utf8');
      assert.doesNotMatch(apiClient, /\b(?:localStorage|sessionStorage)\b/);
    } else if (file === 'login.html') {
      assert.equal(scripts.includes('frontend/src/js/data/anyen-db.js'), false);
      assert.doesNotMatch(html, /\b(?:localStorage|sessionStorage)\b/);
      const client = scripts.indexOf('frontend/src/js/data/api-client.js');
      const memberApi = scripts.indexOf('frontend/src/js/data/member-api.js');
      const memberPage = scripts.indexOf('frontend/src/js/pages/login/login-page.js');
      assert.ok(client >= 0 && client < memberApi && memberApi < memberPage);
    } else if (file === 'index.html') {
      assert.equal(scripts.includes('frontend/src/js/data/anyen-db.js'), false);
      assert.doesNotMatch(html, /\b(?:localStorage|sessionStorage)\b/);
      const bookingUtils = scripts.indexOf('frontend/src/js/data/booking-utils.js');
      const bookingApi = scripts.indexOf('frontend/src/js/data/booking-api.js');
      const quickBooking = scripts.indexOf('frontend/src/js/pages/home/quick-booking.js');
      assert.ok(bookingUtils >= 0 && bookingUtils < bookingApi && bookingApi < quickBooking);
      const quickBookingSource = fs.readFileSync(path.join(root, 'frontend/src/js/pages/home/quick-booking.js'), 'utf8');
      assert.match(quickBookingSource, /BookingApi\.todayBoard\(\)/);
      assert.match(quickBookingSource, /BookingApi\.create\(/);
      assert.doesNotMatch(quickBookingSource, /AnyenDB|localStorage|sessionStorage/);
    } else if (file === 'admin.html') {
      assert.equal(scripts.includes('frontend/src/js/data/anyen-db.js'), false);
      assert.equal(scripts.includes('frontend/src/js/data/seed.js'), false);
      const client = scripts.indexOf('frontend/src/js/data/api-client.js');
      const staffApi = scripts.indexOf('frontend/src/js/data/staff-api.js');
      const admin = scripts.indexOf('frontend/src/js/pages/admin.js');
      assert.ok(client >= 0 && client < staffApi && staffApi < admin);
      assert.doesNotMatch(html, /\b(?:localStorage|AnyenDB)\b/);
    }
  }
});

test('booking API rechecks SQL readiness instead of reusing a stale mode', async () => {
  let database = 'sqlserver';
  const requested = [];
  const fetch = async url => {
    requested.push(url);
    const payload = url.endsWith('/ready') ? { database } : [];
    return { ok: true, json: async () => payload };
  };
  const window = {
    ANYEN_API_BASE: 'http://api.test/api',
    location: { href: 'http://localhost:8080/' }
  };
  const apiSources = ['frontend/src/js/data/api-client.js', 'frontend/src/js/data/booking-api.js']
    .map(file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8')).join('\n');
  vm.runInNewContext(apiSources, { window, fetch, URL, URLSearchParams });
  await window.BookingApi.tables({ date: '2099-01-01', time: '18:30', guests: 2 });
  database = 'memory-fallback';
  await assert.rejects(
    window.BookingApi.tables({ date: '2099-01-01', time: '18:30', guests: 2 }),
    /chế độ bộ nhớ/
  );
  assert.equal(requested.filter(url => url.endsWith('/ready')).length, 2);
  assert.equal(requested.filter(url => url.includes('/tables?')).length, 1);
});

test('member API keeps a tab-scoped Bearer session and refreshes the SQL profile', async () => {
  const values = new Map();
  const requests = [];
  const profile = { id: 8, name: 'Hội viên SQL', email: 'member@example.test', points: 50, vouchers: [] };
  const fetch = async (url, options = {}) => {
    requests.push({url, options});
    const path = new URL(url).pathname;
    const payload = path.endsWith('/ready') ? {database:'sqlserver'}
      : path.endsWith('/members/register') || path.endsWith('/members/login')
        ? {token:'test-bearer-token-012345678901234567890123456789012345',member:profile}
        : path.endsWith('/members/logout') ? {ok:true} : profile;
    return {ok:true,status:200,json:async()=>payload};
  };
  const sessionStorage = {
    getItem:key=>values.get(key) ?? null,
    setItem:(key,value)=>values.set(key,String(value)),
    removeItem:key=>values.delete(key)
  };
  const window = {
    ANYEN_API_BASE:'http://api.test/api',
    location:{href:'http://localhost:8080/'}
  };
  const context = {window,fetch,URL,URLSearchParams,sessionStorage};
  vm.runInNewContext([
    'frontend/src/js/data/api-client.js',
    'frontend/src/js/data/member-api.js'
  ].map(file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8')).join('\n'),context);

  const signedIn = await window.AnYenMemberApi.register({
    name:'Hội viên SQL',phone:'0901234567',email:profile.email,password:'member-pass-123'
  });
  assert.equal(signedIn.member.points,50);
  assert.equal(values.get('anyen.member.session.v1'),'test-bearer-token-012345678901234567890123456789012345');
  assert.equal(window.AnYenMemberApi.getSessionContext().authenticated,true);
  assert.ok(requests.some(request=>request.url.endsWith('/members/register')));
  const refreshed = await window.AnYenMemberApi.refresh();
  assert.equal(refreshed.member.email,profile.email);
  assert.ok(requests.some(request=>request.url.endsWith('/members/me') &&
    request.options.headers.Authorization.startsWith('Bearer ')));
  await window.AnYenMemberApi.logout();
  assert.equal(values.has('anyen.member.session.v1'),false);
  assert.equal(window.AnYenMemberApi.getSessionContext().authenticated,false);
  assert.ok(requests.some(request=>request.url.endsWith('/members/logout')));
});

test('quota failure and stale tabs preserve the last durable reservation', () => {
  const storage = new Map();
  const first = openDatabase(storage);
  const stale = openDatabase(storage);
  const req = {ngay_dat:'2099-05-01', gio_den:'9:30', so_nguoi:2, so_dien_thoai:'0901111222'};
  assert.ok(first.createReservation(req).ok);
  const saved = storage.get(first.STORAGE_KEY);
  assert.equal(stale.createReservation(req).ok, false);
  assert.equal(storage.get(first.STORAGE_KEY), saved);
  storage.set = () => { throw Error('QuotaExceededError'); };
  assert.equal(first.createReservation(req).ok, false);
  assert.equal(JSON.stringify(first.getDB()), saved);
});

test('malformed snapshot remains recoverable, media parsers reject truncated input', async () => {
  const storage = new Map();
  const key = openDatabase(storage).STORAGE_KEY;
  storage.set(key,'{broken');
  const api = openDatabase(storage);
  assert.equal(api.createReservation(null).ok, false);
  assert.equal(storage.get(key),'{broken');
  for (const malformed of [{}, {HOA_DON:'broken'}, {BAN:[null]}]) {
    storage.set(key,JSON.stringify(malformed));
    assert.equal(openDatabase(storage).createReservation({}).ok,false);
    assert.equal(storage.get(key),JSON.stringify(malformed));
  }
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../frontend/src/js/features/music-player/tag-reader.js'),'utf8'),{window,Blob,URL});
  for (const bytes of [[102,76,97,67,134,0,1,0],[73,68,51,4,0,0,0,0,0,9]]) {
    assert.equal(await window.AnyenReadCover(new Blob([Uint8Array.from(bytes)])), null);
  }
});

test('zero-value checkout never awards points, including a repeated payment', async () => {
  const api = openDatabase();
  const accounts = api.getDB().TAI_KHOAN;
  const member = accounts.find(row => row.id === 3);
  await api.login(member.email, member.mat_khau_ma_hoa);
  const {hoaDon} = api.createReservation({ngay_dat:'2099-05-10',gio_den:'18:30',so_nguoi:2,so_dien_thoai:'0912345678'});
  const customer = () => api.getDB().KHACH_HANG.find(row => row.id === hoaDon.khach_hang_id);
  const before = customer().diem_tich_luy;
  assert.equal(hoaDon.tong_thanh_toan, 0);
  const staff = accounts.find(row => row.id === 2);
  await api.login(staff.email, staff.mat_khau_ma_hoa);
  for (const status of ['Đã xác nhận','Đang phục vụ','Đã thanh toán','Đã thanh toán']) {
    assert.ok(api.transitionInvoiceStatus(hoaDon.id,status,{phuong_thuc:'Tiền mặt'}).ok);
    assert.equal(customer().diem_tich_luy, before);
  }
});

test('reducing a bill releases the voucher and an invalid batch writes no dishes', async () => {
  const storage = new Map();
  const api = openDatabase(storage);
  const staff = api.getDB().TAI_KHOAN.find(row => row.id === 2);
  await api.login(staff.email, staff.mat_khau_ma_hoa);
  assert.ok(api.exchangeVoucher(1,'LINHLONG50K').ok);
  const result = api.createReservation({khach_hang_id:1,ngay_dat:'2099-02-15',gio_den:'18:30',
    so_nguoi:2,items:[{mon_an_id:1,so_luong:10}],ma_voucher:'linhlong50k'});
  assert.ok(result.ok,result.error);
  const id = result.hoaDon.id;
  assert.equal(api.availableVouchers(1).length,0);
  const before = storage.get(api.STORAGE_KEY);
  assert.equal(api.addOrderItems(id,{1:1,9999999:2}).ok,false);
  assert.equal(storage.get(api.STORAGE_KEY),before);
  assert.equal(JSON.stringify(api.getDB()),before);
  assert.ok(api.addOrUpdateOrderItem(id,1,0,0).ok);
  const reloaded = openDatabase(storage);
  const invoice = reloaded.getDB().HOA_DON.find(row => row.id === id);
  assert.equal(invoice.ma_voucher,'');
  assert.equal(invoice.tien_giam,0);
  assert.equal(reloaded.availableVouchers(1).length,1);
});

test('registration distinguishes a saved member from a rejected session write', async () => {
  const storage = new Map();
  const api = openDatabase(storage);
  const input = {email:'session@example.test',mat_khau:'member-pass',ho_ten:'An Yên'};
  assert.equal((await api.registerCustomer({...input,so_dien_thoai:'0000000000'})).ok,false);
  storage.set = function(key,value) {
    if (key === api.SESSION_KEY) throw Error('storage denied');
    return Map.prototype.set.call(this,key,value);
  };
  const result = await api.registerCustomer(input);
  assert.ok(result.ok && result.requiresLogin);
  assert.equal(openDatabase(storage).getDB().TAI_KHOAN.filter(row => row.email === input.email).length,1);
});

test('shared UI handles missing dishes, image fallbacks, status badges and a burst of toasts', () => {
  const api = openDatabase();
  const children = [];
  const box = {children, get firstElementChild() {return children[0];},appendChild(el){children.push(el);}};
  const listeners = {};
  const document = {body:{},addEventListener(name,fn){listeners[name]=fn;},
    getElementById(id){return id==='ay-toast-box' ? box : null;},
    createElement(){return {classList:{remove(){}},remove(){children.splice(children.indexOf(this),1);}};}};
  const window = {AnyenDB:api};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../frontend/src/js/ui/anyen-ui.js'),'utf8'),
    {window,AnyenDB:api,document,requestAnimationFrame:fn=>fn(),setTimeout(){}});
  const ui=window.AnyenUI;
  assert.match(ui.renderDishVisual(null),/<svg/);
  const image={matches:()=>true,dataset:{dishCategory:'trà'}};
  listeners.error({target:image});
  assert.match(image.outerHTML,/<svg/);
  assert.notEqual(ui.statusClass('Đã xác nhận'),ui.statusClass('Đang phục vụ'));
  assert.doesNotThrow(()=>ui.openConfirmDialog());
  for(let i=0;i<6;i++)ui.showToast('Thông báo '+i);
  assert.equal(children.length,4);
  assert.match(children[0].innerHTML,/Thông báo 2/);
});

test('locked accounts, foreign keys, past dates and skipped invoice states are rejected', async () => {
  const api = openDatabase();
  const store = api.getDB();
  const locked = store.TAI_KHOAN.find(acc => !acc.dang_hoat_dong);
  assert.equal((await api.login(locked.email, locked.mat_khau_ma_hoa)).ok,false);
  const req = {ngay_dat:'2001-06-01',gio_den:'18:00',so_nguoi:2,so_dien_thoai:'0901111222'};
  assert.equal(api.createReservation(req).ok,false);
  const first = api.createReservation({...req,ngay_dat:'2099-06-01'});
  assert.ok(first.ok);
  const admin = store.TAI_KHOAN.find(acc => acc.id === 1);
  await api.login(admin.email,admin.mat_khau_ma_hoa);
  assert.equal(api.deleteRecord('BAN',first.ban.id).ok,false);
  assert.equal(api.transitionInvoiceStatus(first.hoaDon.id,'Đã thanh toán').ok,false);
  assert.equal(api.transitionInvoiceStatus(first.hoaDon.id,'Đã xác nhận',{phuong_thuc:'INVALID'}).ok,false);
  const area = store.KHU_VUC.find(row => row.id === first.ban.khu_vuc_id);
  area.con_phuc_vu = false;
  assert.equal(api.createReservation({...req,ngay_dat:'2099-06-02',ban_id:first.ban.id}).ok,false);
});

test('FLAC cover extraction respects picture boundaries and allowed MIME types', async () => {
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../frontend/src/js/features/music-player/tag-reader.js'),'utf8'),{window,Blob,URL});
  const image = fs.readFileSync(path.join(__dirname,'../assets/images/restaurant-cube-render.png')).subarray(0,512);
  function picture(mime, length = image.length) {
    const name = Buffer.from(mime);
    const data = Buffer.alloc(32+name.length+image.length);
    data.writeUInt32BE(name.length,4);
    name.copy(data,8);
    data.writeUInt32BE(length,28+name.length);
    image.copy(data,32+name.length);
    const header = Buffer.from([102,76,97,67,134,0,0,0]);
    header.writeUIntBE(data.length,5,3);
    return new Blob([header,data]);
  }
  const url = await window.AnyenReadCover(picture('image/png'));
  assert.ok(url?.startsWith('blob:'));
  try {
    const result = await fetch(url);
    assert.equal(result.headers.get('content-type'),'image/png');
    assert.deepEqual(Buffer.from(await result.arrayBuffer()),image);
  } finally { URL.revokeObjectURL(url); }
  assert.equal(await window.AnyenReadCover(picture('text/plain')),null);
  assert.equal(await window.AnyenReadCover(picture('image/png',image.length+1)),null);
});
