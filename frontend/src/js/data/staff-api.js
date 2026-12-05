(function (global) {
  'use strict';

  const api = global.AnYenApiClient;
  const SESSION_KEY = 'anyen.staff.session.v1';

  function token() {
    return global.sessionStorage.getItem(SESSION_KEY);
  }

  function authorization() {
    const value = token();
    return value ? { Authorization: 'Bearer ' + value } : {};
  }

  async function request(path, method, data) {
    await api.ensureSqlServer();
    const options = { method: method || 'GET', headers: authorization() };
    if (method === 'POST') {
      options.headers = api.writeHeaders(authorization());
      options.body = JSON.stringify(data || {});
    }
    return api.request('/staff' + path, options);
  }

  async function login(email, password) {
    await api.ensureSqlServer();
    const response = await api.request('/staff/login', {
      method: 'POST',
      headers: {
        'X-AnYen-Request': '1',
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({ email, password }).toString()
    });
    global.sessionStorage.setItem(SESSION_KEY, response.token);
    try {
      return await me();
    } catch (error) {
      global.sessionStorage.removeItem(SESSION_KEY);
      throw error;
    }
  }

  async function me() {
    return request('/me', 'GET');
  }

  async function restore() {
    if (!token()) return null;
    try {
      return await me();
    } catch (error) {
      if (error.status === 401) {
        global.sessionStorage.removeItem(SESSION_KEY);
        return null;
      }
      throw error;
    }
  }

  async function logout() {
    if (token()) await request('/logout', 'POST');
    global.sessionStorage.removeItem(SESSION_KEY);
  }

  global.AnYenStaffApi = Object.freeze({
    login,
    restore,
    logout,
    request
  });
})(window);
