    const ownerKey = 'anyen.ownerConfirmation.v1';

    function ownerCredential() {
      try { return localStorage.getItem(ownerKey); }
      catch { return null; }
    }

    function isInternalAccount(account) {
      const role = AnyenDB.getRoleForAccount(account);
      return ['ADMIN','STAFF'].includes(AnyenDB.getRoleGroup(role?.ten_vai_tro));
    }

    document.getElementById('owner-setup').addEventListener('submit', async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const secret = form.elements.secret.value;
      if (secret.trim().length < 8 || secret !== form.elements.repeat.value) {
        AnyenUI.showToast('Nhập lại cùng một mật khẩu, ít nhất 8 ký tự.', 'warn');
        return;
      }
      const actor = AnyenDB.getSessionContext();
      if (actor.roleGroup !== 'ADMIN') return;
      try {
        await AnyenDB.withWriteLock(async () => {
          if (ownerCredential()) return;
          const hash = await AnyenCredentials.hash(secret);
          const current = AnyenDB.getSessionContext();
          if (current.roleGroup !== 'ADMIN' || current.account.id !== actor.account.id || ownerCredential()) return;
          localStorage.setItem(ownerKey, hash);
          form.reset();
          renderStaffView();
          AnyenUI.showToast('Đã thiết lập mật khẩu xác nhận của chủ quán.');
        });
      } catch { AnyenUI.showToast('Chưa lưu được mật khẩu xác nhận trên trình duyệt này.', 'error'); }
    });

    function needsOwnerConfirmation(table) {
      return ['NHAN_VIEN','TAI_KHOAN','VAI_TRO'].includes(table);
    }

    async function verifyOwner(secret, actorId) {
      const saved = ownerCredential();
      if (!saved || !AnyenCredentials.encoded(saved) || !secret) return false;
      if (!await AnyenCredentials.verify(secret, saved)) return false;
      const current = AnyenDB.getSessionContext();
      return saved === ownerCredential() && current.roleGroup === 'ADMIN' && current.account.id === actorId;
    }

    function renderStaffView() {
      if (AnyenDB.getSessionContext().roleGroup !== "ADMIN") return;
      document.getElementById("owner-setup").classList.toggle("hidden", Boolean(ownerCredential()));
      const store = AnyenDB.getDB();
      const staff = store.NHAN_VIEN || [];
      const accounts = store.TAI_KHOAN.filter(isInternalAccount);

      document.getElementById('staff-members-grid').innerHTML = staff.map(function (nv) {
        const acc = accounts.find(function (a) { return Number(a.id) === Number(nv.tai_khoan_id); });
        const role = acc ? AnyenDB.getRoleForAccount(acc) : null;
        return `
          <div class="ay-card rounded-2xl p-4 space-y-3">
            <div class="flex items-start justify-between gap-2">
              <div>
                <h3 class="ay-serif text-lg text-[#f4efe5]">${AnyenDB.escapeHtml(nv.ho_ten)}</h3>
                <div class="text-xs text-[#88f9c0]">${AnyenDB.escapeHtml(nv.chuc_vu || 'Nhân viên')}</div>
              </div>
              ${role ? AnyenUI.getRoleBadge(role.ten_vai_tro) : ''}
            </div>
            <div class="text-xs text-[#98a59b] space-y-1">
              <div>Email: ${acc ? AnyenDB.escapeHtml(acc.email) : '—'}</div>
              <div>SĐT: ${AnyenDB.escapeHtml(nv.so_dien_thoai || '—')} · Vào làm: ${AnyenDB.escapeHtml(nv.ngay_vao_lam || '—')}</div>
            </div>
            <button type="button" onclick="openEntityModal('NHAN_VIEN', ${nv.id})" class="ay-btn-ghost w-full py-1.5 text-xs">Chỉnh sửa hồ sơ</button>
          </div>
        `;
      }).join('');

      document.getElementById('accounts-table-wrap').innerHTML = `
        <table class="w-full text-left border-collapse text-xs">
          <thead class="text-[#f4d9a0] border-b border-white/10">
            <tr>
              <th class="py-2.5 px-3">Email</th>
              <th class="py-2.5 px-3">Vai trò</th>
              <th class="py-2.5 px-3">Trạng thái</th>
              <th class="py-2.5 px-3">Đăng nhập gần nhất</th>
              <th class="py-2.5 px-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/5">
            ${accounts.map(function (a) {
              const r = AnyenDB.getRoleForAccount(a);
              const active = Boolean(a.dang_hoat_dong);
              return `
                <tr>
                  <td class="py-2.5 px-3 font-medium text-[#f4efe5]">${AnyenDB.escapeHtml(a.email)}</td>
                  <td class="py-2.5 px-3">${r ? AnyenUI.getRoleBadge(r.ten_vai_tro) : ''}</td>
                  <td class="py-2.5 px-3">${active ? '<span class="ay-badge ay-badge-emerald">Hoạt động</span>' : '<span class="ay-badge ay-badge-rose">Đang khóa</span>'}</td>
                  <td class="py-2.5 px-3 text-[#98a59b]">${AnyenDB.escapeHtml(a.lan_dang_nhap_cuoi || '—')}</td>
                  <td class="py-2.5 px-3 text-right space-x-1.5">
                    <button type="button" onclick="openEntityModal('TAI_KHOAN', ${a.id})" class="ay-btn-ghost px-2.5 py-1 text-[11px]">Quản lý quyền truy cập</button>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      `;
    }
