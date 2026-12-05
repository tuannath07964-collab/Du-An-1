(function (global) {
  'use strict';

  const api = global.AnYenApiClient;

  async function ensureSqlServer() {
    return api.ensureSqlServer();
  }

  global.BookingApi = Object.freeze({
    async todayBoard() {
      await ensureSqlServer();
      return api.request('/tables/today', { method: 'GET' });
    },
    async tables({ date, time, guests }) {
      await ensureSqlServer();
      const query = new URLSearchParams({ date, time, guests: String(guests) });
      return api.request('/tables?' + query.toString(), { method: 'GET' });
    },
    async create(payload, idempotencyKey) {
      await ensureSqlServer();
      return api.request('/reservations', {
        method: 'POST',
        headers: api.writeHeaders({ 'Idempotency-Key': idempotencyKey }),
        body: JSON.stringify(payload)
      });
    },
    async lookup(receipt, phone) {
      await ensureSqlServer();
      return api.request('/reservations/lookup', {
        method: 'POST',
        headers: api.writeHeaders(),
        body: JSON.stringify({ receipt, phone })
      });
    },
    async cancel(receipt, phone) {
      await ensureSqlServer();
      return api.request('/reservations/' + encodeURIComponent(receipt) + '/cancel', {
        method: 'POST',
        headers: api.writeHeaders(),
        body: JSON.stringify({ phone })
      });
    }
  });
})(window);
