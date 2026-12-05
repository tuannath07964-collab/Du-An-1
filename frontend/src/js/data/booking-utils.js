(function (global) {
  'use strict';

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[character]);
  }

  function formatDate(date) {
    return new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(date);
  }

  function normalizeTime(time) {
    const value = String(time || '').trim();
    return /^\d{2}:\d{2}$/.test(value) ? value + ':00' : value;
  }

  global.BookingUtils = Object.freeze({ escapeHtml, formatDate, normalizeTime });
})(window);
