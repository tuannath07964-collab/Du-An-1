(function (global) {
  'use strict';

  const api = global.AnYenApiClient;
  const sessionKey = 'anyen.member.session.v1';
  let context = null;

  function memberContext(member) {
    return {
      authenticated: true,
      account: { email: member.email },
      roleName: 'Khách hàng',
      roleGroup: 'CUSTOMER',
      displayName: member.name,
      member
    };
  }

  function token() {
    return sessionStorage.getItem(sessionKey);
  }

  function saveSession(result) {
    try {
      sessionStorage.setItem(sessionKey, result.token);
    } catch (error) {
      api.request('/members/logout', {
        method: 'POST',
        headers: api.writeHeaders({ Authorization: 'Bearer ' + result.token }),
        body: '{}'
      }).catch(() => {});
      throw new Error('Không thể lưu phiên trong tab này. Hãy bật quyền lưu phiên rồi đăng nhập lại.');
    }
    context = memberContext(result.member);
    return context;
  }

  async function restore() {
    const currentToken = token();
    if (!currentToken) {
      context = null;
      return null;
    }
    try {
      const member = await api.request('/members/me', {
        method: 'GET',
        headers: { Authorization: 'Bearer ' + currentToken }
      });
      context = memberContext(member);
      return context;
    } catch (error) {
      if (error.status === 401) {
        sessionStorage.removeItem(sessionKey);
        context = null;
        return null;
      }
      throw error;
    }
  }

  async function authenticate(path, payload) {
    await api.ensureSqlServer();
    const result = await api.request(path, {
      method: 'POST',
      headers: api.writeHeaders(),
      body: JSON.stringify(payload)
    });
    return saveSession(result);
  }

  global.AnYenMemberApi = Object.freeze({
    getSessionContext() {
      return context || { authenticated: false, roleGroup: 'GUEST' };
    },
    restore,
    register(payload) {
      return authenticate('/members/register', payload);
    },
    login(email, password) {
      return authenticate('/members/login', { email, password });
    },
    async refresh() {
      await api.ensureSqlServer();
      const currentToken = token();
      if (!currentToken) throw new Error('Bạn chưa đăng nhập hội viên.');
      const member = await api.request('/members/me', {
        method: 'GET',
        headers: { Authorization: 'Bearer ' + currentToken }
      });
      context = memberContext(member);
      return context;
    },
    async logout() {
      const currentToken = token();
      try {
        if (currentToken) {
          await api.request('/members/logout', {
            method: 'POST',
            headers: api.writeHeaders({ Authorization: 'Bearer ' + currentToken }),
            body: '{}'
          });
        }
      } finally {
        sessionStorage.removeItem(sessionKey);
        context = null;
      }
    }
  });
})(window);
