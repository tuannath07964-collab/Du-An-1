CREATE INDEX IX_VI_VOUCHER_member_wallet
    ON dbo.VI_VOUCHER(khach_hang_id, da_su_dung)
    INCLUDE (voucher_id, ngay_nhan);
