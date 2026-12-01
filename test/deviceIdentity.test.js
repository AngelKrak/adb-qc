const { test } = require('node:test');
const assert = require('node:assert/strict');
const { deviceIdentity, staleAddressesOf } = require('../src/utils/deviceIdentity');

test('uses the mDNS name saved for the address', () => {
  assert.equal(deviceIdentity('192.168.1.11', { names: { '192.168.1.11': 'adb-1ef6d377-UtpUVU' } }), 'adb-1ef6d377-UtpUVU');
});

test('falls back to the only mDNS name with the same model', () => {
  const models = { 'adb-1ef6d377-UtpUVU': 'CPH2653', '192.168.1.19': 'CPH2653' };
  assert.equal(deviceIdentity('192.168.1.19', { models }), 'adb-1ef6d377-UtpUVU');
});

test('keeps the address when two phones share the model', () => {
  const models = { 'adb-aaaa-1': 'CPH2653', 'adb-bbbb-2': 'CPH2653', '192.168.1.19': 'CPH2653' };
  assert.equal(deviceIdentity('192.168.1.19', { models }), '192.168.1.19');
});

test('finds the old addresses of a phone', () => {
  const known = {
    names: { '192.168.1.11': 'adb-1ef6d377-UtpUVU' },
    models: { 'adb-1ef6d377-UtpUVU': 'CPH2653', '192.168.1.7': 'CPH2653', '192.168.1.18': 'OPD2415', 'adb-2ca9d6b1-eW36ry': 'OPD2415' }
  };
  const addresses = ['192.168.1.11', '192.168.1.7', '192.168.1.18'];
  assert.deepEqual(staleAddressesOf('adb-1ef6d377-UtpUVU', '192.168.1.11', addresses, known), ['192.168.1.7']);
});
