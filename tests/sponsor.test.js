const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../extension/sponsor.js');

test('ships with no link, so the slot stays hidden until one is pasted in', () => {
  assert.equal(S.LINK, '');
  assert.equal(S.validLink(S.LINK), false);
});

test('accepts uShip and Impact tracking links over https only', () => {
  for (const ok of ['https://www.uship.com/?ref=abc', 'https://uship.com/', 'https://uship.pxf.io/abc123',
    'https://uship.sjv.io/c/1/2/3', 'https://goto.evyy.net/c/1/2/3']) assert.equal(S.validLink(ok), true, ok);
  for (const bad of ['', '   ', 'abc123', 'http://www.uship.com/', 'https://uship.com.evil.example/',
    'https://evil.example/?u=uship.com', 'https://user:pw@uship.com/', 'https://uship.com:8443/',
    'javascript:alert(1)', 'https://notuship.com/', 'https://uship.evil.com/']) assert.equal(S.validLink(bad), false, bad);
});
