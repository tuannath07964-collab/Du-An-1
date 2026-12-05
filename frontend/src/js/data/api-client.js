(function (global) {
  'use strict';

  const configuredBase = global.ANYEN_API_BASE;
  const base = configuredBase
    ? new URL(configuredBase, global.location.href).toString().replace(/\/+$/, '')
    : (global.location.port === '8080'
      ? 'http://127.0.0.1:8081/api'
      : new URL('/api', global.location.href).toString().replace(/\/+$/, ''));

  async function request(path, options) {
    const response = await fetch(base + path, {
      ...options,
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        ...(options && options.headers)
      }
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(payload.error || 'Không thể hoàn tất yêu cầu.');
      error.status = response.status;
      error.code = payload.code || 'REQUEST_FAILED';
      throw error;
    }
    return payload;
  }

  function writeHeaders(extra) {
    return {
      'Content-Type': 'application/json',
      'X-AnYen-Request': '1',
      ...extra
    };
  }

  async function ensureSqlServer() {
    const result = await request('/ready', { method: 'GET' });
    if (result.database !== 'sqlserver') {
      throw new Error('Dịch vụ cần backend kết nối SQL Server; máy chủ hiện đang chạy chế độ bộ nhớ.');
    }
    return result;
  }

  global.AnYenApiClient = Object.freeze({ request, writeHeaders, ensureSqlServer });
})(window);
