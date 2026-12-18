const { test } = require('node:test');
const assert = require('node:assert/strict');
const { connectionTypeOf, actionsFor, wirelessEndpointOf } = require('../src/discovery/deviceKinds');

test('connectionTypeOf tells TCP/IP mode, Wireless debugging and USB apart', () => {
  assert.equal(connectionTypeOf('192.168.1.19:5555'), 'tcpip');
  assert.equal(connectionTypeOf('192.168.1.19:33033'), 'wireless');
  assert.equal(connectionTypeOf('adb-1ef6d377-UtpUVU._adb-tls-connect._tcp'), 'wireless');
  assert.equal(connectionTypeOf('1ef6d377'), 'usb');
  assert.equal(connectionTypeOf('emulator-5554'), 'usb');
});

test('actionsFor offers disconnecting only network devices', () => {
  assert.deepEqual(actionsFor('tcpip', 'device'), ['disconnect', 'return_wireless', 'back']);
  assert.deepEqual(actionsFor('wireless', 'device'), ['disconnect', 'switch_tcpip', 'back']);
  assert.deepEqual(actionsFor('usb', 'device'), ['switch_tcpip', 'back']);
});

test('actionsFor does not offer mode changes for devices that are not online', () => {
  assert.deepEqual(actionsFor('tcpip', 'offline'), ['disconnect', 'back']);
  assert.deepEqual(actionsFor('wireless', 'unauthorized'), ['disconnect', 'back']);
  assert.deepEqual(actionsFor('usb', 'unauthorized'), ['back']);
});

test('wirelessEndpointOf reads IP:PORT serials and looks mDNS names up in the announced services', () => {
  const services = [{ deviceName: 'adb-1ef6d377-UtpUVU', address: '192.168.1.19', port: 41234 }];
  assert.deepEqual(wirelessEndpointOf('192.168.1.19:33033', []), { address: '192.168.1.19', port: 33033 });
  assert.deepEqual(
    wirelessEndpointOf('adb-1ef6d377-UtpUVU._adb-tls-connect._tcp', services),
    { address: '192.168.1.19', port: 41234 }
  );
  assert.equal(wirelessEndpointOf('adb-1ef6d377-UtpUVU._adb-tls-connect._tcp', []), null);
  assert.equal(wirelessEndpointOf('192.168.1.19:5555', services), null);
  assert.equal(wirelessEndpointOf('1ef6d377', services), null);
});
