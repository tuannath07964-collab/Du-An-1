(function (root) {
  'use strict';

  const FORMAT = 'anyen-local-data-backup';
  const VERSION = 1;
  const ITERATIONS = 210000;
  const MAX_BACKUP_BYTES = 20 * 1024 * 1024;
  const STORAGE_KEY = 'erd_11_thuc_the_nha_hang_v1';
  const TABLES = [
    'VAI_TRO', 'TAI_KHOAN', 'NHAN_VIEN', 'KHACH_HANG', 'KHU_VUC', 'BAN',
    'DANH_MUC', 'MON_AN', 'HOA_DON', 'CHI_TIET_HOA_DON', 'LICH_SU_HOA_DON'
  ];
  const FOREIGN_KEYS = [
    ['TAI_KHOAN', 'vai_tro_id', 'VAI_TRO', false],
    ['NHAN_VIEN', 'tai_khoan_id', 'TAI_KHOAN', false],
    ['KHACH_HANG', 'tai_khoan_id', 'TAI_KHOAN', true],
    ['BAN', 'khu_vuc_id', 'KHU_VUC', false],
    ['MON_AN', 'danh_muc_id', 'DANH_MUC', false],
    ['HOA_DON', 'khach_hang_id', 'KHACH_HANG', false],
    ['HOA_DON', 'nhan_vien_id', 'NHAN_VIEN', true],
    ['HOA_DON', 'ban_id', 'BAN', false],
    ['CHI_TIET_HOA_DON', 'hoa_don_id', 'HOA_DON', false],
    ['CHI_TIET_HOA_DON', 'mon_an_id', 'MON_AN', false],
    ['LICH_SU_HOA_DON', 'hoa_don_id', 'HOA_DON', false],
    ['LICH_SU_HOA_DON', 'nguoi_thuc_hien_id', 'TAI_KHOAN', true]
  ];

  function validateSnapshot(data) {
    const errors = [];
    const warnings = [];
    const counts = {};
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { valid: false, errors: ['Snapshot phải là một object JSON.'], warnings, counts };
    }

    const idSets = {};
    for (const table of TABLES) {
      const rows = data[table];
      if (!Array.isArray(rows)) {
        errors.push(`${table}: thiếu bảng hoặc dữ liệu không phải mảng.`);
        counts[table] = 0;
        idSets[table] = new Set();
        continue;
      }
      counts[table] = rows.length;
      const ids = new Set();
      for (let index = 0; index < rows.length; index += 1) {
        const row = rows[index];
        if (!row || typeof row !== 'object' || Array.isArray(row)) {
          errors.push(`${table}[${index}]: bản ghi không hợp lệ.`);
          continue;
        }
        if (!Number.isSafeInteger(Number(row.id)) || Number(row.id) < 1) {
          errors.push(`${table}[${index}]: id phải là số nguyên dương.`);
          continue;
        }
        const id = Number(row.id);
        if (ids.has(id)) errors.push(`${table}: id ${id} bị trùng.`);
        ids.add(id);
      }
      idSets[table] = ids;
    }

    for (const [table, column, referencedTable, nullable] of FOREIGN_KEYS) {
      const rows = data[table];
      if (!Array.isArray(rows)) continue;
      for (let index = 0; index < rows.length; index += 1) {
        const row = rows[index];
        if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
        const value = row[column];
        if (nullable && (value === null || value === undefined || value === '')) continue;
        if (!Number.isSafeInteger(Number(value)) || !idSets[referencedTable].has(Number(value))) {
          errors.push(`${table}[${index}].${column}: không tham chiếu tới bản ghi ${referencedTable} hợp lệ.`);
        }
      }
    }

    if (Array.isArray(data.TAI_KHOAN) && data.TAI_KHOAN.some(row =>
      row && typeof row.mat_khau_ma_hoa === 'string' && row.mat_khau_ma_hoa.length > 0)) {
      warnings.push('Bản sao lưu chứa thông tin xác thực đã lưu; cần bảo vệ tệp và mật khẩu.');
    }
    if (Array.isArray(data.HOA_DON) && data.HOA_DON.some(row =>
      row && ['voucher_id', 'voucher_vi_id'].some(key => row[key] != null))) {
      warnings.push('Có hóa đơn gắn voucher; cần đối chiếu quy tắc và bảng voucher trước khi nhập SQL.');
    }

    const preflight = errors.length === 0 ? analyzeSqlCompatibility(data) : null;
    return { valid: errors.length === 0, errors, warnings, counts, preflight };
  }

  function analyzeSqlCompatibility(data) {
    const blockers = [];
    const warnings = [];
    const checkRequiredText = (table, field, maxLength) => {
      for (let index = 0; index < data[table].length; index += 1) {
        const value = data[table][index][field];
        if (typeof value !== 'string' || !value.trim()) {
          blockers.push(`${table}[${index}].${field}: SQL yêu cầu chuỗi không rỗng.`);
        } else if (value.length > maxLength) {
          blockers.push(`${table}[${index}].${field}: vượt giới hạn ${maxLength} ký tự của SQL.`);
        }
      }
    };
    const checkUnique = (table, key, label, normalize = value => String(value).trim()) => {
      const seen = new Set();
      for (let index = 0; index < data[table].length; index += 1) {
        const row = data[table][index];
        const value = typeof key === 'function' ? key(row) : row[key];
        if (value === null || value === undefined || value === '') continue;
        const normalized = normalize(value);
        if (seen.has(normalized)) blockers.push(`${table}: ${label} bị trùng (bản ghi ${index}).`);
        seen.add(normalized);
      }
    };
    const accounts = data.TAI_KHOAN;
    const validCredential = value =>
      typeof value === 'string' &&
      /^pbkdf2-sha256\$600000\$[a-f0-9]{32}\$[a-f0-9]{64}$/i.test(value);
    const legacyCredentialCount = accounts.filter(account =>
      account.is_seed === true || !validCredential(account.mat_khau_ma_hoa)).length;
    if (legacyCredentialCount) {
      blockers.push(`${legacyCredentialCount} tài khoản có thông tin xác thực mẫu/cũ hoặc không tương thích; cần loại trừ có kiểm soát hoặc đặt lại mật khẩu trước khi nhập.`);
    }

    checkRequiredText('VAI_TRO', 'ten_vai_tro', 100);
    checkRequiredText('TAI_KHOAN', 'email', 254);
    checkRequiredText('TAI_KHOAN', 'mat_khau_ma_hoa', 200);
    checkRequiredText('NHAN_VIEN', 'ho_ten', 150);
    checkRequiredText('KHACH_HANG', 'ho_ten', 150);
    checkRequiredText('KHU_VUC', 'ten_khu_vuc', 150);
    checkRequiredText('BAN', 'so_ban', 20);
    checkRequiredText('BAN', 'trang_thai', 30);
    checkRequiredText('DANH_MUC', 'ten_danh_muc', 150);
    checkRequiredText('MON_AN', 'ten_mon', 200);
    checkRequiredText('HOA_DON', 'ma_dat_ban', 36);
    checkRequiredText('HOA_DON', 'ten_lien_he', 150);
    checkRequiredText('HOA_DON', 'trang_thai', 30);
    checkRequiredText('LICH_SU_HOA_DON', 'trang_thai_moi', 30);

    checkUnique('VAI_TRO', 'ten_vai_tro', 'ten_vai_tro', value => String(value).trim().toLocaleLowerCase());
    checkUnique('TAI_KHOAN', 'email', 'email', value => String(value).trim().toLocaleLowerCase());
    checkUnique('NHAN_VIEN', 'tai_khoan_id', 'tai_khoan_id', String);
    checkUnique('KHACH_HANG', 'tai_khoan_id', 'tai_khoan_id', String);
    checkUnique('KHU_VUC', 'ten_khu_vuc', 'ten_khu_vuc', value => String(value).trim().toLocaleLowerCase());
    checkUnique('BAN', 'so_ban', 'so_ban', value => String(value).trim().toLocaleLowerCase());
    checkUnique('DANH_MUC', 'ten_danh_muc', 'ten_danh_muc', value => String(value).trim().toLocaleLowerCase());
    checkUnique('MON_AN', row => `${row.danh_muc_id}\u0000${row.ten_mon}`,
      'danh_muc_id + ten_mon', value => String(value).trim().toLocaleLowerCase());
    checkUnique('HOA_DON', 'ma_dat_ban', 'ma_dat_ban', value => String(value).trim().toLocaleLowerCase());
    checkUnique('CHI_TIET_HOA_DON', row => `${row.hoa_don_id}\u0000${row.mon_an_id}`,
      'hoa_don_id + mon_an_id', String);

    for (let index = 0; index < data.BAN.length; index += 1) {
      const row = data.BAN[index];
      if (!Number.isInteger(Number(row.suc_chua)) || Number(row.suc_chua) < 1 || Number(row.suc_chua) > 50) {
        blockers.push(`BAN[${index}].suc_chua: ngoài giới hạn SQL 1-50.`);
      }
      if (!['Trống', 'Chờ xác nhận', 'Đã xác nhận', 'Đang phục vụ', 'Bảo trì'].includes(row.trang_thai)) {
        blockers.push(`BAN[${index}].trang_thai: giá trị không được schema SQL chấp nhận.`);
      }
    }
    for (let index = 0; index < data.MON_AN.length; index += 1) {
      if (!Number.isFinite(Number(data.MON_AN[index].gia)) || Number(data.MON_AN[index].gia) < 0) {
        blockers.push(`MON_AN[${index}].gia: phải là số không âm.`);
      }
    }
    const invoiceStatus = ['Chờ xác nhận', 'Đã xác nhận', 'Đang phục vụ', 'Đã thanh toán', 'Đã hủy'];
    const totalByInvoice = new Map();
    for (let index = 0; index < data.CHI_TIET_HOA_DON.length; index += 1) {
      const line = data.CHI_TIET_HOA_DON[index];
      const quantity = Number(line.so_luong);
      const unitPrice = Number(line.don_gia);
      if (!Number.isInteger(quantity) || quantity <= 0 || !Number.isFinite(unitPrice) || unitPrice < 0) {
        blockers.push(`CHI_TIET_HOA_DON[${index}]: số lượng/đơn giá không hợp lệ theo SQL.`);
        continue;
      }
      const calculated = Math.round(quantity * unitPrice * 100) / 100;
      if (Number.isFinite(Number(line.thanh_tien)) &&
          Math.round(Number(line.thanh_tien) * 100) / 100 !== calculated) {
        blockers.push(`CHI_TIET_HOA_DON[${index}].thanh_tien: khác cột computed của SQL.`);
      }
      totalByInvoice.set(Number(line.hoa_don_id),
        (totalByInvoice.get(Number(line.hoa_don_id)) || 0) + calculated);
    }
    for (let index = 0; index < data.HOA_DON.length; index += 1) {
      const invoice = data.HOA_DON[index];
      if (!invoiceStatus.includes(invoice.trang_thai)) {
        blockers.push(`HOA_DON[${index}].trang_thai: giá trị không được schema SQL chấp nhận.`);
      }
      if (!Number.isInteger(Number(invoice.so_nguoi)) || Number(invoice.so_nguoi) < 1 || Number(invoice.so_nguoi) > 50) {
        blockers.push(`HOA_DON[${index}].so_nguoi: ngoài giới hạn SQL 1-50.`);
      }
      for (const field of ['tong_tien_goc', 'tien_giam', 'tong_thanh_toan']) {
        if (!Number.isFinite(Number(invoice[field])) || Number(invoice[field]) < 0) {
          blockers.push(`HOA_DON[${index}].${field}: phải là số không âm.`);
        }
      }
      const expectedGross = Math.round((totalByInvoice.get(Number(invoice.id)) || 0) * 100) / 100;
      if (Math.round(Number(invoice.tong_tien_goc) * 100) / 100 !== expectedGross) {
        blockers.push(`HOA_DON[${index}]: tổng tiền gốc khác tổng chi tiết món.`);
      }
      if (invoice.ma_cu && invoice.ma_cu !== invoice.ma_dat_ban && invoice.ma_cu.length > 36) {
        blockers.push(`HOA_DON[${index}].ma_cu: vượt giới hạn 36 ký tự của SQL.`);
      }
    }

    const walletIds = new Set();
    for (let index = 0; index < data.KHACH_HANG.length; index += 1) {
      const customer = data.KHACH_HANG[index];
      for (const voucher of customer.vouchers || []) {
        if (!voucher || typeof voucher !== 'object' ||
            !/^(?:[a-f0-9]{32}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i.test(String(voucher.id || '')) ||
            !['ANYEN10', 'LINHLONG50K', 'VIP15'].includes(voucher.code) ||
            Number(voucher.account) !== Number(customer.tai_khoan_id) ||
            typeof voucher.used !== 'boolean') {
          blockers.push(`KHACH_HANG[${index}].vouchers: ví voucher không thể ánh xạ an toàn sang SQL.`);
          continue;
        }
        const normalizedId = String(voucher.id).replace(/-/g, '').toLowerCase();
        if (walletIds.has(normalizedId)) blockers.push('KHACH_HANG: ID voucher trong ví bị trùng.');
        walletIds.add(normalizedId);
      }
      if (Array.isArray(customer.vouchers) && customer.vouchers.length) {
        warnings.push('Ví voucher cục bộ cần ánh xạ sang VI_VOUCHER; thời điểm đổi voucher chưa được lưu ở localStorage.');
      }
    }
    for (let index = 0; index < data.HOA_DON.length; index += 1) {
      const voucherId = data.HOA_DON[index].voucher_id;
      if (voucherId && !walletIds.has(String(voucherId).replace(/-/g, '').toLowerCase())) {
        blockers.push(`HOA_DON[${index}].voucher_id: không tìm thấy voucher tương ứng trong ví khách hàng.`);
      }
    }

    if (data.HOA_DON.some(invoice => invoice.ma_cu && invoice.ma_cu !== invoice.ma_dat_ban)) {
      warnings.push('Mã tra cứu cũ được lưu ở HOA_DON.ma_cu trong Flyway V4 trở lên.');
    }
    warnings.push('Preflight chỉ kiểm tra snapshot cục bộ; chưa kết nối hoặc đối chiếu trạng thái database đích.');
    warnings.push('Backend hiện chưa có đăng nhập hội viên đầy đủ; dữ liệu tài khoản khách cần hoàn tất API trước khi chuyển vận hành.');
    return { ready: blockers.length === 0, blockers, warnings };
  }

  function bytesToBase64(bytes) {
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 0x8000) {
      binary += String.fromCharCode.apply(null, bytes.subarray(offset, offset + 0x8000));
    }
    return root.btoa(binary);
  }

  function base64ToBytes(value) {
    const binary = root.atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return bytes;
  }

  async function deriveKey(passphrase, salt, iterations, usage) {
    const material = await root.crypto.subtle.importKey(
      'raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']
    );
    return root.crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
      material,
      { name: 'AES-GCM', length: 256 },
      false,
      [usage]
    );
  }

  async function encryptBackup(data, passphrase, createdAt) {
    const validation = validateSnapshot(data);
    if (!validation.valid) throw new Error(validation.errors.join('\n'));
    if (typeof passphrase !== 'string' || passphrase.length < 12) {
      throw new Error('Mật khẩu mã hóa phải có ít nhất 12 ký tự.');
    }
    const salt = root.crypto.getRandomValues(new Uint8Array(16));
    const iv = root.crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(passphrase, salt, ITERATIONS, 'encrypt');
    const plaintext = new TextEncoder().encode(JSON.stringify(data));
    if (plaintext.byteLength > MAX_BACKUP_BYTES) throw new Error('Dữ liệu vượt quá giới hạn sao lưu 20 MB.');
    const encrypted = await root.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
    return {
      format: FORMAT,
      version: VERSION,
      createdAt: createdAt || new Date().toISOString(),
      kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: ITERATIONS, salt: bytesToBase64(salt) },
      cipher: { name: 'AES-256-GCM', iv: bytesToBase64(iv) },
      tableCounts: validation.counts,
      ciphertext: bytesToBase64(new Uint8Array(encrypted))
    };
  }

  async function decryptBackup(envelope, passphrase) {
    if (!envelope || envelope.format !== FORMAT || envelope.version !== VERSION ||
        !envelope.kdf || envelope.kdf.name !== 'PBKDF2' || envelope.kdf.hash !== 'SHA-256' ||
        !envelope.cipher || envelope.cipher.name !== 'AES-256-GCM' ||
        typeof envelope.ciphertext !== 'string' ||
        !Number.isInteger(envelope.kdf.iterations) ||
        envelope.kdf.iterations < ITERATIONS || envelope.kdf.iterations > 1000000) {
      throw new Error('Định dạng bản sao lưu không được hỗ trợ hoặc không hợp lệ.');
    }
    if (typeof passphrase !== 'string' || !passphrase.length) throw new Error('Hãy nhập mật khẩu giải mã.');
    let ciphertext;
    let salt;
    let iv;
    try {
      ciphertext = base64ToBytes(envelope.ciphertext);
      salt = base64ToBytes(envelope.kdf.salt);
      iv = base64ToBytes(envelope.cipher.iv);
    } catch (error) {
      throw new Error('Dữ liệu mã hóa trong tệp không hợp lệ.');
    }
    if (ciphertext.byteLength > MAX_BACKUP_BYTES + 32 || salt.byteLength !== 16 || iv.byteLength !== 12) {
      throw new Error('Kích thước hoặc tham số mã hóa của tệp không hợp lệ.');
    }
    try {
      const key = await deriveKey(passphrase, salt, envelope.kdf.iterations, 'decrypt');
      const plaintext = await root.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
      const data = JSON.parse(new TextDecoder().decode(plaintext));
      const validation = validateSnapshot(data);
      if (!validation.valid) throw new Error(`Dữ liệu đã giải mã không hợp lệ:\n${validation.errors.join('\n')}`);
      return { data, validation };
    } catch (error) {
      if (error && error.message && error.message.startsWith('Dữ liệu đã giải mã không hợp lệ:')) throw error;
      throw new Error('Không thể giải mã: sai mật khẩu hoặc tệp đã bị hỏng.');
    }
  }

  const api = { validateSnapshot, analyzeSqlCompatibility, encryptBackup, decryptBackup, STORAGE_KEY, TABLES };
  root.AnyenLocalBackup = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;

  if (typeof document === 'undefined') return;
  const byId = id => document.getElementById(id);
  const result = byId('result');
  const backupButton = byId('backup-button');
  const verifyButton = byId('verify-button');

  function show(message, type) {
    result.textContent = message;
    result.className = type || '';
  }

  function formatReport(validation) {
    const counts = TABLES.map(table => `${table}: ${validation.counts[table] || 0}`).join('\n');
    const warnings = validation.warnings.length
      ? `\n\nCảnh báo:\n- ${validation.warnings.join('\n- ')}`
      : '';
    const preflight = validation.preflight
      ? `\n\nSQL preflight tĩnh: ${validation.preflight.ready ? 'chưa thấy blocker dữ liệu' : `${validation.preflight.blockers.length} blocker`}` +
        (validation.preflight.blockers.length ? `\n- ${validation.preflight.blockers.join('\n- ')}` : '') +
        (validation.preflight.warnings.length ? `\nCảnh báo:\n- ${validation.preflight.warnings.join('\n- ')}` : '')
      : '\n\nSQL preflight chưa chạy do snapshot có lỗi cấu trúc.';
    return `Đã kiểm tra ${TABLES.length} bảng.\n${counts}${warnings}${preflight}`;
  }

  backupButton.addEventListener('click', async () => {
    backupButton.disabled = true;
    try {
      const passphrase = byId('backup-password').value;
      if (passphrase !== byId('backup-password-confirm').value) throw new Error('Hai mật khẩu không khớp.');
      const raw = root.localStorage.getItem(STORAGE_KEY);
      if (raw === null) throw new Error('Không tìm thấy dữ liệu An Yên tại origin này.');
      let data;
      try { data = JSON.parse(raw); } catch (error) { throw new Error('Dữ liệu localStorage không phải JSON hợp lệ.'); }
      const validation = validateSnapshot(data);
      if (!validation.valid) throw new Error(`Dữ liệu chưa đạt kiểm tra:\n${validation.errors.join('\n')}`);
      const envelope = await encryptBackup(data, passphrase);
      const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `anyen-local-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      show(`Đã tạo bản sao lưu mã hóa.\n${formatReport(validation)}\n\nHãy giữ riêng mật khẩu để có thể kiểm tra/khôi phục sau này.`, 'success');
    } catch (error) {
      show(error.message || 'Không thể tạo bản sao lưu.', 'error');
    } finally {
      backupButton.disabled = false;
    }
  });

  verifyButton.addEventListener('click', async () => {
    verifyButton.disabled = true;
    try {
      const file = byId('backup-file').files[0];
      if (!file) throw new Error('Hãy chọn một tệp sao lưu.');
      if (file.size > MAX_BACKUP_BYTES * 2) throw new Error('Tệp vượt quá giới hạn kiểm tra.');
      let envelope;
      try { envelope = JSON.parse(await file.text()); } catch (error) { throw new Error('Tệp không phải JSON hợp lệ.'); }
      const { validation } = await decryptBackup(envelope, byId('verify-password').value);
      show(`Bản sao lưu hợp lệ.\n${formatReport(validation)}`, 'success');
    } catch (error) {
      show(error.message || 'Không thể kiểm tra bản sao lưu.', 'error');
    } finally {
      verifyButton.disabled = false;
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : window);
