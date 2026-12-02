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

  const ENTITIES = [
    {
      name: 'VAI_TRO',
      domain: 'auth',
      group: 'Phân quyền',
      label: 'Vai trò',
      desc: 'Định nghĩa các nhóm quyền trong hệ thống (Quản lý, Nhân viên, Khách hàng).',
      fields: [
        { col: 'id', type: 'int', key: 'PK', auto: true },
        { col: 'ten_vai_tro', type: 'string', key: 'UK', required: true },
        { col: 'mo_ta', type: 'string' },
        { col: 'ngay_tao', type: 'datetime', autoTimestamp: 'create' },
        { col: 'ngay_cap_nhat', type: 'datetime', autoTimestamp: 'update' }
      ]
    },
    {
      name: 'TAI_KHOAN',
      domain: 'auth',
      group: 'Phân quyền',
      label: 'Tài khoản',
      desc: 'Thông tin đăng nhập, trạng thái hoạt động và liên kết vai trò.',
      fields: [
        { col: 'id', type: 'int', key: 'PK', auto: true },
        { col: 'vai_tro_id', type: 'int', key: 'FK', refTable: 'VAI_TRO', refLabel: 'ten_vai_tro', required: true },
        { col: 'email', type: 'string', key: 'UK', required: true },
        { col: 'mat_khau_ma_hoa', type: 'string', required: true },
        { col: 'dang_hoat_dong', type: 'boolean', required: true },
        { col: 'lan_dang_nhap_cuoi', type: 'datetime' },
        { col: 'ngay_tao', type: 'datetime', autoTimestamp: 'create' },
        { col: 'ngay_cap_nhat', type: 'datetime', autoTimestamp: 'update' }
      ]
    },
    {
      name: 'NHAN_VIEN',
      domain: 'auth',
      group: 'Nhân sự',
      label: 'Nhân viên',
      desc: 'Hồ sơ nhân sự phục vụ, lễ tân, thu ngân và quản lý nhà hàng.',
      fields: [
        { col: 'id', type: 'int', key: 'PK', auto: true },
        { col: 'tai_khoan_id', type: 'int', key: 'FK', refTable: 'TAI_KHOAN', refLabel: 'email', required: true },
        { col: 'ho_ten', type: 'string', required: true },
        { col: 'so_dien_thoai', type: 'string' },
        { col: 'chuc_vu', type: 'string' },
        { col: 'ngay_vao_lam', type: 'date' },
        { col: 'ngay_tao', type: 'datetime', autoTimestamp: 'create' },
        { col: 'ngay_cap_nhat', type: 'datetime', autoTimestamp: 'update' }
      ]
    },
    {
      name: 'KHACH_HANG',
      domain: 'auth',
      group: 'Khách hàng',
      label: 'Khách hàng',
      desc: 'Hồ sơ thực khách, liên kết tài khoản hội viên và điểm tích lũy.',
      fields: [
        { col: 'id', type: 'int', key: 'PK', auto: true },
        { col: 'tai_khoan_id', type: 'int', key: 'FK', refTable: 'TAI_KHOAN', refLabel: 'email', nullable: true },
        { col: 'ho_ten', type: 'string', required: true },
        { col: 'so_dien_thoai', type: 'string' },
        { col: 'diem_tich_luy', type: 'int' },
        { col: 'ngay_tao', type: 'datetime', autoTimestamp: 'create' },
        { col: 'ngay_cap_nhat', type: 'datetime', autoTimestamp: 'update' }
      ]
    },
    {
      name: 'KHU_VUC',
      domain: 'space',
      group: 'Không gian',
      label: 'Khu vực',
      desc: 'Các sảnh và không gian phục vụ trong kiến trúc An Yên.',
      fields: [
        { col: 'id', type: 'int', key: 'PK', auto: true },
        { col: 'ten_khu_vuc', type: 'string', required: true },
        { col: 'mo_ta', type: 'string' },
        { col: 'con_phuc_vu', type: 'boolean', required: true },
        { col: 'ngay_tao', type: 'datetime', autoTimestamp: 'create' },
        { col: 'ngay_cap_nhat', type: 'datetime', autoTimestamp: 'update' }
      ]
    },
    {
      name: 'BAN',
      domain: 'space',
      group: 'Không gian',
      label: 'Bàn ăn',
      desc: 'Danh sách bàn ăn theo khu vực, sức chứa và trạng thái hiện tại.',
      fields: [
        { col: 'id', type: 'int', key: 'PK', auto: true },
        { col: 'khu_vuc_id', type: 'int', key: 'FK', refTable: 'KHU_VUC', refLabel: 'ten_khu_vuc', required: true },
        { col: 'so_ban', type: 'string', key: 'UK', required: true },
        { col: 'suc_chua', type: 'int', required: true },
        { col: 'trang_thai', type: 'string', options: TABLE_STATUSES, required: true },
        { col: 'ngay_tao', type: 'datetime', autoTimestamp: 'create' },
        { col: 'ngay_cap_nhat', type: 'datetime', autoTimestamp: 'update' }
      ]
    },
    {
      name: 'DANH_MUC',
      domain: 'menu',
      group: 'Ẩm thực',
      label: 'Danh mục món',
      desc: 'Phân nhóm thực đơn (Khai vị, Món chính, Trà đạo, Tráng miệng).',
      fields: [
        { col: 'id', type: 'int', key: 'PK', auto: true },
        { col: 'ten_danh_muc', type: 'string', required: true },
        { col: 'ngay_tao', type: 'datetime', autoTimestamp: 'create' },
        { col: 'ngay_cap_nhat', type: 'datetime', autoTimestamp: 'update' }
      ]
    },
    {
      name: 'MON_AN',
      domain: 'menu',
      group: 'Ẩm thực',
      label: 'Món ăn',
      desc: 'Chi tiết món ăn, đơn giá, mô tả và tình trạng phục vụ.',
      fields: [
        { col: 'id', type: 'int', key: 'PK', auto: true },
        { col: 'danh_muc_id', type: 'int', key: 'FK', refTable: 'DANH_MUC', refLabel: 'ten_danh_muc', required: true },
        { col: 'ten_mon', type: 'string', required: true },
        { col: 'gia', type: 'decimal', required: true },
        { col: 'hinh_anh', type: 'string' },
        { col: 'mo_ta', type: 'string' },
        { col: 'con_phuc_vu', type: 'boolean', required: true },
        { col: 'ngay_tao', type: 'datetime', autoTimestamp: 'create' },
        { col: 'ngay_cap_nhat', type: 'datetime', autoTimestamp: 'update' }
      ]
    },
    {
      name: 'HOA_DON',
      domain: 'order',
      group: 'Giao dịch',
      label: 'Hóa đơn / Đặt bàn',
      desc: 'Đơn đặt bàn gắn khách hàng, bàn ăn, nhân viên xử lý và thanh toán.',
      fields: [
        { col: 'id', type: 'int', key: 'PK', auto: true },
        { col: 'khach_hang_id', type: 'int', key: 'FK', refTable: 'KHACH_HANG', refLabel: 'ho_ten', required: true },
        { col: 'nhan_vien_id', type: 'int', key: 'FK', refTable: 'NHAN_VIEN', refLabel: 'ho_ten', nullable: true },
        { col: 'ban_id', type: 'int', key: 'FK', refTable: 'BAN', refLabel: 'so_ban', required: true },
        { col: 'ngay_dat', type: 'date', required: true },
        { col: 'gio_den', type: 'time', required: true },
        { col: 'so_nguoi', type: 'int', required: true },
        { col: 'ghi_chu', type: 'string' },
        { col: 'ma_voucher', type: 'string' },
        { col: 'tong_tien_goc', type: 'decimal' },
        { col: 'tien_giam', type: 'decimal' },
        { col: 'tong_thanh_toan', type: 'decimal' },
        { col: 'phuong_thuc', type: 'string', options: PAYMENT_METHODS },
        { col: 'trang_thai', type: 'string', options: INVOICE_STATUSES, required: true },
        { col: 'ngay_xac_nhan', type: 'datetime' },
        { col: 'ngay_thanh_toan', type: 'datetime' },
        { col: 'ngay_tao', type: 'datetime', autoTimestamp: 'create' },
        { col: 'ngay_cap_nhat', type: 'datetime', autoTimestamp: 'update' }
      ]
    },
    {
      name: 'CHI_TIET_HOA_DON',
      domain: 'order',
      group: 'Giao dịch',
      label: 'Chi tiết hóa đơn',
      desc: 'Các món đã gọi hoặc đặt trước gắn với từng hóa đơn.',
      fields: [
        { col: 'id', type: 'int', key: 'PK', auto: true },
        { col: 'hoa_don_id', type: 'int', key: 'FK', refTable: 'HOA_DON', refLabel: 'id', required: true },
        { col: 'mon_an_id', type: 'int', key: 'FK', refTable: 'MON_AN', refLabel: 'ten_mon', required: true },
        { col: 'so_luong', type: 'int', required: true },
        { col: 'don_gia', type: 'decimal', autoCalc: true },
        { col: 'thanh_tien', type: 'decimal', autoCalc: true },
        { col: 'ngay_tao', type: 'datetime', autoTimestamp: 'create' }
      ]
    },
    {
      name: 'LICH_SU_HOA_DON',
      domain: 'order',
      group: 'Giao dịch',
      label: 'Lịch sử hóa đơn',
      desc: 'Nhật ký thay đổi trạng thái hóa đơn do tài khoản thực hiện.',
      fields: [
        { col: 'id', type: 'int', key: 'PK', auto: true },
        { col: 'hoa_don_id', type: 'int', key: 'FK', refTable: 'HOA_DON', refLabel: 'id', required: true },
        { col: 'nguoi_thuc_hien_id', type: 'int', key: 'FK', refTable: 'TAI_KHOAN', refLabel: 'email', nullable: true },
        { col: 'trang_thai_cu', type: 'string' },
        { col: 'trang_thai_moi', type: 'string', required: true },
        { col: 'thoi_gian', type: 'datetime', autoTimestamp: 'create' }
      ]
    }
  ];

  // =========================================================================
  // FORMATTERS & UTILITIES
  // =========================================================================
  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function formatDate(d) {
    const dt = d instanceof Date ? d : new Date(d);
    if (isNaN(dt.getTime())) return '';
    return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
  }

  function formatDatetime(d) {
    const dt = d instanceof Date ? d : new Date(d);
    if (isNaN(dt.getTime())) return '';
    return `${formatDate(dt)} ${pad2(dt.getHours())}:${pad2(dt.getMinutes())}:${pad2(dt.getSeconds())}`;
  }

  function normalizeTime(val) {
    if (!val) return '';
    const str = String(val).trim();
    return str.length === 5 ? `${str}:00` : str;
  }

  // ---- Kiểm tra dữ liệu đầu vào ----
  function isValidDateStr(str) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || ''));
    if (!m) return false;
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    const dt = new Date(Date.UTC(y, mo - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
  }

  function isValidTimeStr(str) {
    return /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(String(str || ''));
  }

  function timeToMinutes(str) {
    const m = /^(\d{2}):(\d{2})/.exec(String(str || ''));
    return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
  }

  // Số điện thoại VN: 0xxxxxxxxx (10 số) hoặc +84/84xxxxxxxxx; cho phép khoảng trắng, dấu chấm, gạch ngang.
  function normalizePhone(str) {
    let clean = String(str || '').replace(/[\s.\-()]/g, '');
    if (clean.startsWith('+84')) clean = '0' + clean.slice(3);
    else if (clean.startsWith('84') && clean.length === 11) clean = '0' + clean.slice(2);
    return clean;
  }

  function isValidPhone(str) {
    const clean = String(str || '').replace(/[\s.\-()]/g, '');
    return /^(\+?84|0)\d{9}$/.test(clean);
  }

  function isValidEmail(str) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(str || ''));
  }

  function formatCurrency(val) {
    if (val === null || val === undefined || val === '') return '0 đ';
    const num = Number(val) || 0;
    return num.toLocaleString('vi-VN') + ' đ';
  }

  function normalizeRoleName(tenVaiTro) {
    return String(tenVaiTro || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]+/g, '_')
      .toUpperCase()
      .replace(/^_|_$/g, '');
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // =========================================================================
  // RICH SEED DATA (11 TABLES)
  // =========================================================================
  function createSeedData() {
    const today = formatDate(new Date());
    const now = formatDatetime(new Date());
    const earlierToday = formatDatetime(new Date(Date.now() - 2 * 3600 * 1000));
    const yesterday = formatDatetime(new Date(Date.now() - 86400000));
    const yesterdayDate = formatDate(new Date(Date.now() - 86400000));

    return {
      VAI_TRO: [
        { id: 1, ten_vai_tro: 'Quản lý', mo_ta: 'Toàn quyền điều hành hệ thống, nhân sự, phân quyền và báo cáo', ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 2, ten_vai_tro: 'Nhân viên', mo_ta: 'Tiếp nhận đặt bàn, điều phối sảnh, gọi món và thu ngân', ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 3, ten_vai_tro: 'Khách hàng', mo_ta: 'Đặt bàn trực tuyến, đặt món trước và tích điểm thành viên', ngay_tao: yesterday, ngay_cap_nhat: now }
      ],
      TAI_KHOAN: [
        { id: 1, vai_tro_id: 1, email: 'quanly@nhahang.vn', mat_khau_ma_hoa: '$2a$10$hash_admin_01', dang_hoat_dong: true, lan_dang_nhap_cuoi: now, ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 2, vai_tro_id: 2, email: 'nhanvien1@nhahang.vn', mat_khau_ma_hoa: '$2a$10$hash_staff_02', dang_hoat_dong: true, lan_dang_nhap_cuoi: now, ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 3, vai_tro_id: 3, email: 'khach1@gmail.com', mat_khau_ma_hoa: '$2a$10$hash_cust_03', dang_hoat_dong: true, lan_dang_nhap_cuoi: now, ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 4, vai_tro_id: 2, email: 'letan@nhahang.vn', mat_khau_ma_hoa: '$2a$10$hash_staff_04', dang_hoat_dong: true, lan_dang_nhap_cuoi: earlierToday, ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 5, vai_tro_id: 3, email: 'giahan.vip@gmail.com', mat_khau_ma_hoa: '$2a$10$hash_cust_05', dang_hoat_dong: true, lan_dang_nhap_cuoi: yesterday, ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 6, vai_tro_id: 2, email: 'khoa.thucap@nhahang.vn', mat_khau_ma_hoa: '$2a$10$hash_locked_06', dang_hoat_dong: false, lan_dang_nhap_cuoi: yesterday, ngay_tao: yesterday, ngay_cap_nhat: now }
      ],
      NHAN_VIEN: [
        { id: 1, tai_khoan_id: 1, ho_ten: 'Nguyễn Minh Quân', so_dien_thoai: '0901111222', chuc_vu: 'Quản lý sảnh An Yên', ngay_vao_lam: '2025-01-10', ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 2, tai_khoan_id: 2, ho_ten: 'Trần Thu Hà', so_dien_thoai: '0903333444', chuc_vu: 'Thu ngân & Điều phối', ngay_vao_lam: '2025-05-01', ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 3, tai_khoan_id: 4, ho_ten: 'Hoàng Quốc Bảo', so_dien_thoai: '0905555666', chuc_vu: 'Lễ tân trưởng ca', ngay_vao_lam: '2025-08-15', ngay_tao: yesterday, ngay_cap_nhat: now }
      ],
      KHACH_HANG: [
        { id: 1, tai_khoan_id: 3, ho_ten: 'Lê Hoàng Nam', so_dien_thoai: '0912345678', diem_tich_luy: 320, ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 2, tai_khoan_id: null, ho_ten: 'Phạm Ngọc Anh', so_dien_thoai: '0987654321', diem_tich_luy: 150, ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 3, tai_khoan_id: 5, ho_ten: 'Đỗ Gia Hân', so_dien_thoai: '0933445566', diem_tich_luy: 680, ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 4, tai_khoan_id: null, ho_ten: 'Trịnh Minh Anh', so_dien_thoai: '0977889900', diem_tich_luy: 90, ngay_tao: yesterday, ngay_cap_nhat: now }
      ],
      KHU_VUC: [
        { id: 1, ten_khu_vuc: 'Tầng 1 - Sảnh Thủy Mộc', mo_ta: 'Không gian mở bên suối cá và ánh đèn lồng ngọc', con_phuc_vu: true, ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 2, ten_khu_vuc: 'Tầng 2 - Phòng VIP Linh Long', mo_ta: 'Phòng riêng cách âm, thích hợp tiếp khách và tiệc gia đình', con_phuc_vu: true, ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 3, ten_khu_vuc: 'Tầng thượng - Hiên Trăng', mo_ta: 'Sân vườn ngoài trời ngắm trăng và thưởng trà đạo', con_phuc_vu: true, ngay_tao: yesterday, ngay_cap_nhat: now }
      ],
      BAN: [
        { id: 1, khu_vuc_id: 1, so_ban: 'B01', suc_chua: 4, trang_thai: 'Đang phục vụ', ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 2, khu_vuc_id: 1, so_ban: 'B02', suc_chua: 2, trang_thai: 'Trống', ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 3, khu_vuc_id: 1, so_ban: 'B03', suc_chua: 4, trang_thai: 'Trống', ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 4, khu_vuc_id: 1, so_ban: 'B04', suc_chua: 6, trang_thai: 'Đã xác nhận', ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 5, khu_vuc_id: 2, so_ban: 'VIP01', suc_chua: 8, trang_thai: 'Đang phục vụ', ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 6, khu_vuc_id: 2, so_ban: 'VIP02', suc_chua: 10, trang_thai: 'Trống', ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 7, khu_vuc_id: 2, so_ban: 'VIP03', suc_chua: 6, trang_thai: 'Trống', ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 8, khu_vuc_id: 3, so_ban: 'HT01', suc_chua: 2, trang_thai: 'Trống', ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 9, khu_vuc_id: 3, so_ban: 'HT02', suc_chua: 4, trang_thai: 'Trống', ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 10, khu_vuc_id: 3, so_ban: 'HT03', suc_chua: 6, trang_thai: 'Trống', ngay_tao: yesterday, ngay_cap_nhat: now }
      ],
      DANH_MUC: [
        { id: 1, ten_danh_muc: 'Khai vị & Gỏi thanh cảnh', ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 2, ten_danh_muc: 'Món chính & Đặc sản An Yên', ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 3, ten_danh_muc: 'Trà đạo & Đồ uống dưỡng sinh', ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 4, ten_danh_muc: 'Tráng miệng phong vị Việt', ngay_tao: yesterday, ngay_cap_nhat: now }
      ],
      MON_AN: [
        { id: 1, danh_muc_id: 1, ten_mon: 'Gỏi ngó sen tôm thịt hữu cơ', gia: 165000, hinh_anh: 'goi-ngo-sen.jpg', mo_ta: 'Ngó sen tươi giòn, tôm sú hấp nước dừa và rau thơm làng Trà Quế', con_phuc_vu: true, ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 2, danh_muc_id: 1, ten_mon: 'Chả giò hải sản lá lốt giòn', gia: 145000, hinh_anh: 'cha-gio-la-lot.jpg', mo_ta: 'Cua bể, mực tươi cuốn lá lốt chiên ráo dầu kèm mắm me rừng', con_phuc_vu: true, ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 3, danh_muc_id: 2, ten_mon: 'Bò Wagyu nướng sốt tiêu rừng An Yên', gia: 385000, hinh_anh: 'bo-wagyu.jpg', mo_ta: 'Thăn ngoại bò Wagyu áp chảo gỗ sồi kèm sốt tiêu Phú Quốc', con_phuc_vu: true, ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 4, danh_muc_id: 2, ten_mon: 'Vịt quay trà xanh cổ thụ giòn bì', gia: 295000, hinh_anh: 'vit-quay.jpg', mo_ta: 'Vịt thả đồng ướp thảo mộc Tây Bắc và lá trà Shan Tuyết', con_phuc_vu: true, ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 5, danh_muc_id: 2, ten_mon: 'Cá tầm Sapa om măng trúc Yên Tử', gia: 340000, hinh_anh: 'ca-tam-om.jpg', mo_ta: 'Thịt cá tầm săn chắc om cùng măng trúc non và nghệ tươi', con_phuc_vu: true, ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 6, danh_muc_id: 2, ten_mon: 'Cơm niêu gạo Séng Cù lá dứa', gia: 75000, hinh_anh: 'com-nieu.jpg', mo_ta: 'Nấu niêu đất truyền thống, hạt cơm dẻo thơm hương lá nếp', con_phuc_vu: true, ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 7, danh_muc_id: 3, ten_mon: 'Trà sen Tây Hồ ướp hoa gạo', gia: 65000, hinh_anh: 'tra-sen.jpg', mo_ta: 'Trà mạn thượng hạng ướp gạo sen bách diệp thanh tao', con_phuc_vu: true, ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 8, danh_muc_id: 3, ten_mon: 'Nước ép cam bưởi hồng mật ong', gia: 55000, hinh_anh: 'nuoc-ep.jpg', mo_ta: 'Cam sành vắt tươi hòa quyện vị bưởi hồng thanh mát', con_phuc_vu: true, ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 9, danh_muc_id: 4, ten_mon: 'Chè yến hạt sen tuyết nhĩ', gia: 125000, hinh_anh: 'che-yen.jpg', mo_ta: 'Tổ yến chưng đường phèn cùng hạt sen Huế và long nhãn', con_phuc_vu: true, ngay_tao: yesterday, ngay_cap_nhat: now },
        { id: 10, danh_muc_id: 4, ten_mon: 'Bánh flan trà xanh matcha cốt dừa', gia: 68000, hinh_anh: 'flan-matcha.jpg', mo_ta: 'Mềm mịn béo thanh vị nước cốt dừa Bến Tre và trà xanh Uji', con_phuc_vu: true, ngay_tao: yesterday, ngay_cap_nhat: now }
      ],
      HOA_DON: [
        {
          id: 1,
          khach_hang_id: 1,
          nhan_vien_id: 2,
          ban_id: 1,
          ngay_dat: today,
          gio_den: '18:30:00',
          so_nguoi: 4,
          ghi_chu: 'Ngồi gần suối cá, chuẩn bị thêm trà nóng',
          ma_voucher: 'ANYEN10',
          tong_tien_goc: 845000,
          tien_giam: 84500,
          tong_thanh_toan: 760500,
          phuong_thuc: 'Chuyển khoản VietQR',
          trang_thai: 'Đang phục vụ',
          ngay_xac_nhan: earlierToday,
          ngay_thanh_toan: null,
          ngay_tao: earlierToday,
          ngay_cap_nhat: now
        },
        {
          id: 2,
          khach_hang_id: 2,
          nhan_vien_id: 3,
          ban_id: 4,
          ngay_dat: today,
          gio_den: '19:30:00',
          so_nguoi: 6,
          ghi_chu: 'Tiệc kỷ niệm ngày cưới, setup hoa tươi và nến',
          ma_voucher: '',
          tong_tien_goc: 1110000,
          tien_giam: 0,
          tong_thanh_toan: 1110000,
          phuong_thuc: 'Thẻ tín dụng',
          trang_thai: 'Đã xác nhận',
          ngay_xac_nhan: now,
          ngay_thanh_toan: null,
          ngay_tao: earlierToday,
          ngay_cap_nhat: now
        },
        {
          id: 3,
          khach_hang_id: 3,
          nhan_vien_id: 2,
          ban_id: 5,
          ngay_dat: today,
          gio_den: '18:00:00',
          so_nguoi: 8,
          ghi_chu: 'Tiếp đối tác phòng VIP Linh Long',
          ma_voucher: 'VIP15',
          tong_tien_goc: 1425000,
          tien_giam: 213750,
          tong_thanh_toan: 1211250,
          phuong_thuc: 'Chuyển khoản VietQR',
          trang_thai: 'Đang phục vụ',
          ngay_xac_nhan: earlierToday,
          ngay_thanh_toan: null,
          ngay_tao: earlierToday,
          ngay_cap_nhat: now
        },
        {
          id: 4,
          khach_hang_id: 4,
          nhan_vien_id: 3,
          ban_id: 9,
          ngay_dat: today,
          gio_den: '20:00:00',
          so_nguoi: 4,
          ghi_chu: 'Yêu cầu bàn thoáng ngắm trăng tầng thượng',
          ma_voucher: 'LINHLONG50K',
          tong_tien_goc: 550000,
          tien_giam: 50000,
          tong_thanh_toan: 500000,
          phuong_thuc: 'Chưa chọn',
          trang_thai: 'Chờ xác nhận',
          ngay_xac_nhan: null,
          ngay_thanh_toan: null,
          ngay_tao: now,
          ngay_cap_nhat: now
        },
        {
          id: 5,
          khach_hang_id: 1,
          nhan_vien_id: 2,
          ban_id: 3,
          ngay_dat: yesterdayDate,
          gio_den: '19:00:00',
          so_nguoi: 2,
          ghi_chu: 'Bữa tối cuối tuần',
          ma_voucher: '',
          tong_tien_goc: 635000,
          tien_giam: 0,
          tong_thanh_toan: 635000,
          phuong_thuc: 'Tiền mặt',
          trang_thai: 'Đã thanh toán',
          ngay_xac_nhan: yesterday,
          ngay_thanh_toan: yesterday,
          ngay_tao: yesterday,
          ngay_cap_nhat: yesterday
        }
      ],
      CHI_TIET_HOA_DON: [
        { id: 1, hoa_don_id: 1, mon_an_id: 3, so_luong: 1, don_gia: 385000, thanh_tien: 385000, ngay_tao: earlierToday },
        { id: 2, hoa_don_id: 1, mon_an_id: 4, so_luong: 1, don_gia: 295000, thanh_tien: 295000, ngay_tao: earlierToday },
        { id: 3, hoa_don_id: 1, mon_an_id: 1, so_luong: 1, don_gia: 165000, thanh_tien: 165000, ngay_tao: earlierToday },
        { id: 4, hoa_don_id: 2, mon_an_id: 3, so_luong: 2, don_gia: 385000, thanh_tien: 770000, ngay_tao: earlierToday },
        { id: 5, hoa_don_id: 2, mon_an_id: 5, so_luong: 1, don_gia: 340000, thanh_tien: 340000, ngay_tao: earlierToday },
        { id: 6, hoa_don_id: 3, mon_an_id: 3, so_luong: 2, don_gia: 385000, thanh_tien: 770000, ngay_tao: earlierToday },
        { id: 7, hoa_don_id: 3, mon_an_id: 4, so_luong: 2, don_gia: 295000, thanh_tien: 590000, ngay_tao: earlierToday },
        { id: 8, hoa_don_id: 3, mon_an_id: 7, so_luong: 1, don_gia: 65000, thanh_tien: 65000, ngay_tao: earlierToday },
        { id: 9, hoa_don_id: 4, mon_an_id: 3, so_luong: 1, don_gia: 385000, thanh_tien: 385000, ngay_tao: now },
        { id: 10, hoa_don_id: 4, mon_an_id: 1, so_luong: 1, don_gia: 165000, thanh_tien: 165000, ngay_tao: now },
        { id: 11, hoa_don_id: 5, mon_an_id: 5, so_luong: 1, don_gia: 340000, thanh_tien: 340000, ngay_tao: yesterday },
        { id: 12, hoa_don_id: 5, mon_an_id: 4, so_luong: 1, don_gia: 295000, thanh_tien: 295000, ngay_tao: yesterday }
      ],
      LICH_SU_HOA_DON: [
        { id: 1, hoa_don_id: 1, nguoi_thuc_hien_id: 3, trang_thai_cu: null, trang_thai_moi: 'Chờ xác nhận', thoi_gian: earlierToday },
        { id: 2, hoa_don_id: 1, nguoi_thuc_hien_id: 2, trang_thai_cu: 'Chờ xác nhận', trang_thai_moi: 'Đã xác nhận', thoi_gian: earlierToday },
        { id: 3, hoa_don_id: 1, nguoi_thuc_hien_id: 2, trang_thai_cu: 'Đã xác nhận', trang_thai_moi: 'Đang phục vụ', thoi_gian: now },
        { id: 4, hoa_don_id: 2, nguoi_thuc_hien_id: 4, trang_thai_cu: null, trang_thai_moi: 'Chờ xác nhận', thoi_gian: earlierToday },
        { id: 5, hoa_don_id: 2, nguoi_thuc_hien_id: 4, trang_thai_cu: 'Chờ xác nhận', trang_thai_moi: 'Đã xác nhận', thoi_gian: now },
        { id: 6, hoa_don_id: 3, nguoi_thuc_hien_id: 5, trang_thai_cu: null, trang_thai_moi: 'Chờ xác nhận', thoi_gian: earlierToday },
        { id: 7, hoa_don_id: 3, nguoi_thuc_hien_id: 2, trang_thai_cu: 'Chờ xác nhận', trang_thai_moi: 'Đã xác nhận', thoi_gian: earlierToday },
        { id: 8, hoa_don_id: 3, nguoi_thuc_hien_id: 2, trang_thai_cu: 'Đã xác nhận', trang_thai_moi: 'Đang phục vụ', thoi_gian: now },
        { id: 9, hoa_don_id: 4, nguoi_thuc_hien_id: 4, trang_thai_cu: null, trang_thai_moi: 'Chờ xác nhận', thoi_gian: now },
        { id: 10, hoa_don_id: 5, nguoi_thuc_hien_id: 3, trang_thai_cu: null, trang_thai_moi: 'Chờ xác nhận', thoi_gian: yesterday },
        { id: 11, hoa_don_id: 5, nguoi_thuc_hien_id: 2, trang_thai_cu: 'Chờ xác nhận', trang_thai_moi: 'Đã xác nhận', thoi_gian: yesterday },
        { id: 12, hoa_don_id: 5, nguoi_thuc_hien_id: 2, trang_thai_cu: 'Đã xác nhận', trang_thai_moi: 'Đang phục vụ', thoi_gian: yesterday },
        { id: 13, hoa_don_id: 5, nguoi_thuc_hien_id: 2, trang_thai_cu: 'Đang phục vụ', trang_thai_moi: 'Đã thanh toán', thoi_gian: yesterday }
      ]
    };
  }

  // =========================================================================
  // STATE & STORAGE
  // =========================================================================
  let db = null;
  window.addEventListener?.('storage', event => {
    if (event.key === STORAGE_KEY || event.key === null) db = null;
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
    for (const invoice of store.HOA_DON) {
      if (!invoice.ma_dat_ban) {
        invoice.ma_dat_ban = createBookingCode(store.HOA_DON);
        invoice.ma_cu = String(invoice.id);
        changed = true;
      }
      if (invoice.ten_lien_he == null || invoice.sdt_lien_he == null) {
        const customer = store.KHACH_HANG.find(row => row.id === invoice.khach_hang_id);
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
    try {
      stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    } catch (e) {
      stored = null;
    }
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) {
      db = seed;
      initializeBookingContacts(db);
      saveDB();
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
    const totalsChanged = repairLegacySeedTotals(seed);
    const historyChanged = repairLegacySeedHistory(seed);
    for (const table of db.BAN) {
      if (syncTableStatusFromInvoices(table.id)) changed = true;
    }
    const contactsChanged = initializeBookingContacts(db);
    if (changed || totalsChanged || historyChanged || contactsChanged) saveDB();
    return db;
  }

  function saveDB() {
    if (!db) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (e) {
      // Ignore storage quota exceptions cleanly
    }
  }

  function resetDB() {
    db = createSeedData();
    initializeBookingContacts(db);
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
    return Math.max.apply(null, rows.map(function (r) { return Number(r.id) || 0; })) + 1;
  }

  // =========================================================================
  // AUTHENTICATION & SESSION CONTEXT
  // =========================================================================
  function getCurrentAccountId() {
    const raw = localStorage.getItem(SESSION_KEY);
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
    return 'STAFF';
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

  function login(email, password) {
    const store = getDB();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const pass = String(password || '');
    const found = (store.TAI_KHOAN || []).find(function (t) {
      return String(t.email || '').toLowerCase() === cleanEmail &&
        String(t.mat_khau_ma_hoa || '') === pass;
    });

    if (!found) {
      return { ok: false, error: 'Sai email hoặc mật khẩu.' };
    }
    if (!Boolean(found.dang_hoat_dong)) {
      return { ok: false, error: 'Tài khoản này đang bị tạm khóa.' };
    }

    const now = formatDatetime(new Date());
    found.lan_dang_nhap_cuoi = now;
    found.ngay_cap_nhat = now;
    saveDB();

    localStorage.setItem(SESSION_KEY, String(found.id));
    return { ok: true, context: getSessionContext() };
  }

  function registerCustomer(input) {
    const store = getDB();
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
    if (password.length < 4) {
      return { ok: false, error: 'Mật khẩu cần tối thiểu 4 ký tự.' };
    }
    if (sdt && !isValidPhone(sdt)) {
      return { ok: false, error: 'Số điện thoại không hợp lệ (ví dụ: 0901 234 567).' };
    }

    const dup = (store.TAI_KHOAN || []).some(function (t) {
      return String(t.email || '').toLowerCase() === email;
    });
    if (dup) {
      return { ok: false, error: 'Email này đã được đăng ký, vui lòng dùng email khác.' };
    }

    const customerRole = (store.VAI_TRO || []).find(function (v) {
      return getRoleGroup(v.ten_vai_tro) === 'CUSTOMER';
    });
    const vaiTroId = customerRole ? Number(customerRole.id) : 3;
    const now = formatDatetime(new Date());
    const newAccId = getNextId('TAI_KHOAN');

    store.TAI_KHOAN.push({
      id: newAccId,
      vai_tro_id: vaiTroId,
      email: email,
      mat_khau_ma_hoa: password,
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
      so_dien_thoai: sdt,
      diem_tich_luy: 50, // Quà chào mừng hội viên mới
      ngay_tao: now,
      ngay_cap_nhat: now
    });

    saveDB();
    localStorage.setItem(SESSION_KEY, String(newAccId));
    return { ok: true, context: getSessionContext() };
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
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
    if (ctx.roleGroup === 'STAFF') return rows;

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

  // =========================================================================
  // VOUCHER & TOTALS ENGINE
  // =========================================================================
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
    const voucher = {id:crypto.randomUUID(), account:member.tai_khoan_id, code, used:false};
    (member.vouchers ||= []).push(voucher);
    member.diem_tich_luy -= offer.points;
    saveDB();
    return {ok:true};
  }

  function applyInvoiceVoucher(invoiceId, code) {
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

  function recalculateHoaDonTotals(hoaDonId, timestamp) {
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
    const hasVoucher = Boolean(cleanCode && VOUCHERS[cleanCode]);
    if (hasVoucher) {
      const check = calculateVoucherDiscount(cleanCode, tongTienGoc);
      tienGiam = check.valid ? check.discount : 0;
    }

    store.HOA_DON[hdIdx] = Object.assign({}, hd, {
      ma_voucher: hasVoucher ? cleanCode : '',
      tong_tien_goc: tongTienGoc,
      tien_giam: Math.min(tongTienGoc, Math.max(0, tienGiam)),
      tong_thanh_toan: Math.max(0, tongTienGoc - Math.min(tongTienGoc, Math.max(0, tienGiam))),
      ngay_cap_nhat: timestamp || formatDatetime(new Date())
    });
    saveDB();
    return store.HOA_DON[hdIdx];
  }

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
    const today = formatDate(new Date());
    const activeTodayForTable = (store.HOA_DON || []).filter(function (h) {
      return Number(h.ban_id) === Number(banId) &&
        String(h.ngay_dat) === today &&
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
        normalizePhone(oldRow.sdt_lien_he) === normalizePhone(extra.verifyPhone)
      );
      if (!isCustomerOwner && !isPhoneVerifiedGuest) {
        return { ok: false, error: 'Bạn không có quyền thao tác trên đơn đặt bàn này.' };
      }
      if (oldStatus !== 'Chờ xác nhận' || newStatus !== 'Đã hủy') {
        return { ok: false, error: 'Khách hàng chỉ có thể hủy đơn khi đang ở trạng thái "Chờ xác nhận".' };
      }
    }

    if (oldStatus === newStatus && !(extra && extra.phuong_thuc)) {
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
      if (khIdx !== -1 && oldStatus !== 'Đã thanh toán') {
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

    const updatedHd = recalculateHoaDonTotals(hoaDonId, now);
    saveDB();
    return { ok: true, hoaDon: updatedHd };
  }

  // =========================================================================
  // CUSTOMER & PUBLIC RESERVATION CREATOR
  // =========================================================================
  function getBookableTables() {
    const store = getDB();
    const activeZones = (store.KHU_VUC || [])
      .filter(function (z) { return Boolean(z.con_phuc_vu); })
      .map(function (z) { return Number(z.id); });
    return (store.BAN || []).filter(function (b) {
      return activeZones.includes(Number(b.khu_vuc_id)) && b.trang_thai !== 'Bảo trì';
    });
  }

  // Trả về đơn đang giữ bàn trùng khung giờ (hoặc null nếu bàn còn trống vào giờ đó).
  function activeTableInvoice(banId, date, time, excludeId) {
    const start = time == null ? null : timeToMinutes(time);
    const candidates = getDB().HOA_DON.filter(h =>
      Number(h.ban_id) === Number(banId) && h.ngay_dat === date &&
      (!excludeId || Number(h.id) !== Number(excludeId)) &&
      (start === null || Math.abs(timeToMinutes(h.gio_den) - start) < DINING_MINUTES));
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

  function createReservation(payload) {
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
    const allowedInitial = isStaff ? ['Chờ xác nhận', 'Đã xác nhận', 'Đang phục vụ'] : ['Chờ xác nhận'];
    if (allowedInitial.indexOf(requestedStatus) === -1) {
      return { ok: false, error: 'Trạng thái ban đầu của đơn không hợp lệ.' };
    }

    if (maVoucher && !VOUCHERS[maVoucher]) {
      return { ok: false, error: `Mã ưu đãi "${maVoucher}" không tồn tại.` };
    }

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
    const memberId = isStaff ? payload.khach_hang_id : ctx.khachHang?.id;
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
    } else if (ctx.khachHang) {
      khachHang = ctx.khachHang;
    }

    if (!khachHang) {
      if (normInputPhone) {
        khachHang = (store.KHACH_HANG || []).find(function (k) {
          return (isStaff || !k.tai_khoan_id) && normalizePhone(k.so_dien_thoai) === normInputPhone;
        }) || null;
      }
      if (!khachHang) {
        const newKhId = getNextId('KHACH_HANG');
        khachHang = {
          id: newKhId,
          tai_khoan_id: (ctx.authenticated && ctx.roleGroup === 'CUSTOMER' && !normInputPhone) ? Number(ctx.account.id) : null,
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
      ngay_thanh_toan: initialStatus === 'Đã thanh toán' ? now : null,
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
      (row.ma_dat_ban.replace(/-/g, '') === normalizedCode || row.ma_cu === normalizedCode) &&
      normalizePhone(row.sdt_lien_he) === normalizedPhone) || null;
  }

  function verifyInvoiceGuestOwnership(hoaDonId, verifyPhone) {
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
    if (!normOwner || normInput !== normOwner) {
      return { ok: false, error: 'Số điện thoại chưa khớp với khách đặt bàn này.' };
    }
    return { ok: true, hoaDon: hd, khachHang: kh };
  }

  function requestStaffSupportForInvoice(hoaDonId, verifyPhone) {
    const auth = verifyInvoiceGuestOwnership(hoaDonId, verifyPhone);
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

  function addDishForTableGuest(hoaDonId, monAnId, qty, verifyPhone) {
    const auth = verifyInvoiceGuestOwnership(hoaDonId, verifyPhone);
    if (!auth.ok) return auth;
    const hd = auth.hoaDon;
    if (hd.trang_thai !== 'Đã xác nhận' && hd.trang_thai !== 'Đang phục vụ') {
      return { ok: false, error: 'Chỉ hỗ trợ gọi thêm món cho bàn đã xác nhận hoặc đang phục vụ.' };
    }
    const count = Number(qty);
    if (!Number.isInteger(count) || count < 1) {
      return { ok: false, error: 'Số lượng món phải là số nguyên từ 1 trở lên.' };
    }
    return addOrUpdateOrderItem(hoaDonId, monAnId, count);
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

    store[tableName] = rows.filter(function (r) { return Number(r.id) !== Number(recordId); });

    if (tableName === 'CHI_TIET_HOA_DON') {
      recalculateHoaDonTotals(target.hoa_don_id, formatDatetime(new Date()));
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
    return SEED_ACCOUNT_IDS.indexOf(Number(taiKhoanId)) !== -1;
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

  // Initialize immediately
  loadDB();

  global.AnyenDB = {
    STORAGE_KEY: STORAGE_KEY,
    SESSION_KEY: SESSION_KEY,
    SEED_ACCOUNT_IDS: SEED_ACCOUNT_IDS,
    ENTITIES: ENTITIES,
    availableVouchers, voucherBalances, exchangeVoucher, applyInvoiceVoucher,
    VOUCHERS: VOUCHERS,
    INVOICE_STATUSES: INVOICE_STATUSES,
    TABLE_STATUSES: TABLE_STATUSES,
    PAYMENT_METHODS: PAYMENT_METHODS,
    loadDB: loadDB,
    saveDB: saveDB,
    resetDB: resetDB,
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
    login: login,
    registerCustomer: registerCustomer,
    logout: logout,
    getAllowedEntitiesForRole: getAllowedEntitiesForRole,
    canCreateInTable: canCreateInTable,
    canUpdateInTable: canUpdateInTable,
    canDeleteInTable: canDeleteInTable,
    getVisibleRowsForTable: getVisibleRowsForTable,
    calculateVoucherDiscount: calculateVoucherDiscount,
    recalculateHoaDonTotals: recalculateHoaDonTotals,
    appendLichSuHoaDon: appendLichSuHoaDon,
    syncTableStatusFromInvoices: syncTableStatusFromInvoices,
    transitionInvoiceStatus: transitionInvoiceStatus,
    addOrUpdateOrderItem: addOrUpdateOrderItem,
    pickAvailableTable: pickAvailableTable,
    isTableFree: isTableFree,
    tableMapState,
    findTableConflict: findTableConflict,
    isValidPhone: isValidPhone,
    isValidEmail: isValidEmail,
    DINING_MINUTES: DINING_MINUTES,
    INVOICE_STATUS_FLOW: INVOICE_STATUS_FLOW,
    createReservation: createReservation,
    lookupBooking: lookupBooking,
    verifyInvoiceGuestOwnership: verifyInvoiceGuestOwnership,
    requestStaffSupportForInvoice: requestStaffSupportForInvoice,
    addDishForTableGuest: addDishForTableGuest,
    findChildReferences: findChildReferences,
    deleteRecord: deleteRecord,
    getActorDisplayName: getActorDisplayName,
    getCustomerTier: getCustomerTier
  };
})(window);
