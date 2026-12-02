
CREATE DATABASE QUAN_LY_DAT_BAN_NHA_HANG;
GO

USE QUAN_LY_DAT_BAN_NHA_HANG;
GO

-- =============================================
-- 1. BẢNG VAI TRÒ
-- =============================================
CREATE TABLE VAI_TRO (
    id INT IDENTITY(1,1) PRIMARY KEY,
    ten_vai_tro NVARCHAR(50) NOT NULL UNIQUE,
    mo_ta NVARCHAR(255)
);

-- =============================================
-- 2. BẢNG TÀI KHOẢN
-- =============================================
CREATE TABLE TAI_KHOAN (
    id INT IDENTITY(1,1) PRIMARY KEY,
    vai_tro_id INT NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    mat_khau VARCHAR(255) NOT NULL,
    dang_hoat_dong BIT DEFAULT 1,
    ngay_tao DATETIME2 DEFAULT GETDATE(),
    ngay_cap_nhat DATETIME2 DEFAULT GETDATE(),

    FOREIGN KEY (vai_tro_id) REFERENCES VAI_TRO(id)
);

-- =============================================
-- 3. BẢNG NHÂN VIÊN
-- =============================================
CREATE TABLE NHAN_VIEN (
    id INT IDENTITY(1,1) PRIMARY KEY,
    tai_khoan_id INT NOT NULL UNIQUE,
    ho_ten NVARCHAR(100) NOT NULL,
    so_dien_thoai VARCHAR(15),
    chuc_vu NVARCHAR(50),
    ngay_vao_lam DATE,
    ngay_tao DATETIME2 DEFAULT GETDATE(),
    ngay_cap_nhat DATETIME2 DEFAULT GETDATE(),

    FOREIGN KEY (tai_khoan_id) REFERENCES TAI_KHOAN(id)
);

-- =============================================
-- 4. BẢNG KHÁCH HÀNG
-- =============================================
CREATE TABLE KHACH_HANG (
    id INT IDENTITY(1,1) PRIMARY KEY,
    tai_khoan_id INT NOT NULL UNIQUE,
    ho_ten NVARCHAR(100) NOT NULL,
    so_dien_thoai VARCHAR(15),
    dia_chi NVARCHAR(255),
    ngay_tao DATETIME2 DEFAULT GETDATE(),
    ngay_cap_nhat DATETIME2 DEFAULT GETDATE(),

    FOREIGN KEY (tai_khoan_id) REFERENCES TAI_KHOAN(id)
);

-- =============================================
-- 5. BẢNG KHU VỰC
-- =============================================
CREATE TABLE KHU_VUC (
    id INT IDENTITY(1,1) PRIMARY KEY,
    ten_khu_vuc NVARCHAR(100) NOT NULL,
    mo_ta NVARCHAR(255),
    con_phuc_vu BIT DEFAULT 1,
    ngay_tao DATETIME2 DEFAULT GETDATE(),
    ngay_cap_nhat DATETIME2 DEFAULT GETDATE()
);

-- =============================================
-- 6. BẢNG BÀN
-- =============================================
CREATE TABLE BAN (
    id INT IDENTITY(1,1) PRIMARY KEY,
    khu_vuc_id INT NOT NULL,
    so_ban NVARCHAR(20) NOT NULL UNIQUE,
    suc_chua INT NOT NULL CHECK (suc_chua > 0),
    trang_thai NVARCHAR(50) DEFAULT N'TRONG',
    ngay_tao DATETIME2 DEFAULT GETDATE(),
    ngay_cap_nhat DATETIME2 DEFAULT GETDATE(),

    FOREIGN KEY (khu_vuc_id) REFERENCES KHU_VUC(id)
);

-- =============================================
-- 7. BẢNG DANH MỤC
-- =============================================
CREATE TABLE DANH_MUC (
    id INT IDENTITY(1,1) PRIMARY KEY,
    ten_danh_muc NVARCHAR(100) NOT NULL,
    mo_ta NVARCHAR(255),
    ngay_tao DATETIME2 DEFAULT GETDATE(),
    ngay_cap_nhat DATETIME2 DEFAULT GETDATE()
);

-- =============================================
-- 8. BẢNG MÓN ĂN
-- =============================================
CREATE TABLE MON_AN (
    id INT IDENTITY(1,1) PRIMARY KEY,
    danh_muc_id INT NOT NULL,
    ten_mon NVARCHAR(150) NOT NULL,
    gia DECIMAL(18,2) NOT NULL CHECK (gia >= 0),
    hinh_anh NVARCHAR(500),
    mo_ta NVARCHAR(1000),
    con_phuc_vu BIT DEFAULT 1,
    ngay_tao DATETIME2 DEFAULT GETDATE(),
    ngay_cap_nhat DATETIME2 DEFAULT GETDATE(),

    FOREIGN KEY (danh_muc_id) REFERENCES DANH_MUC(id)
);

-- =============================================
-- 9. BẢNG HÓA ĐƠN / ĐẶT BÀN
-- =============================================
CREATE TABLE HOA_DON (
    id INT IDENTITY(1,1) PRIMARY KEY,
    khach_hang_id INT NOT NULL,
    nhan_vien_id INT NULL,
    ban_id INT NOT NULL,

    ngay_dat DATE NOT NULL,
    gio_den TIME NOT NULL,
    so_nguoi INT NOT NULL CHECK (so_nguoi > 0),
    ghi_chu NVARCHAR(500),
    ma_voucher VARCHAR(50),

    tong_tien_goc DECIMAL(18,2) DEFAULT 0,
    tien_giam DECIMAL(18,2) DEFAULT 0,
    tong_thanh_toan DECIMAL(18,2) DEFAULT 0,

    phuong_thuc NVARCHAR(50)
        DEFAULT N'CHUA_THANH_TOAN',

    trang_thai NVARCHAR(50)
        DEFAULT N'CHO_XAC_NHAN',

    ngay_tao DATETIME2 DEFAULT GETDATE(),
    ngay_cap_nhat DATETIME2 DEFAULT GETDATE(),

    FOREIGN KEY (khach_hang_id)
        REFERENCES KHACH_HANG(id),

    FOREIGN KEY (nhan_vien_id)
        REFERENCES NHAN_VIEN(id),

    FOREIGN KEY (ban_id)
        REFERENCES BAN(id)
);

-- =============================================
-- 10. BẢNG CHI TIẾT HÓA ĐƠN
-- =============================================
CREATE TABLE CHI_TIET_HOA_DON (
    id INT IDENTITY(1,1) PRIMARY KEY,
    hoa_don_id INT NOT NULL,
    mon_an_id INT NOT NULL,
    so_luong INT NOT NULL CHECK (so_luong > 0),
    don_gia DECIMAL(18,2) NOT NULL CHECK (don_gia >= 0),
    thanh_tien AS (so_luong * don_gia) PERSISTED,
    ghi_chu NVARCHAR(255),

    FOREIGN KEY (hoa_don_id) REFERENCES HOA_DON(id),
    FOREIGN KEY (mon_an_id) REFERENCES MON_AN(id)
);

-- =============================================
-- 11. BẢNG LỊCH SỬ HÓA ĐƠN
-- =============================================
CREATE TABLE LICH_SU_HOA_DON (
    id INT IDENTITY(1,1) PRIMARY KEY,
    hoa_don_id INT NOT NULL,
    nhan_vien_id INT NULL,
    trang_thai_cu NVARCHAR(50),
    trang_thai_moi NVARCHAR(50) NOT NULL,
    ghi_chu NVARCHAR(500),
    thoi_gian DATETIME2 DEFAULT GETDATE(),

    FOREIGN KEY (hoa_don_id) REFERENCES HOA_DON(id),
    FOREIGN KEY (nhan_vien_id) REFERENCES NHAN_VIEN(id)
);
GO
INSERT INTO NHAN_VIEN
(tai_khoan_id, ho_ten, so_dien_thoai, chuc_vu, ngay_vao_lam)
VALUES
(1, N'Nguyễn Văn Nam', '0900000001',
 N'Quản lý', '2026-01-01'),

(2, N'Trần Văn An', '0900000002',
 N'Nhân viên phục vụ', '2026-02-01');

 INSERT INTO KHACH_HANG
(tai_khoan_id, ho_ten, so_dien_thoai, dia_chi)
VALUES
(3, N'Nguyễn Văn Minh', '0900000003', N'Hà Nội'),
(4, N'Trần Thị Lan', '0900000004', N'Bắc Giang');
INSERT INTO HOA_DON
(
    khach_hang_id,
    nhan_vien_id,
    ban_id,
    ngay_dat,
    gio_den,
    so_nguoi,
    ghi_chu,
    tong_tien_goc,
    tien_giam,
    tong_thanh_toan,
    phuong_thuc,
    trang_thai
)
VALUES
(
    1, NULL, 2,
    CAST(DATEADD(DAY, 1, GETDATE()) AS DATE),
    '18:00', 4,
    N'Đặt bàn gần cửa sổ',
    0, 0, 0,
    N'CHUA_THANH_TOAN',
    N'CHO_XAC_NHAN'
),
(
    2, 2, 5,
    CAST(DATEADD(DAY, 2, GETDATE()) AS DATE),
    '19:00', 4,
    N'Tổ chức sinh nhật',
    459000, 0, 459000,
    N'CHUA_THANH_TOAN',
    N'DA_XAC_NHAN'
);
INSERT INTO CHI_TIET_HOA_DON
(hoa_don_id, mon_an_id, so_luong, don_gia)
VALUES
(2, 4, 1, 189000),
(2, 7, 1, 120000),
(2, 2, 1, 85000),
(2, 1, 1, 65000);
INSERT INTO LICH_SU_HOA_DON
(
    hoa_don_id,
    nhan_vien_id,
    trang_thai_cu,
    trang_thai_moi,
    ghi_chu
)
VALUES
(1, NULL, NULL,
 N'CHO_XAC_NHAN',
 N'Khách hàng tạo đơn đặt bàn'),

(2, NULL, NULL,
 N'CHO_XAC_NHAN',
 N'Khách hàng tạo đơn đặt bàn'),

(2, 2, N'CHO_XAC_NHAN',
 N'DA_XAC_NHAN',
 N'Nhân viên xác nhận đặt bàn');
 USE QUAN_LY_DAT_BAN_NHA_HANG;

SELECT * FROM VAI_TRO;
SELECT * FROM TAI_KHOAN;
SELECT * FROM NHAN_VIEN;
SELECT * FROM KHACH_HANG;
SELECT * FROM KHU_VUC;
SELECT * FROM BAN;
SELECT * FROM DANH_MUC;
SELECT * FROM MON_AN;
SELECT * FROM HOA_DON;
SELECT * FROM CHI_TIET_HOA_DON;
SELECT * FROM LICH_SU_HOA_DON;

SELECT
    hd.id AS ma_hoa_don,
    kh.ho_ten AS ten_khach_hang,
    kh.so_dien_thoai,
    b.so_ban,
    kv.ten_khu_vuc,
    hd.ngay_dat,
    hd.gio_den,
    hd.so_nguoi,
    hd.ghi_chu,
    hd.trang_thai,
    hd.tong_thanh_toan
FROM HOA_DON hd
JOIN KHACH_HANG kh ON hd.khach_hang_id = kh.id
JOIN BAN b ON hd.ban_id = b.id
JOIN KHU_VUC kv ON b.khu_vuc_id = kv.id
ORDER BY hd.ngay_dat DESC, hd.gio_den DESC;