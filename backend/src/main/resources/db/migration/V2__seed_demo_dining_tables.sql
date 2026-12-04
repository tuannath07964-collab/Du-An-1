SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;

IF NOT EXISTS (SELECT 1 FROM dbo.VAI_TRO WHERE ten_vai_tro=N'Quản lý')
    INSERT dbo.VAI_TRO (ten_vai_tro, mo_ta) VALUES (N'Quản lý', N'Quản trị hệ thống');
IF NOT EXISTS (SELECT 1 FROM dbo.VAI_TRO WHERE ten_vai_tro=N'Nhân viên')
    INSERT dbo.VAI_TRO (ten_vai_tro, mo_ta) VALUES (N'Nhân viên', N'Vận hành nhà hàng');
IF NOT EXISTS (SELECT 1 FROM dbo.VAI_TRO WHERE ten_vai_tro=N'Khách hàng')
    INSERT dbo.VAI_TRO (ten_vai_tro, mo_ta) VALUES (N'Khách hàng', N'Thành viên nhà hàng');

IF NOT EXISTS (SELECT 1 FROM dbo.KHU_VUC WHERE ten_khu_vuc=N'Sảnh Thủy Mộc')
    INSERT dbo.KHU_VUC (ten_khu_vuc, con_phuc_vu) VALUES (N'Sảnh Thủy Mộc', 1);
IF NOT EXISTS (SELECT 1 FROM dbo.KHU_VUC WHERE ten_khu_vuc=N'VIP Linh Long')
    INSERT dbo.KHU_VUC (ten_khu_vuc, con_phuc_vu) VALUES (N'VIP Linh Long', 1);
IF NOT EXISTS (SELECT 1 FROM dbo.KHU_VUC WHERE ten_khu_vuc=N'Hiên Trăng')
    INSERT dbo.KHU_VUC (ten_khu_vuc, con_phuc_vu) VALUES (N'Hiên Trăng', 1);

DECLARE @Tables TABLE (so_ban NVARCHAR(20), ten_khu_vuc NVARCHAR(150), suc_chua INT);
INSERT @Tables VALUES
    (N'B01',N'Sảnh Thủy Mộc',4),(N'B02',N'Sảnh Thủy Mộc',2),
    (N'B03',N'Sảnh Thủy Mộc',4),(N'B04',N'Sảnh Thủy Mộc',6),
    (N'VIP01',N'VIP Linh Long',8),(N'VIP02',N'VIP Linh Long',10),
    (N'VIP03',N'VIP Linh Long',6),(N'HT01',N'Hiên Trăng',2),
    (N'HT02',N'Hiên Trăng',4),(N'HT03',N'Hiên Trăng',6);

INSERT dbo.BAN (khu_vuc_id, so_ban, suc_chua, trang_thai)
SELECT kv.id, t.so_ban, t.suc_chua, N'Trống'
FROM @Tables t
JOIN dbo.KHU_VUC kv ON kv.ten_khu_vuc=t.ten_khu_vuc
WHERE NOT EXISTS (SELECT 1 FROM dbo.BAN b WHERE b.so_ban=t.so_ban);

IF NOT EXISTS (SELECT 1 FROM dbo.VOUCHER WHERE ma=N'ANYEN10')
    INSERT dbo.VOUCHER (id,ma,mo_ta,loai,gia_tri,don_toi_thieu,diem_doi)
    VALUES (NEWID(),N'ANYEN10',N'Ưu đãi 10%',N'percent',10,0,50);
IF NOT EXISTS (SELECT 1 FROM dbo.VOUCHER WHERE ma=N'LINHLONG50K')
    INSERT dbo.VOUCHER (id,ma,mo_ta,loai,gia_tri,don_toi_thieu,diem_doi)
    VALUES (NEWID(),N'LINHLONG50K',N'Giảm 50.000 đồng',N'fixed',50000,0,100);
IF NOT EXISTS (SELECT 1 FROM dbo.VOUCHER WHERE ma=N'VIP15')
    INSERT dbo.VOUCHER (id,ma,mo_ta,loai,gia_tri,don_toi_thieu,diem_doi)
    VALUES (NEWID(),N'VIP15',N'Ưu đãi 15%',N'percent',15,0,150);
GO
