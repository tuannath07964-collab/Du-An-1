(function (global) {
  'use strict';

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function formatDate(d) {
    const dt = d instanceof Date ? d : new Date(d);
    if (isNaN(dt.getTime())) return '';
    return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
  }

  function formatDatetime(d) {
    const dt = d instanceof Date ? d : new Date(d);
    if (isNaN(dt.getTime())) return '';
    return `${formatDate(dt)} ${pad2(dt.getHours())}:${pad2(dt.getMinutes())}:${pad2(dt.getSeconds())}`;
  }

  function normalizeTime(val) {
    if (!val) return '';
    const str = String(val).trim().replace(/^(\d):/, '0$1:');
    return str.length === 5 ? `${str}:00` : str;
  }

  // ---- Kiểm tra dữ liệu đầu vào ----
  function isValidDateStr(str) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || ''));
    if (!m) return false;
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    const dt = new Date(Date.UTC(y, mo - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
  }

  function isValidTimeStr(str) {
    return /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(String(str || ''));
  }

  function timeToMinutes(str) {
    const m = /^(\d{2}):(\d{2})/.exec(String(str || ''));
    return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
  }

  // Số điện thoại VN: 0xxxxxxxxx (10 số) hoặc +84/84xxxxxxxxx; cho phép khoảng trắng, dấu chấm, gạch ngang.
  function normalizePhone(str) {
    let clean = String(str || '').replace(/[\s.\-()]/g, '');
    if (clean.startsWith('+84')) clean = '0' + clean.slice(3);
    else if (clean.startsWith('84') && clean.length === 11) clean = '0' + clean.slice(2);
    return clean;
  }

  function isValidPhone(str) {
    const clean = String(str || '').replace(/[\s.\-()]/g, '');
    return /^(\+?84|0)\d{9}$/.test(clean);
  }

  function isValidEmail(str) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(str || ''));
  }

  function formatCurrency(val) {
    if (val === null || val === undefined || val === '') return '0 đ';
    const num = Number(val) || 0;
    return num.toLocaleString('vi-VN') + ' đ';
  }

  function normalizeRoleName(tenVaiTro) {
    return String(tenVaiTro || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]+/g, '_')
      .toUpperCase()
      .replace(/^_|_$/g, '');
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  global.AnyenFormatters = { formatDate, formatDatetime, normalizeTime, isValidDateStr, isValidTimeStr, timeToMinutes, normalizePhone, isValidPhone, isValidEmail, formatCurrency, normalizeRoleName, escapeHtml };
})(window);
