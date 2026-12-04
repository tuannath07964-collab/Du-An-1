    function openEntityModal(tableName, recordId) {
      const isEdit = recordId !== null;
      if (needsOwnerConfirmation(tableName) && !ownerCredential()) {
        AnyenUI.showToast('Chủ quán cần thiết lập mật khẩu xác nhận ở mục Nhân sự.', 'warn');
        document.querySelector('#owner-setup input')?.focus();
        return;
      }
      if (isEdit && !AnyenDB.canUpdateInTable(tableName)) {
        AnyenUI.showToast('Bạn không có quyền chỉnh sửa bảng này.', 'error');
        return;
      }
      if (!isEdit && !AnyenDB.canCreateInTable(tableName)) {
        AnyenUI.showToast('Bạn không có quyền thêm mới trong bảng này.', 'error');
        return;
      }

      modalTableName = tableName;
      modalRecordId = recordId;
      const store = AnyenDB.getDB();
      const entity = AnyenDB.getEntity(tableName);
      const existing = isEdit ? (store[tableName] || []).find(function (r) { return Number(r.id) === Number(recordId); }) : null;

      document.getElementById('form-modal-title').textContent = isEdit
        ? `Cập nhật ${entity.label}`
        : `Thêm ${entity.label} mới`;

      const editableFields = entity.fields.filter(function (f) {
        return !f.auto && !f.autoTimestamp && !f.autoCalc;
      });

      document.getElementById('record-form').innerHTML = editableFields.map(function (f) {
        const label = FRIENDLY_FIELD_LABELS[f.col] || f.col;
        const val = existing ? existing[f.col] : '';
        const isPassField = f.col === 'mat_khau_ma_hoa';
        const reqAttr = (f.required && !(isPassField && isEdit)) ? 'required' : '';
        const star = (f.required && !(isPassField && isEdit)) ? '<span class="text-rose-400">*</span>' : '';

        if (f.key === 'FK') {
          let refRows = store[f.refTable] || [];
          if (tableName === 'TAI_KHOAN' && f.col === 'vai_tro_id') {
            refRows = refRows.filter(role => ['STAFF','ADMIN'].includes(AnyenDB.getRoleGroup(role.ten_vai_tro)));
          }
          if (tableName === 'NHAN_VIEN' && f.col === 'tai_khoan_id') refRows = refRows.filter(isInternalAccount);
          const opts = refRows.map(function (r) {
            return `<option value="${r.id}" ${Number(val) === Number(r.id) ? 'selected' : ''}>${AnyenDB.escapeHtml(r[f.refLabel] ?? r.id)}</option>`;
          }).join('');
          const nullOpt = f.nullable ? `<option value="" ${!val ? 'selected' : ''}>— Không chọn —</option>` : `<option value="" disabled ${!val ? 'selected' : ''}>— Chọn ${label} —</option>`;
          return `
            <div class="space-y-1">
              <label for="entity-${f.col}" class="block font-medium text-[#f4d9a0]">${label} ${star}</label>
              <select id="entity-${f.col}" name="${f.col}" ${reqAttr} class="ay-select text-xs">${nullOpt}${opts}</select>
            </div>
          `;
        }

        if (Array.isArray(f.options)) {
          return `
            <div class="space-y-1">
              <label for="entity-${f.col}" class="block font-medium text-[#f4d9a0]">${label} ${star}</label>
              <select id="entity-${f.col}" name="${f.col}" ${reqAttr} class="ay-select text-xs">
                ${f.options.map(function (o) { return `<option value="${AnyenDB.escapeHtml(o)}" ${String(val || f.options[0]) === o ? 'selected' : ''}>${AnyenDB.escapeHtml(o)}</option>`; }).join('')}
              </select>
            </div>
          `;
        }

        if (f.type === 'boolean') {
          const checked = isEdit ? Boolean(val) : true;
          return `
            <label class="flex items-center gap-2.5 pt-1 cursor-pointer">
              <input type="checkbox" id="entity-${f.col}" name="${f.col}" ${checked ? 'checked' : ''} class="w-4 h-4 accent-[#88f9c0]" />
              <span class="font-medium text-[#f4d9a0]">${label}</span>
            </label>
          `;
        }

        if (f.type === 'date' || f.type === 'time') {
          const v = f.type === 'date'
            ? (val || (f.required ? AnyenDB.formatDate(new Date()) : ''))
            : (val ? String(val).slice(0, 5) : (f.required ? '18:30' : ''));
          return `
            <div class="space-y-1">
              <label for="entity-${f.col}" class="block font-medium text-[#f4d9a0]">${label} ${star}</label>
              <input type="${f.type}" ${f.type === 'time' ? 'step="1"' : ''} id="entity-${f.col}" name="${f.col}" value="${AnyenDB.escapeHtml(String(v))}" ${reqAttr} class="ay-input text-xs" />
            </div>
          `;
        }

        if (f.type === 'int' || f.type === 'decimal') {
          const defVal = val !== null && val !== undefined && val !== '' ? val : (f.required ? '' : '0');
          let minAttr = '';
          if (['so_luong', 'suc_chua', 'so_nguoi'].includes(f.col)) minAttr = 'min="1"';
          else if (['gia', 'diem_tich_luy', 'tong_tien_goc', 'tien_giam', 'tong_thanh_toan'].includes(f.col)) minAttr = 'min="0"';
          return `
            <div class="space-y-1">
              <label for="entity-${f.col}" class="block font-medium text-[#f4d9a0]">${label} ${star}</label>
              <input type="number" step="${f.type === 'decimal' ? 'any' : '1'}" ${minAttr} id="entity-${f.col}" name="${f.col}" value="${AnyenDB.escapeHtml(String(defVal))}" ${reqAttr} class="ay-input text-xs" />
            </div>
          `;
        }

        if (isPassField) {
          return `
            <div class="space-y-1">
              <label for="entity-${f.col}" class="block font-medium text-[#f4d9a0]">${label} ${star}</label>
              <input type="password" id="entity-${f.col}" name="${f.col}" value="" placeholder="${isEdit ? 'Để trống nếu giữ mật khẩu cũ' : 'Nhập mật khẩu (tối thiểu 4 ký tự)'}" ${reqAttr} class="ay-input text-xs" />
            </div>
          `;
        }

        return `
          <div class="space-y-1">
            <label for="entity-${f.col}" class="block font-medium text-[#f4d9a0]">${label} ${star}</label>
            <input type="text" id="entity-${f.col}" name="${f.col}" value="${AnyenDB.escapeHtml(String(val ?? ''))}" ${reqAttr} class="ay-input text-xs" />
          </div>
        `;
      }).join('');

      if (needsOwnerConfirmation(tableName)) {
        document.getElementById('record-form').insertAdjacentHTML('beforeend',
          '<label class="block space-y-1">Mật khẩu xác nhận của chủ quán<input type="password" required autocomplete="off" name="owner_secret" class="ay-input"></label>');
      }
      const m = document.getElementById('form-modal');
      m.classList.remove('hidden');
      m.classList.add('flex');
    }

    function closeFormModal() {
      const m = document.getElementById('form-modal');
      m.classList.add('hidden');
      m.classList.remove('flex');
      document.getElementById('record-form').replaceChildren();
      modalRecordId = null;
    }

    async function handleEntityFormSubmit(event) {
      event.preventDefault();
      const form = event.target;
      if (form.dataset.pending) return;
      form.dataset.pending = '1';
      const table = modalTableName, record = modalRecordId;
      const fields = new FormData(form);
      try { await AnyenDB.withWriteLock(async () => {
        if (modalTableName !== table || modalRecordId !== record || document.getElementById('form-modal').classList.contains('hidden')) return;
        const store = AnyenDB.getDB();
        const ctx = AnyenDB.getSessionContext();
        const entity = AnyenDB.getEntity(modalTableName);
        const isEdit = modalRecordId !== null;
        if (isEdit && !AnyenDB.canUpdateInTable(modalTableName)) {
          AnyenUI.showToast('Bạn không có quyền cập nhật bảng này.', 'error');
          return;
        }
        if (!isEdit && !AnyenDB.canCreateInTable(modalTableName)) {
          AnyenUI.showToast('Bạn không có quyền thêm mới trong bảng này.', 'error');
          return;
        }

        const fd = fields;
        if (needsOwnerConfirmation(table)) {
          const verified = ctx.roleGroup === 'ADMIN' && await verifyOwner(fd.get('owner_secret'), ctx.account.id);
          if (form.elements.owner_secret) form.elements.owner_secret.value = '';
          if (!verified) { AnyenUI.showToast('Mật khẩu xác nhận của chủ quán chưa đúng.', 'error'); return; }
          if (modalTableName !== table || modalRecordId !== record || document.getElementById('form-modal').classList.contains('hidden')) return;
        }
        const now = AnyenDB.formatDatetime(new Date());
        const rows = store[modalTableName];

        const payload = {};
        for (const f of entity.fields) {
          if (f.auto || f.autoTimestamp || f.autoCalc) continue;
          if (f.type === 'boolean') {
            payload[f.col] = fd.get(f.col) !== null;
          } else if (f.key === 'FK') {
            const raw = fd.get(f.col);
            payload[f.col] = (raw === null || raw === '') ? null : Number(raw);
          } else if (f.type === 'int') {
            const raw = fd.get(f.col);
            if (raw === null || raw === '') {
              payload[f.col] = f.required ? 0 : null;
            } else {
              const num = Number(raw);
              if (!Number.isInteger(num)) {
                AnyenUI.showToast(`${FRIENDLY_FIELD_LABELS[f.col] || f.col} phải là số nguyên.`, 'error');
                return;
              }
              payload[f.col] = num;
            }
          } else if (f.type === 'decimal') {
            const raw = fd.get(f.col);
            const num = (raw === null || raw === '') ? 0 : Number(raw);
            if (!isFinite(num)) {
              AnyenUI.showToast(`${FRIENDLY_FIELD_LABELS[f.col] || f.col} phải là số hợp lệ.`, 'error');
              return;
            }
            payload[f.col] = num;
          } else if (f.type === 'time') {
            payload[f.col] = AnyenDB.normalizeTime(fd.get(f.col) || '');
          } else if (f.col === 'mat_khau_ma_hoa') {
            const raw = fd.get(f.col);
            payload[f.col] = raw !== null ? String(raw) : '';
          } else {
            const raw = fd.get(f.col);
            payload[f.col] = raw !== null ? String(raw).trim() : '';
          }
        }

        for (const f of entity.fields) {
          if (f.type === 'date' && payload[f.col] && !AnyenFormatters.isValidDateStr(payload[f.col]) ||
              f.type === 'time' && payload[f.col] && !AnyenFormatters.isValidTimeStr(payload[f.col])) {
            AnyenUI.showToast('Ngày hoặc giờ không hợp lệ.', 'error'); return;
          }
          if (f.key === 'FK' && (payload[f.col] !== null || f.required) && !(store[f.refTable] || []).some(row => Number(row.id) === payload[f.col])) {
            AnyenUI.showToast('Bản ghi liên kết không tồn tại.', 'error'); return;
          }
          if (f.col === 'tai_khoan_id' && payload[f.col] != null && rows.some(row => Number(row.id) !== Number(modalRecordId) && Number(row.tai_khoan_id) === payload[f.col])) {
            AnyenUI.showToast('Tài khoản đã có hồ sơ liên kết.', 'error'); return;
          }
          if (f.key === 'UK') {
            const dup = rows.find(function (r) {
              return String(r[f.col]).toLowerCase() === String(payload[f.col]).toLowerCase() &&
                Number(r.id) !== Number(modalRecordId);
            });
            if (dup) {
              AnyenUI.showToast(`"${payload[f.col]}" đã tồn tại, vui lòng nhập giá trị khác.`, 'error');
              return;
            }
          }
        }

        if (table === 'NHAN_VIEN' && payload.tai_khoan_id != null &&
            !store.TAI_KHOAN.some(a => Number(a.id) === payload.tai_khoan_id && isInternalAccount(a))) {
          AnyenUI.showToast('Hãy liên kết hồ sơ với tài khoản nội bộ.', 'error'); return;
        }
        // Field & business validations
        if (modalTableName === 'TAI_KHOAN') {
          const role = store.VAI_TRO.find(row => Number(row.id) === payload.vai_tro_id);
          const group = AnyenDB.getRoleGroup(role?.ten_vai_tro);
          const original = rows.find(row => Number(row.id) === Number(record));
          if (!['ADMIN','STAFF'].includes(group) || (isEdit && (!original || !isInternalAccount(original)))) {
            AnyenUI.showToast('Chỉ quản lý tài khoản nội bộ tại mục Nhân sự.', 'error'); return;
          }
          if (Number(record) === Number(ctx.account.id) && group !== 'ADMIN') {
            AnyenUI.showToast('Không thể tự hạ quyền quản trị đang sử dụng.', 'error'); return;
          }
          if (!AnyenDB.isValidEmail(payload.email)) {
            AnyenUI.showToast('Email đăng nhập không đúng định dạng.', 'error');
            return;
          }
          if (isEdit && ctx.account && Number(ctx.account.id) === Number(modalRecordId) && !payload.dang_hoat_dong) {
            AnyenUI.showToast('Không thể tự khóa tài khoản đang đăng nhập.', 'error');
            return;
          }
          if (payload.mat_khau_ma_hoa) {
            if (payload.mat_khau_ma_hoa.length < 4) { AnyenUI.showToast('Mật khẩu cần tối thiểu 4 ký tự.', 'error'); return; }
            try { payload.mat_khau_ma_hoa = await AnyenCredentials.hash(payload.mat_khau_ma_hoa); }
            catch { AnyenUI.showToast('Trình duyệt chưa thể bảo vệ mật khẩu.', 'error'); return; }
            if (store !== AnyenDB.getDB() || ctx.account?.id !== AnyenDB.getCurrentAccountId()) return;
          }
          if (isEdit && !payload.mat_khau_ma_hoa) {
            const existingAcc = rows.find(function (r) { return Number(r.id) === Number(modalRecordId); });
            if (existingAcc) payload.mat_khau_ma_hoa = existingAcc.mat_khau_ma_hoa;
          }
          if (!payload.mat_khau_ma_hoa || payload.mat_khau_ma_hoa.length < 4) {
            AnyenUI.showToast('Mật khẩu cần tối thiểu 4 ký tự.', 'error');
            return;
          }
        }

        if ((modalTableName === 'NHAN_VIEN' || modalTableName === 'KHACH_HANG') && payload.so_dien_thoai && !AnyenDB.isValidPhone(payload.so_dien_thoai)) {
          AnyenUI.showToast('Số điện thoại không hợp lệ (ví dụ: 0901 234 567).', 'error');
          return;
        }
        if (modalTableName === 'KHACH_HANG' && Number(payload.diem_tich_luy) < 0) {
          AnyenUI.showToast('Điểm tích lũy không được âm.', 'error');
          return;
        }
        if (modalTableName === 'MON_AN' && Number(payload.gia) < 0) {
          AnyenUI.showToast('Đơn giá món ăn không được âm.', 'error');
          return;
        }
        if (modalTableName === 'BAN' && Number(payload.suc_chua) < 1) {
          AnyenUI.showToast('Sức chứa bàn phải từ 1 khách trở lên.', 'error');
          return;
        }
        if (modalTableName === 'CHI_TIET_HOA_DON') {
          if (!Number.isInteger(payload.so_luong) || payload.so_luong < 1) {
            AnyenUI.showToast('Số lượng món phải là số nguyên từ 1 trở lên.', 'error');
            return;
          }
          const monCheck = (store.MON_AN || []).find(function (m) { return Number(m.id) === Number(payload.mon_an_id); });
          if (!monCheck) {
            AnyenUI.showToast('Không tìm thấy món ăn đã chọn.', 'error');
            return;
          }
        }

        if (isEdit) {
          const idx = rows.findIndex(function (r) { return Number(r.id) === Number(modalRecordId); });
          if (idx === -1) {
            AnyenUI.showToast('Không tìm thấy bản ghi để cập nhật.', 'error');
            return;
          }
          const oldRow = rows[idx];
          if (modalTableName === 'HOA_DON' && !AnyenDB.isOpenInvoice(oldRow.id)) {
            AnyenUI.showToast('Hóa đơn đã chốt, không thể chỉnh sửa.', 'error');
            return;
          }
          if (modalTableName === 'CHI_TIET_HOA_DON') {
            if (!AnyenDB.isOpenInvoice(oldRow.hoa_don_id) || !AnyenDB.isOpenInvoice(payload.hoa_don_id)) {
              AnyenUI.showToast('Chỉ được chỉnh sửa món trên hóa đơn đang mở.', 'error');
              return;
            }
            const mon = (store.MON_AN || []).find(function (m) { return Number(m.id) === Number(payload.mon_an_id); });
            const sameDish = Number(oldRow.mon_an_id) === payload.mon_an_id;
            if (!mon.con_phuc_vu && (!sameDish || payload.so_luong > oldRow.so_luong || payload.hoa_don_id !== oldRow.hoa_don_id)) {
              AnyenUI.showToast('Món đã ngừng phục vụ.', 'error'); return;
            }
            if (rows.some(row => row.id !== oldRow.id && row.hoa_don_id === payload.hoa_don_id && row.mon_an_id === payload.mon_an_id)) {
              AnyenUI.showToast('Món đã có trong hóa đơn. Hãy sửa số lượng ở dòng hiện có.', 'error'); return;
            }
            const dg = sameDish ? Number(oldRow.don_gia) : Number(mon.gia);
            rows[idx] = Object.assign({}, oldRow, payload, { don_gia: dg, thanh_tien: dg * payload.so_luong });
            AnyenDB.recalculateHoaDonTotals(rows[idx].hoa_don_id, now, false);
            if (Number(oldRow.hoa_don_id) !== Number(rows[idx].hoa_don_id)) {
              AnyenDB.recalculateHoaDonTotals(oldRow.hoa_don_id, now, false);
            }
          } else if (modalTableName === 'HOA_DON') {
            const targetBan = AnyenDB.getBookableTables().find(function (b) { return Number(b.id) === Number(payload.ban_id); });
            if (!targetBan || targetBan.trang_thai === 'Bảo trì') {
              AnyenUI.showToast('Bàn đã chọn không tồn tại hoặc đang bảo trì.', 'error');
              return;
            }
            if (!Number.isInteger(payload.so_nguoi) || payload.so_nguoi < 1) {
              AnyenUI.showToast('Số khách phải là số nguyên từ 1 trở lên.', 'error');
              return;
            }
            if (Number(targetBan.suc_chua) < payload.so_nguoi) {
              AnyenUI.showToast(`Bàn ${targetBan.so_ban} chỉ có ${targetBan.suc_chua} chỗ, không đủ cho ${payload.so_nguoi} khách.`, 'error');
              return;
            }
            const clash = AnyenDB.findTableConflict(targetBan.id, payload.ngay_dat, payload.gio_den, oldRow.id);
            if (clash && !['Đã thanh toán', 'Đã hủy'].includes(payload.trang_thai)) {
              AnyenUI.showToast(`Bàn ${targetBan.so_ban} đã trùng giờ với đơn #${clash.id} (${String(clash.gio_den).slice(0, 5)}).`, 'error');
              return;
            }
            const cleanVoucher = String(payload.ma_voucher || '').trim().toUpperCase();
            if (cleanVoucher !== (oldRow.ma_voucher || '') || (cleanVoucher && Number(oldRow.khach_hang_id) !== payload.khach_hang_id)) {
              AnyenUI.showToast('Hãy quản lý ưu đãi trong phiếu thanh toán của đúng hội viên.', 'error');
              return;
            }
            for (const field of ['tong_tien_goc','tien_giam','tong_thanh_toan','ngay_thanh_toan','ngay_xac_nhan']) delete payload[field];
            const oldSt = oldRow.trang_thai;
            const oldBanId = oldRow.ban_id;
            rows[idx] = Object.assign({}, oldRow, payload, { ma_voucher: cleanVoucher, ngay_cap_nhat: now });
            if (oldSt !== payload.trang_thai) {
              rows[idx].trang_thai = oldSt;
              const stRes = AnyenDB.transitionInvoiceStatus(oldRow.id, payload.trang_thai, { phuong_thuc: payload.phuong_thuc });
              if (!stRes.ok) {
                rows[idx] = oldRow;
                AnyenUI.showToast(stRes.error, 'error');
                return;
              }
            }
            AnyenDB.recalculateHoaDonTotals(oldRow.id, now, false);
            if (Number(oldBanId) !== Number(payload.ban_id)) {
              AnyenDB.syncTableStatusFromInvoices(oldBanId, null, now);
            }
            AnyenDB.syncTableStatusFromInvoices(payload.ban_id, null, now);
          } else {
            const updated = Object.assign({}, oldRow, payload);
            if (entity.fields.some(function (f) { return f.col === 'ngay_cap_nhat'; })) updated.ngay_cap_nhat = now;
            rows[idx] = updated;
            if (modalTableName === 'BAN') AnyenDB.syncTableStatusFromInvoices(updated.id, null, now);
          }

        } else {
          if (modalTableName === 'HOA_DON') {
            const res = AnyenDB.createReservation({
              khach_hang_id: payload.khach_hang_id,
              ban_id: payload.ban_id,
              ngay_dat: payload.ngay_dat,
              gio_den: payload.gio_den,
              so_nguoi: payload.so_nguoi,
              ghi_chu: payload.ghi_chu,
              ma_voucher: payload.ma_voucher,
              phuong_thuc: payload.phuong_thuc,
              trang_thai: payload.trang_thai
            });
            if (!res.ok) {
              AnyenUI.showToast(res.error, 'error');
              return;
            }
            AnyenUI.showToast(`Đã thêm ${entity.label} #${res.hoaDon.id}`);
            closeFormModal();
            refreshAllActiveViews();
            return;
          }

          const newId = AnyenDB.getNextId(modalTableName);
          if (modalTableName === 'CHI_TIET_HOA_DON') {
            const res = AnyenDB.addOrUpdateOrderItem(payload.hoa_don_id, payload.mon_an_id, payload.so_luong);
            if (!res.ok) {
              AnyenUI.showToast(res.error, 'error');
              return;
            }
          } else {
            const rec = Object.assign({ id: newId }, payload);
            if (modalTableName === 'TAI_KHOAN') rec.is_seed = false;
            if (entity.fields.some(function (f) { return f.col === 'ngay_tao'; })) rec.ngay_tao = now;
            if (entity.fields.some(function (f) { return f.col === 'ngay_cap_nhat'; })) rec.ngay_cap_nhat = now;
            if (entity.fields.some(function (f) { return f.col === 'thoi_gian'; })) rec.thoi_gian = now;
            rows.push(rec);
          }

        }

        if (isEdit || modalTableName !== 'CHI_TIET_HOA_DON') AnyenDB.saveDB();
        AnyenUI.showToast(isEdit ? "Đã cập nhật " + entity.label : "Đã thêm " + entity.label);
        closeFormModal();
        refreshAllActiveViews();
      }); } finally { delete form.dataset.pending; }
    }
