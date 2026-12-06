const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { parseServiceName, parseBrowseLine, discover } = require('../src/utils/dnsSdCli');

test('parseServiceName splits service and local domain', () => {
  assert.deepEqual(parseServiceName('_adb-tls-connect._tcp.local'), { service: '_adb-tls-connect._tcp', domain: 'local.' });
  assert.deepEqual(parseServiceName('_adb-tls-pairing._tcp.local.'), { service: '_adb-tls-pairing._tcp', domain: 'local.' });
  assert.equal(parseServiceName('_ssh._tcp'), null);
  assert.equal(parseServiceName(''), null);
});

test('parseBrowseLine reads Add and Rmv but skips headers and other lines', () => {
  const service = '_adb-tls-connect._tcp';
  assert.deepEqual(
    parseBrowseLine('16:03:15.451  Add        2  15 local.               _adb-tls-connect._tcp. adb-9ba13e32-dQqyGX', service),
    { instance: 'adb-9ba13e32-dQqyGX', kind: 'add' });
  assert.deepEqual(
    parseBrowseLine('16:03:18.012  Rmv        0  15 local.               _adb-tls-connect._tcp. adb-9ba13e32-dQqyGX', service),
    { instance: 'adb-9ba13e32-dQqyGX', kind: 'rmv' });
  assert.equal(parseBrowseLine('Timestamp     A/R    Flags  if Domain               Service Type         Instance Name', service), null);
  assert.equal(parseBrowseLine('14:21:03.394  ...STARTING...', service), null);
  assert.equal(parseBrowseLine('', service), null);
  assert.equal(parseBrowseLine('16:03:15.451  Add        2  15 local.               _other._tcp. adb-x', service), null,
    'lines for a different service type do not leak instances');
});

function fakeChild(chunks) {
  // chunks: [{ delayMs, lines }] — deterministic ordering without real timers racing.
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.kill = () => {
    child.killed = true;
    child.emit('exit');
  };
  let offset = 0;
  for (const chunk of chunks) {
    offset += chunk.delayMs;
    setTimeout(() => child.stdout.emit('data', Buffer.from(`${chunk.lines.join('\n')}\n`)), offset);
  }
  return child;
}

const BROWSE_HEADER = 'Timestamp     A/R    Flags  if Domain               Service Type         Instance Name';

test('discover carries the record through a goodbye and a re-announce with a new port', async () => {
  const lookupRuns = [
    [
      'adb-9ba13e32-dQqyGX._adb-tls-connect._tcp.local. can be reached at 192.168.2.85.:37405 (interface 15)',
      ' given_name=IN2025 serial=x v=1.0 name=OnePlus'
    ],
    [
      'adb-9ba13e32-dQqyGX._adb-tls-connect._tcp.local. can be reached at 192.168.2.85.:38545 (interface 15)',
      ' given_name=IN2025 serial=x v=1.0 name=OnePlus'
    ]
  ];
  const deps = {
    spawn: (cmd, args) => {
      if (args[0] === '-B') {
        return fakeChild([
          { delayMs: 0, lines: [BROWSE_HEADER,
            '16:03:15.451  Add        2  15 local.               _adb-tls-connect._tcp. adb-9ba13e32-dQqyGX'] },
          { delayMs: 150, lines: [
            '16:03:18.012  Rmv        0  15 local.               _adb-tls-connect._tcp. adb-9ba13e32-dQqyGX',
            '16:03:25.770  Add        2  15 local.               _adb-tls-connect._tcp. adb-9ba13e32-dQqyGX'] }
        ]);
      }
      if (args[0] === '-L') return fakeChild([{ delayMs: 10, lines: lookupRuns.shift() || lookupRuns[0] }]);
      return new EventEmitter();
    }
  };

  const services = await discover({ name: '_adb-tls-connect._tcp.local', wait: 1 }, deps);
  assert.equal(services.length, 1, 'exactly one record for the re-announced instance');
  const srv = services[0].packet.answers.find(a => a.type === 'SRV');
  assert.equal(srv.rdata.port, 38545, 'the eventual record carries the fresh port, not the stale 37405');
  assert.equal(services[0].address, '192.168.2.85');
});

test('discover drops a record that is withdrawn by goodbye and never re-announced', async () => {
  const deps = {
    spawn: (cmd, args) => {
      if (args[0] === '-B') {
        return fakeChild([
          { delayMs: 0, lines: [BROWSE_HEADER,
            '16:03:15.451  Add        2  15 local.               _adb-tls-connect._tcp. adb-9ba13e32-dQqyGX'] },
          { delayMs: 100, lines: [
            '16:03:18.012  Rmv        0  15 local.               _adb-tls-connect._tcp. adb-9ba13e32-dQqyGX'] }
        ]);
      }
      if (args[0] === '-L') {
        return fakeChild([{ delayMs: 10, lines: [
          'adb-9ba13e32-dQqyGX._adb-tls-connect._tcp.local. can be reached at 192.168.2.85.:38545 (interface 15)',
          ' given_name=IN2025 serial=x v=1.0 name=OnePlus'] }]);
      }
      return new EventEmitter();
    }
  };

  const services = await discover({ name: '_adb-tls-connect._tcp.local', wait: 1 }, deps);
  assert.equal(services.length, 0, 'a withdrawn record must not linger with a dead port');
});
