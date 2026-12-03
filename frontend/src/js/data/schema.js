window.AnyenSchema = function (TABLE_STATUSES, PAYMENT_METHODS, INVOICE_STATUSES) {
  return [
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
};
