const { test } = require('node:test');
const assert = require('node:assert/strict');
const { isLocalNetworkBlocked, bridgedTarget, stopBridges } = require('../src/utils/lanRelay');

test('isLocalNetworkBlocked recognizes the macOS gate and adb misreport signatures', () => {
  assert.equal(isLocalNetworkBlocked("failed to connect to '192.168.2.85:37603': No route to host"), true);
  assert.equal(isLocalNetworkBlocked('protocol fault (couldn\'t read status message): Undefined error: 0'), true);
  assert.equal(isLocalNetworkBlocked("failed to connect to '127.0.0.1:54341': Connection refused"), false);
  assert.equal(isLocalNetworkBlocked("failed to authenticate to '192.168.2.85'"), false);
  assert.equal(isLocalNetworkBlocked(''), false);
  assert.equal(isLocalNetworkBlocked(null), false);
});

test('bridgedTarget refuses addresses that are not plain IPv4 literals', async () => {
  assert.equal(await bridgedTarget('8.8.8.8; touch /tmp/relay-probe', 5555), null, 'command injection form');
  assert.equal(await bridgedTarget('8.8.8.8 $(touch /tmp/relay-probe)', 5555), null, 'substitution form');
  assert.equal(await bridgedTarget('8.8.8.8\nrm -rf ~', 5555), null, 'newline form');
  assert.equal(await bridgedTarget('192.168.2.85/24', 5555), null, 'CIDR form');
  assert.equal(await bridgedTarget('Android_C4V9OIVJ.local', 5555), null, 'hostname form');
  assert.equal(await bridgedTarget('', 5555), null, 'empty');
  const fs = require('node:fs');
  assert.equal(fs.existsSync('/tmp/relay-probe'), false, 'no side effects from refused addresses');
});

test('bridgedTarget refuses invalid and unsafe ports', async () => {
  assert.equal(await bridgedTarget('192.168.2.85', 0), null, 'port 0');
  assert.equal(await bridgedTarget('192.168.2.85', -1), null, 'negative port');
  assert.equal(await bridgedTarget('192.168.2.85', 65536), null, 'port above range');
  assert.equal(await bridgedTarget('192.168.2.85', 55.5), null, 'non-integer port');
  assert.equal(await bridgedTarget('192.168.2.85', '5555; touch /tmp/relay-probe'), null, 'port injection');
});

// The bridge runs /bin/sh + nc with macOS dialects; on other platforms the
// orphan netcat would hang the test runner for hours (live lessons from CI,
// Ubuntu 6-hour timeouts), so the real-bridge test is darwin-only. The
// platform refusal itself is covered by the test below on every OS.
function withPlatform(platform, run) {
  const realPlatform = process.platform;
  Object.defineProperty(process, 'platform', { value: platform, configurable: true });
  return run().finally(() => {
    Object.defineProperty(process, 'platform', { value: realPlatform, configurable: true });
  });
}

test('bridgedTarget stands up a working relay to a loopback listener', { skip: process.platform !== 'darwin' }, async () => {
  const net = require('node:net');
  const sockets = [];
  const echo = net.createServer(socket => { sockets.push(socket); socket.pipe(socket); });
  await new Promise(resolve => echo.listen(0, '127.0.0.1', resolve));
  const remotePort = echo.address().port;

  try {
    const target = await bridgedTarget('127.0.0.1', remotePort);
    assert.ok(target, 'the bridge must stand up');
    assert.equal(target.address, '127.0.0.1');
    assert.equal(Number.isInteger(target.port), true);

    const payload = 'CNXN-roundtrip-check';
    const answer = await new Promise((resolve, reject) => {
      const socket = net.connect(target.port, '127.0.0.1', () => socket.write(payload));
      const timer = setTimeout(() => reject(new Error('no echo through relay')), 2000);
      socket.on('data', data => {
        clearTimeout(timer);
        socket.destroy();
        resolve(data.toString());
      });
      socket.on('error', reject);
    });
    assert.equal(answer, payload, 'bytes survive the relay in both directions');
  } finally {
    // Also on failure: a leftover nc or echo server keeps the test runner alive.
    stopBridges();
    for (const socket of sockets) socket.destroy();
    echo.close();
  }
});

test('bridgedTarget refuses to relay off darwin', async () => {
  await withPlatform('linux', async () => {
    const cp = require('child_process');
    const realSpawn = cp.spawn;
    let spawned = false;
    cp.spawn = () => { spawned = true; return null; };
    try {
      const target = await bridgedTarget('192.168.2.85', 37405);
      assert.equal(target, null, 'no bridge may stand up on a non-darwin platform');
      assert.equal(spawned, false, 'not even a process may be spawned off darwin');
    } finally {
      cp.spawn = realSpawn;
    }
  });
});
