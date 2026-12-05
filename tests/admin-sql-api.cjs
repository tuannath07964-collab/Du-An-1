'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');

test('admin page loads SQL staff APIs without AnyenDB or localStorage', () => {
  const html = fs.readFileSync(path.join(root, 'admin.html'), 'utf8');
  const page = fs.readFileSync(path.join(root, 'frontend/src/js/pages/admin.js'), 'utf8');
  const client = fs.readFileSync(path.join(root, 'frontend/src/js/data/staff-api.js'), 'utf8');
  assert.doesNotMatch(html, /anyen-db\.js|seed\.js|AnyenDB/i);
  assert.match(html, /staff-api\.js/);
  assert.match(html, /pages\/admin\.js/);
  assert.doesNotMatch(page, /AnyenDB|localStorage/i);
  assert.match(client, /Authorization:\s*'Bearer '/);
  assert.match(client, /sessionStorage/);
});
