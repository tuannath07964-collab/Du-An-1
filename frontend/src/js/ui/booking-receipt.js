const BookingReceipt = {
  remember(invoice) {
    try { localStorage.setItem('anyen.receipt.' + invoice.ma_dat_ban, invoice.sdt_lien_he); } catch {}
  },
  phone(code) {
    try {
      const key = 'anyen.receipt.' + code;
      return localStorage.getItem(key) || sessionStorage.getItem(key) || '';
    } catch { return ''; }
  }
};
