const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { parseServiceName, parseBrowseLine, givenNameFromTxt, discover } = require('../src/utils/dnsSdCli');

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
  // dns-sd pads one-digit hours with a leading space (before 10:00); verbatim 08:03 output.
  assert.deepEqual(
    parseBrowseLine(' 8:03:02.954  Add        2  15 local.               _adb-tls-connect._tcp. adb-9ba13e32-dQqyGX', service),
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

test('givenNameFromTxt unescapes dns-sd display escaping exactly', () => {
  const line = 'given_name=Pixel\\ 11\\ Pro\\ XL serial=68041FDDV00153 v=2.0 api=37.0 name=Pixel\\ 11\\ Pro\\ XL';
  assert.equal(givenNameFromTxt(line), 'Pixel 11 Pro XL');
  assert.equal(givenNameFromTxt('given_name=OnePlus8Pro serial=x'), 'OnePlus8Pro');
  assert.equal(givenNameFromTxt('given_name=Pixel\\ Test&amp;Name;'), 'Pixel Test&amp;Name;');
  assert.equal(givenNameFromTxt('serial=1'), '');
  assert.equal(givenNameFromTxt(''), '');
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

// Production calls discover() with no injection at all; a lookup seam that
// only works when tests pass their own spawn is a crash on every real Mac.
test('discover resolves lookups with the same spawn it uses for browsing, with no deps injected', async () => {
  const cp = require('child_process');
  const spawned = [];
  const realSpawn = cp.spawn;
  cp.spawn = (cmd, args) => {
    const child = (args[0] === '-L')
      ? fakeChild([{ delayMs: 10, lines: [
        'adb-9ba13e32-dQqyGX._adb-tls-connect._tcp.local. can be reached at 192.168.2.85.:38545 (interface 15)'] }])
      : fakeChild([{ delayMs: 0, lines: [BROWSE_HEADER,
        '16:03:15.451  Add        2  15 local.               _adb-tls-connect._tcp. adb-9ba13e32-dQqyGX'] }]);
    spawned.push({ args, child });
    return child;
  };
  try {
    const services = await discover({ name: '_adb-tls-connect._tcp.local', wait: 1 });
    assert.equal(spawned.length, 2, 'browse and lookup both go through the real spawn seam');
    assert.equal(services.length, 1, 'the record resolves with no injection at all');
    assert.equal(services[0].address, '192.168.2.85');
  } finally {
    cp.spawn = realSpawn;
  }
});

// A lookup still in flight when the search ends must be killed with it,
// or it keeps the CLI alive for its own timeout.
test('discover kills an unresolved lookup child when the search ends', async () => {
  let lookupChild = null;
  const deps = {
    spawn: (cmd, args) => {
      if (args[0] === '-B') {
        return fakeChild([{ delayMs: 0, lines: [BROWSE_HEADER,
          '16:03:15.451  Add        2  15 local.               _adb-tls-connect._tcp. adb-9ba13e32-dQqyGX'] }]);
      }
      if (args[0] === '-L') {
        lookupChild = fakeChild([{ delayMs: 10, lines: ['no reachable data yet: slow lookup'] }]);
        return lookupChild;
      }
      return new EventEmitter();
    }
  };

  await discover({ name: '_adb-tls-connect._tcp.local', wait: 1 }, deps);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(lookupChild && lookupChild.killed, true,
    'an unresolved lookup child is killed when the search ends');
});

const TAILNET_PEERS = [
  { HostName: 'Frappe', DNSName: 'frappe.x.ts.net.', TailscaleIPs: ['100.76.43.103'] },
  { HostName: 'pixel-11-pro-xl', DNSName: 'pixel-11-pro-xl.x.ts.net.', TailscaleIPs: ['100.112.69.76'] }
];

function tailnetDeps({ peers = TAILNET_PEERS, countCalls = null } = {}) {
  return {
    execFile: (cmd, args, opts, callback) => {
      if (countCalls) countCalls.calls++;
      callback(null, JSON.stringify({ Peer: Object.fromEntries(peers.map(p => [p.HostName, p])) }));
    }
  };
}

test('with ADB_QC_PREFER_TAILNET, discover prefers the matched peer address and keeps the mDNS port', async () => {
  process.env.ADB_QC_PREFER_TAILNET = '1';
  try {
    const deps = {
      spawn: (cmd, args) => {
        if (args[0] === '-B') {
          return fakeChild([{ delayMs: 0, lines: [BROWSE_HEADER,
            '16:03:15.451  Add        2  15 local.               _adb-tls-connect._tcp. adb-68041FDDV00153-CoKqwk'] }]);
        }
        if (args[0] === '-L') {
          return fakeChild([{ delayMs: 10, lines: [
            'adb-68041FDDV00153-CoKqwk._adb-tls-connect._tcp.local. can be reached at 192.168.2.83.:33403 (interface 15)',
            ' given_name=Pixel\\ 11\\ Pro\\ XL serial=68041FDDV00153 v=2.0 name=Pixel\\ 11\\ Pro\\ XL'] }]);
        }
        return new EventEmitter();
      },
      ...tailnetDeps()
    };

    const services = await discover({ name: '_adb-tls-connect._tcp.local', wait: 1 }, deps);
    assert.equal(services.length, 1);
    assert.equal(services[0].address, '100.112.69.76', 'the tailnet address wins over the LAN address');
    const srv = services[0].packet.answers.find(a => a.type === 'SRV');
    assert.equal(srv.rdata.port, 33403, 'the mDNS port is preserved');
  } finally {
    delete process.env.ADB_QC_PREFER_TAILNET;
  }
});

test('without ADB_QC_PREFER_TAILNET, Tailscale is not consulted at all', async () => {
  delete process.env.ADB_QC_PREFER_TAILNET;
  const calls = { calls: 0 };
  const deps = {
    spawn: (cmd, args) => {
      if (args[0] === '-B') {
        return fakeChild([{ delayMs: 0, lines: [BROWSE_HEADER,
          '16:03:15.451  Add        2  15 local.               _adb-tls-connect._tcp. adb-68041FDDV00153-CoKqwk'] }]);
      }
      if (args[0] === '-L') {
        return fakeChild([{ delayMs: 10, lines: [
          'adb-68041FDDV00153-CoKqwk._adb-tls-connect._tcp.local. can be reached at 192.168.2.83.:33403 (interface 15)',
          ' given_name=Pixel\\ 11\\ Pro\\ XL serial=68041FDDV00153 v=2.0 name=Pixel\\ 11\\ Pro\\ XL'] }]);
      }
      return new EventEmitter();
    },
    ...tailnetDeps({ countCalls: calls })
  };

  const services = await discover({ name: '_adb-tls-connect._tcp.local', wait: 1 }, deps);
  assert.equal(calls.calls, 0, 'Tailscale is only consulted when the flag is on');
  assert.equal(services[0].address, '192.168.2.83', 'the LAN address is used by default');
});

test('Tailscale is read once per search, however many phones are found', async () => {
  process.env.ADB_QC_PREFER_TAILNET = '1';
  try {
    const calls = { calls: 0 };
    const deps = {
      spawn: (cmd, args) => {
        if (args[0] === '-B') {
          return fakeChild([{ delayMs: 0, lines: [BROWSE_HEADER,
            '16:03:15.451  Add        2  15 local.               _adb-tls-connect._tcp. adb-68041FDDV00153-CoKqwk',
            '16:03:16.451  Add        2  15 local.               _adb-tls-connect._tcp. adb-9ba13e32-dQqyGX'] }]);
        }
        if (args[0] === '-L') {
          const pixel = String(args[1]).startsWith('adb-68041FDDV00153');
          return fakeChild([{ delayMs: 10, lines: [
            `${args[1]}._adb-tls-connect._tcp.local. can be reached at 192.168.2.${pixel ? '83' : '85'}.:${pixel ? 33403 : 38545} (interface 15)`,
            ` given_name=${pixel ? 'Pixel\\ 11\\ Pro\\ XL' : 'Frappe'} serial=x v=1.0 name=x`] }]);
        }
        return new EventEmitter();
      },
      ...tailnetDeps({ countCalls: calls })
    };

    const services = await discover({ name: '_adb-tls-connect._tcp.local', wait: 1 }, deps);
    assert.equal(services.length, 2);
    assert.equal(calls.calls, 1, `one tailscale status per search, got ${calls.calls}`);
    const byAddress = new Map(services.map(s => [s.address, s]));
    assert.equal(byAddress.get('100.112.69.76') !== undefined, true, 'the Pixel resolves at its tailnet address');
    assert.equal(byAddress.get('100.76.43.103') !== undefined, true, 'the phone matching Frappe resolves at its tailnet address');
    assert.equal(byAddress.get('192.168.2.85') !== undefined, false, 'matched phones do not use their LAN address');
  } finally {
    delete process.env.ADB_QC_PREFER_TAILNET;
  }
});
