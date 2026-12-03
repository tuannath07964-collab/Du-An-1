    function getRegisteredCustomers(store) {
      return store.TAI_KHOAN.filter(acc => {
        const role = AnyenDB.getRoleForAccount(acc);
        return !AnyenDB.isSeedAccount(acc.id) && role && AnyenDB.getRoleGroup(role.ten_vai_tro) === 'CUSTOMER';
      });
    }

    function renderRegisteredAccounts() {
      if (AnyenDB.getSessionContext().roleGroup !== 'ADMIN') return;
      const store = AnyenDB.getDB();
      const sec = document.getElementById('registered-accounts-section');
      const list = document.getElementById('registered-accounts-list');
      const customAccs = getRegisteredCustomers(store);
      if (!customAccs.length) {
        sec.classList.add('hidden');
        return;
      }
      sec.classList.remove('hidden');
      list.innerHTML = customAccs.map(function (acc) {
        const kh = (store.KHACH_HANG || []).find(function (k) { return Number(k.tai_khoan_id) === Number(acc.id); });
        return `
          <div class="rounded-xl border border-[#88f9c0]/25 bg-[#1b2b20] p-3 flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="text-xs font-semibold text-[#f4efe5] truncate">${AnyenDB.escapeHtml(kh ? kh.ho_ten : acc.email)} <span class="text-[#88f9c0]">(ID #${AnyenDB.escapeHtml(acc.id)})</span></div>
              <div class="text-[11px] text-[#98a59b] truncate">${AnyenDB.escapeHtml(acc.email)}${kh && kh.so_dien_thoai ? ' · ' + AnyenDB.escapeHtml(kh.so_dien_thoai) : ''}</div>
            </div>
          </div>
        `;
      }).join('');
    }

    function copyRegisteredSql() {
      if (AnyenDB.getSessionContext().roleGroup !== 'ADMIN') return;
      const store = AnyenDB.getDB();
      const customAccs = getRegisteredCustomers(store);
      if (!customAccs.length) return;
      const escSql = function (v) { return String(v || '').replace(/'/g, "''"); };
      if (customAccs.some(acc => !window.AnyenCredentials.encoded(acc.mat_khau_ma_hoa))) {
        AnyenUI.showToast('Hội viên cũ cần đăng nhập để nâng cấp mật khẩu trước khi xuất.', 'warn');
        return;
      }
      const profiles = new Map(store.KHACH_HANG.map(profile => [Number(profile.tai_khoan_id), profile]));
      const validInt = (value, minimum) => /^\d+$/.test(String(value)) && Number.isSafeInteger(Number(value)) && Number(value) >= minimum;
      for (const account of customAccs) {
        const profile = profiles.get(Number(account.id));
        if (!validInt(account.id, 1) || !validInt(account.vai_tro_id, 1) ||
            (profile && (!validInt(profile.id, 1) || !validInt(profile.diem_tich_luy ?? 0, 0)))) {
          AnyenUI.showToast('Kiểm tra ID và điểm của hội viên trước khi xuất.', 'warn');
          return;
        }
      }
      const lines = customAccs.map(function (acc) {
        const kh = profiles.get(Number(acc.id));
        const s1 = `INSERT INTO TAI_KHOAN (id, vai_tro_id, email, mat_khau_ma_hoa, dang_hoat_dong, ngay_tao) VALUES (${acc.id}, ${acc.vai_tro_id}, N'${escSql(acc.email)}', N'${escSql(acc.mat_khau_ma_hoa)}', ${acc.dang_hoat_dong ? 1 : 0}, '${escSql(acc.ngay_tao)}');`;
        const s2 = kh ? `\nINSERT INTO KHACH_HANG (id, tai_khoan_id, ho_ten, so_dien_thoai, diem_tich_luy, ngay_tao) VALUES (${kh.id}, ${acc.id}, N'${escSql(kh.ho_ten)}', '${escSql(kh.so_dien_thoai)}', ${kh.diem_tich_luy || 0}, '${escSql(kh.ngay_tao)}');` : '';
        return s1 + s2;
      }).join('\n');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(lines).then(function () {
          AnyenUI.showToast('Đã sao chép câu lệnh SQL INSERT vào clipboard!');
        }).catch(function () {
          AnyenUI.showToast('Trình duyệt chưa cho phép sao chép.', 'warn');
        });
      } else {
        AnyenUI.showToast('Hãy mở trang qua localhost hoặc HTTPS để sao chép.', 'warn');
      }
    }

    function renderAdvTabs() {
      renderRegisteredAccounts();
      const allowed = AnyenDB.getAllowedEntitiesForRole();
      if (!allowed.includes(activeAdvTable) && allowed.length) activeAdvTable = allowed[0];
      document.getElementById('adv-entity-tabs').innerHTML = AnyenDB.ENTITIES
        .filter(function (ent) { return allowed.includes(ent.name); })
        .map(function (ent) {
          const isActive = ent.name === activeAdvTable;
          const count = AnyenDB.getVisibleRowsForTable(ent.name).length;
          return `
            <button type="button" onclick="activeAdvTable='${ent.name}'; renderAdvTabs(); renderAdvancedTable();"
                    class="px-3 py-1.5 rounded-xl ay-mono text-xs font-semibold transition cursor-pointer border ${
                      isActive ? 'bg-[#88f9c0] text-[#0b140e] border-[#88f9c0]' : 'bg-black/30 text-[#d2dbd4] border-white/10 hover:border-[#88f9c0]/40'
                    }">
              ${ent.name} (${count})
            </button>
          `;
        }).join('');
    }

    function renderAdvancedTable() {
      const store = AnyenDB.getDB();
      const entity = AnyenDB.getEntity(activeAdvTable);
      if (!entity) return;
      const q = (document.getElementById('adv-search').value || '').toLowerCase().trim();
      let rows = AnyenDB.getVisibleRowsForTable(activeAdvTable);
      if (q) {
        rows = rows.filter(function (r) {
          return entity.fields.some(function (f) { return String(r[f.col] ?? '').toLowerCase().includes(q); });
        });
      }

      const canEdit = AnyenDB.canUpdateInTable(activeAdvTable);
      const canDel = AnyenDB.canDeleteInTable(activeAdvTable);

      document.getElementById('adv-table-badge').textContent = entity.name;
      document.getElementById('adv-row-count').textContent = `${rows.length} bản ghi`;
      document.getElementById('adv-table-desc').textContent = entity.desc;

      document.getElementById('adv-thead').innerHTML = `
        <tr>
          ${entity.fields.map(function (f) { return `<th class="px-3.5 py-2.5 whitespace-nowrap">${f.col}</th>`; }).join('')}
          <th class="px-3.5 py-2.5 whitespace-nowrap text-right">Thao tác</th>
        </tr>
      `;

      const visible = pageOf(rows, 'advanced-pages', activeAdvTable + ':' + q, renderAdvancedTable);
      document.getElementById('adv-tbody').innerHTML = visible.map(function (row) {
        const cells = entity.fields.map(function (f) {
          const val = row[f.col];
          let out = val === null || val === undefined || val === '' ? '<span class="text-[#64748b]">NULL</span>' : AnyenDB.escapeHtml(String(val));
          if (f.key === 'FK' && val !== null && val !== undefined && val !== '') {
            const ref = (store[f.refTable] || []).find(function (x) { return Number(x.id) === Number(val); });
            out = ref ? `${AnyenDB.escapeHtml(val)} <span class="text-[#88f9c0]">[${AnyenDB.escapeHtml(ref[f.refLabel])}]</span>` : AnyenDB.escapeHtml(val);
          } else if (f.type === 'decimal') {
            out = `<span class="text-[#f4d9a0]">${AnyenDB.formatCurrency(val)}</span>`;
          } else if (f.col === 'mat_khau_ma_hoa') {
            out = '<span class="text-[#98a59b]">••••••••</span>';
          }
          return `<td class="px-3.5 py-2.5 whitespace-nowrap">${out}</td>`;
        }).join('');

        return `
          <tr>
            ${cells}
            <td class="px-3.5 py-2.5 whitespace-nowrap text-right space-x-1.5">
              ${canEdit ? `<button type="button" onclick="openEntityModal('${activeAdvTable}', ${row.id})" class="px-2.5 py-1 rounded bg-white/5 hover:bg-white/15 text-[#f4d9a0] text-[11px] cursor-pointer">Sửa</button>` : ''}
              ${canDel ? `<button type="button" onclick="confirmDeleteAdvRecord('${activeAdvTable}', ${row.id})" class="px-2.5 py-1 rounded bg-rose-950/50 hover:bg-rose-900/60 text-rose-300 text-[11px] cursor-pointer">Xóa</button>` : ''}
            </td>
          </tr>
        `;
      }).join('');
    }

    function confirmDeleteAdvRecord(tableName, recordId) {
      if (!AnyenDB.canDeleteInTable(tableName)) {
        AnyenUI.showToast('Bạn không có quyền xóa bản ghi trong bảng này.', 'error');
        return;
      }
      AnyenUI.openConfirmDialog({
        title: `Xóa bản ghi #${recordId} (${tableName})`,
        message: tableName === 'HOA_DON'
          ? 'Xóa hóa đơn cùng lịch sử trạng thái? Hóa đơn còn chi tiết món sẽ được giữ lại.'
          : 'Hệ thống kiểm tra ràng buộc dữ liệu liên kết trước khi xóa. Tiếp tục?',
        okLabel: 'Xóa bản ghi',
        onConfirm: function () {
          const res = AnyenDB.deleteRecord(tableName, recordId);
          if (!res.ok) {
            AnyenUI.showToast(res.error, 'error');
            return;
          }
          AnyenUI.showToast(`Đã xóa #${recordId}`);
          refreshAllActiveViews();
        }
      });
    }

    // =======================================================================
    // FRIENDLY NEW BOOKING MODAL (STAFF)
    // =======================================================================
