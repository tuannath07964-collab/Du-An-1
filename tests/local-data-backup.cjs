'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const backup = require('../tools/local-data-backup.js');

function emptySnapshot() {
  return Object.fromEntries(backup.TABLES.map(table => [table, []]));
}

async function main() {
  const seedContext = {
    window: {
      AnyenFormatters: {
        formatDate: date => date.toISOString().slice(0, 10),
        formatDatetime: date => date.toISOString()
      }
    }
  };
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, '..', 'frontend', 'src', 'js', 'data', 'seed.js'), 'utf8'),
    seedContext
  );
  const projectSeed = seedContext.window.AnyenSeed();
  const seedReport = backup.validateSnapshot(projectSeed);
  assert.equal(seedReport.valid, true, seedReport.errors.join('\n'));
  assert.ok(seedReport.preflight.blockers.some(message => message.includes('thông tin xác thực mẫu/cũ')));
  const legacyLookup = structuredClone(projectSeed);
  for (const invoice of legacyLookup.HOA_DON) {
    invoice.ma_dat_ban = `AY-${invoice.id}`;
    invoice.ma_cu = String(invoice.id);
  }
  const legacyLookupReport = backup.validateSnapshot(legacyLookup);
  assert.equal(legacyLookupReport.preflight.blockers.some(message => message.includes('ma_cu')), false);
  assert.ok(legacyLookupReport.preflight.warnings.some(message => message.includes('Flyway V4')));

  const valid = emptySnapshot();
  valid.VAI_TRO.push({ id: 1, ten_vai_tro: 'Khách hàng' });
  valid.TAI_KHOAN.push({ id: 1, vai_tro_id: 1, email: 'customer@example.test', mat_khau_ma_hoa: 'encoded' });
  valid.KHACH_HANG.push({ id: 1, tai_khoan_id: 1, ho_ten: 'Khách thử' });
  valid.KHU_VUC.push({ id: 1, ten_khu_vuc: 'Trong nhà' });
  valid.BAN.push({ id: 1, khu_vuc_id: 1 });
  valid.DANH_MUC.push({ id: 1, ten_danh_muc: 'Món chính' });
  valid.MON_AN.push({ id: 1, danh_muc_id: 1 });
  valid.HOA_DON.push({ id: 1, khach_hang_id: 1, ban_id: 1 });
  valid.CHI_TIET_HOA_DON.push({ id: 1, hoa_don_id: 1, mon_an_id: 1 });
  valid.LICH_SU_HOA_DON.push({ id: 1, hoa_don_id: 1, nguoi_thuc_hien_id: null });

  const report = backup.validateSnapshot(valid);
  assert.equal(report.valid, true);
  assert.equal(report.counts.HOA_DON, 1);
  assert.ok(report.preflight.blockers.some(message => message.includes('thông tin xác thực mẫu/cũ')));

  const compatibleCredentials = emptySnapshot();
  compatibleCredentials.VAI_TRO.push({ id: 1, ten_vai_tro: 'Khách hàng' });
  compatibleCredentials.TAI_KHOAN.push({
    id: 1,
    vai_tro_id: 1,
    email: 'member@example.test',
    mat_khau_ma_hoa: `pbkdf2-sha256$600000$${'a'.repeat(32)}$${'b'.repeat(64)}`
  });
  const credentialReport = backup.validateSnapshot(compatibleCredentials);
  assert.equal(credentialReport.preflight.ready, true);
  assert.ok(credentialReport.preflight.warnings.some(message => message.includes('chưa kết nối')));
  assert.match(report.warnings.join(' '), /thông tin xác thực/);

  const missingTable = { ...valid };
  delete missingTable.BAN;
  assert.equal(backup.validateSnapshot(missingTable).valid, false);

  const brokenForeignKey = structuredClone(valid);
  brokenForeignKey.HOA_DON[0].ban_id = 88;
  assert.match(backup.validateSnapshot(brokenForeignKey).errors.join(' '), /ban_id/);

  const duplicateId = structuredClone(valid);
  duplicateId.KHU_VUC.push({ id: 1, ten_khu_vuc: 'Trùng' });
  assert.match(backup.validateSnapshot(duplicateId).errors.join(' '), /id 1 bị trùng/);

  const envelope = await backup.encryptBackup(valid, 'a long test passphrase');
  const decrypted = await backup.decryptBackup(envelope, 'a long test passphrase');
  assert.deepEqual(decrypted.data, valid);
  await assert.rejects(
    backup.decryptBackup(envelope, 'wrong passphrase'),
    /sai mật khẩu hoặc tệp đã bị hỏng/
  );
  console.log('local-data-backup: validation and encrypted round-trip passed');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
