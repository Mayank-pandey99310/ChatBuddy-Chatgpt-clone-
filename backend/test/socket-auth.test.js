const test = require('node:test');
const assert = require('node:assert/strict');

const { parseSocketCookieToken } = require('../src/utils/socketAuth');

test('parses token from socket cookie header', () => {
  const cookieHeader = 'token=abc123; other=value';
  assert.equal(parseSocketCookieToken(cookieHeader), 'abc123');
});

test('returns null when socket cookie header is missing token', () => {
  const cookieHeader = 'session=xyz';
  assert.equal(parseSocketCookieToken(cookieHeader), null);
});
