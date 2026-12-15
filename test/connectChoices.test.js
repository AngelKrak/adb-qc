const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildConnectChoices } = require('../src/discovery/connectChoices');

const labels = { lastUsed: 'last used', manualEntry: 'Enter IP' };

test('lists discovered devices with their model, then the manual entry', () => {
  const choices = buildConnectChoices({
    discovered: [{ address: '192.168.1.18', port: 43357, deviceName: 'adb-2ca9d6b1-eW36ry' }],
    saved: [],
    lastAddress: null,
    known: { models: { 'adb-2ca9d6b1-eW36ry': 'OPD2415' } },
    labels
  });

  assert.deepEqual(choices.map(choice => [choice.label, choice.hint, choice.kind]), [
    ['192.168.1.18:43357', 'OPD2415 · adb-2ca9d6b1-eW36ry', 'device'],
    ['Enter IP', '', 'manual']
  ]);
});

test('adds verified saved devices unless they are already listed through discovery', () => {
  const choices = buildConnectChoices({
    discovered: [{ address: '192.168.1.18', port: 43357, deviceName: 'adb-2ca9d6b1-eW36ry' }],
    saved: [
      { address: '192.168.1.18', port: 43357 },
      { address: '192.168.1.19', port: 32839 }
    ],
    lastAddress: '192.168.1.18',
    known: { models: { 'adb-2ca9d6b1-eW36ry': 'OPD2415', '192.168.1.19': 'CPH2653' } },
    labels
  });

  assert.deepEqual(choices.map(choice => [choice.label, choice.hint, choice.kind]), [
    ['192.168.1.18:43357', 'OPD2415 · adb-2ca9d6b1-eW36ry · last used', 'device'],
    ['192.168.1.19:32839', 'CPH2653', 'device'],
    ['Enter IP', '', 'manual']
  ]);
  assert.deepEqual(choices[1].device, { address: '192.168.1.19', port: 32839 });
});

test('connects a saved device right away when its saved port answers', () => {
  const [choice] = buildConnectChoices({
    discovered: [],
    saved: [{ address: '192.168.1.19', port: 32839 }],
    lastAddress: '192.168.1.19',
    known: {},
    labels
  });

  assert.equal(choice.kind, 'device');
  assert.deepEqual(choice.device, { address: '192.168.1.19', port: 32839 });
  assert.equal(choice.hint, 'last used');
});

test('only the manual entry when nothing is found or saved', () => {
  const choices = buildConnectChoices({ discovered: [], saved: [], lastAddress: null, known: {}, labels });
  assert.deepEqual(choices.map(choice => choice.kind), ['manual']);
});

test('lists a verified saved phone once when it was saved under several IPs', () => {
  const known = {
    names: { '192.168.1.7': 'adb-1ef6d377-UtpUVU' },
    models: { 'adb-1ef6d377-UtpUVU': 'CPH2653', '192.168.1.11': 'CPH2653', '192.168.1.19': 'CPH2653' }
  };
  const choices = buildConnectChoices({
    discovered: [],
    saved: [
      { address: '192.168.1.11', port: 37191 },
      { address: '192.168.1.19', port: 32839 },
      { address: '192.168.1.7', port: 36891 }
    ],
    lastAddress: '192.168.1.11',
    known,
    labels
  });

  assert.deepEqual(choices.map(choice => choice.label), ['192.168.1.11:37191', 'Enter IP']);
});

test('leaves out the old IPs of a phone announced over mDNS', () => {
  const choices = buildConnectChoices({
    discovered: [{ address: '192.168.1.20', port: 40001, deviceName: 'adb-1ef6d377-UtpUVU' }],
    saved: [{ address: '192.168.1.11', port: 37191 }],
    lastAddress: '192.168.1.11',
    known: { names: { '192.168.1.11': 'adb-1ef6d377-UtpUVU' } },
    labels
  });

  assert.deepEqual(choices.map(choice => choice.label), ['192.168.1.20:40001', 'Enter IP']);
});

test('lists the preferred verified announcement once when both sources return the same phone', () => {
  const deviceName = 'adb-1ef6d377-UtpUVU';
  const choices = buildConnectChoices({
    discovered: [
      { address: '100.80.0.20', port: 40001, deviceName },
      { address: '192.168.1.20', port: 40001, deviceName }
    ],
    saved: [{ address: '192.168.1.20', port: 40001 }],
    lastAddress: null,
    known: {},
    labels
  });

  assert.deepEqual(choices.map(choice => choice.label), ['100.80.0.20:40001', 'Enter IP']);
});
