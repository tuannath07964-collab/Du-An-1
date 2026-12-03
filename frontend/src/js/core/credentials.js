(function (global) {
  'use strict';
  const prefix = 'pbkdf2-sha256$600000$';
  const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  async function hash(password, salt = crypto.getRandomValues(new Uint8Array(16))) {
    if (!crypto.subtle) throw new Error('Vui lòng mở bằng HTTPS, localhost hoặc tệp cục bộ để bảo vệ mật khẩu.');
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt }, key, 256);
    return prefix + hex(salt) + '$' + hex(new Uint8Array(bits));
  }
  const encoded = value => /^pbkdf2-sha256\$600000\$[a-f0-9]{32}\$[a-f0-9]{64}$/.test(value);
  async function verify(password, saved) {
    if (!encoded(saved)) return password === saved;
    const salt = Uint8Array.from(saved.split('$')[2].match(/../g), pair => parseInt(pair, 16));
    return (await hash(password, salt)) === saved;
  }
  global.AnyenCredentials = { hash, verify, encoded };
})(window);
