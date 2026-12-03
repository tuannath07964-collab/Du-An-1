window.AnyenSeed = function createSeedData() {
  const {formatDate, formatDatetime} = window.AnyenFormatters;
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
    ].map(account => ({ ...account, is_seed: true })),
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
  };
