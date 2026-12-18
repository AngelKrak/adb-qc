const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  parseAdbVersion,
  isOutdatedServerError,
  parseMdnsServices,
  parseConnectedSerials,
  parseWifiAddress,
  parseTransports
} = require('../src/utils/adbUtils');

test('parseAdbVersion reads the major version', () => {
  const output = 'Android Debug Bridge version 1.0.41\nVersion 37.0.1-15733141\nInstalled as /usr/local/bin/adb\n';
  assert.equal(parseAdbVersion(output), 37);
  assert.equal(parseAdbVersion('Android Debug Bridge version 1.0.41\nVersion 29.0.2-107\n'), 29);
  assert.equal(parseAdbVersion(''), null);
});

test('isOutdatedServerError detects servers without pairing support', () => {
  assert.equal(isOutdatedServerError('error: unknown host service'), true);
  assert.equal(isOutdatedServerError('Failed: Unable to start pairing client.'), false);
  assert.equal(isOutdatedServerError(undefined), false);
});

test('parseMdnsServices parses pairing and connect services', () => {
  const output = [
    'List of discovered mdns services',
    'adb-unidentified\t_adb._tcp\t10.0.3.15:5555',
    'adb-2ca9d6b1-eW36ry\t_adb-tls-connect._tcp\t192.168.1.10:39971',
    'ADB_WIFI_abc-123_x\t_adb-tls-pairing._tcp.\t192.168.1.10:33467',
    ''
  ].join('\n');

  assert.deepEqual(parseMdnsServices(output), [
    { deviceName: 'adb-unidentified', serviceType: '_adb._tcp', address: '10.0.3.15', port: 5555 },
    { deviceName: 'adb-2ca9d6b1-eW36ry', serviceType: '_adb-tls-connect._tcp', address: '192.168.1.10', port: 39971 },
    { deviceName: 'ADB_WIFI_abc-123_x', serviceType: '_adb-tls-pairing._tcp', address: '192.168.1.10', port: 33467 }
  ]);
  assert.deepEqual(parseMdnsServices(''), []);
});

test('parseConnectedSerials returns only online devices', () => {
  const output = [
    'List of devices attached',
    '127.0.0.1:6555         device product:vbox86p model:Pixel_C',
    'adb-2ca9d6b1-eW36ry._adb-tls-connect._tcp device product:OPD2415',
    '192.168.1.20:5555      offline',
    '192.168.1.21:5555      unauthorized',
    ''
  ].join('\n');

  assert.deepEqual(parseConnectedSerials(output), [
    '127.0.0.1:6555',
    'adb-2ca9d6b1-eW36ry._adb-tls-connect._tcp'
  ]);
});

test('parseConnectedSerials keeps IP, mDNS and USB serials and drops offline ones', () => {
  const output = [
    'List of devices attached',
    '192.168.1.11:5555\tdevice',
    'adb-1ef6d377-UtpUVU._adb-tls-connect._tcp\tdevice',
    '1ef6d377\tdevice',
    '192.168.1.12:5555\toffline',
    ''
  ].join('\n');
  assert.deepEqual(parseConnectedSerials(output), [
    '192.168.1.11:5555',
    'adb-1ef6d377-UtpUVU._adb-tls-connect._tcp',
    '1ef6d377'
  ]);
});

test('parseWifiAddress reads the IPv4 address of wlan0', () => {
  const output = [
    '38: wlan0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc mq state UP group default qlen 3000',
    '    inet 192.168.1.19/24 brd 192.168.1.255 scope global wlan0',
    '       valid_lft forever preferred_lft forever',
    ''
  ].join('\n');
  assert.equal(parseWifiAddress(output), '192.168.1.19');
  assert.equal(parseWifiAddress('Device "wlan0" does not exist.'), null);
  assert.equal(parseWifiAddress(''), null);
});

test('parseTransports keeps offline and unauthorized devices with their state', () => {
  const output = [
    'List of devices attached',
    '192.168.1.19:5555\tdevice',
    '192.168.1.19:37321\toffline',
    'adb-1ef6d377-UtpUVU._adb-tls-connect._tcp\tdevice',
    'R58N12345\tunauthorized',
    ''
  ].join('\n');

  assert.deepEqual(parseTransports(output), [
    { serial: '192.168.1.19:5555', state: 'device' },
    { serial: '192.168.1.19:37321', state: 'offline' },
    { serial: 'adb-1ef6d377-UtpUVU._adb-tls-connect._tcp', state: 'device' },
    { serial: 'R58N12345', state: 'unauthorized' }
  ]);
});
