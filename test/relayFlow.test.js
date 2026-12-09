process.env.ADB_QC_LANG = 'en';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const cp = require('child_process');

function freshAdbUtils({ adbResults, bridgeOutcome }) {
  delete require.cache[require.resolve('../src/utils/adbUtils')];
  delete require.cache[require.resolve('../src/utils/lanRelay')];

  const calls = [];
  const warns = [];
  const realExecFile = cp.execFile;
  const realSpawn = cp.spawn;
  cp.execFile = (cmd, args, callback) => {
    if (cmd === 'lsof') {
      // The relay reads the socket table to know when nc listens.
      const listening = bridgeOutcome === 'alive' ? '4242\n' : '';
      setImmediate(() => callback(null, listening, ''));
      return;
    }
    calls.push({ cmd, args });
    const result = adbResults.shift();
    setImmediate(() => {
      if (result && result.error) {
        callback(new Error(result.error), (result && result.stdout) || '', result.error);
      } else {
        callback(null, (result && result.stdout) || '', '');
      }
    });
  };
  cp.spawn = (cmd, args) => {
    calls.push({ cmd, args, bridge: true });
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.kill = () => { };
    // A real ChildProcess starts with exitCode null and gets a number when it exits.
    child.exitCode = bridgeOutcome === 'exit-early' ? 1 : null;
    return child;
  };

  const originalWarn = console.warn;
  console.warn = text => warns.push(text);
  const utils = require('../src/utils/adbUtils');

  return {
    utils,
    calls: () => calls,
    warns: () => warns,
    restore: () => {
      console.warn = originalWarn;
      cp.execFile = realExecFile;
      cp.spawn = realSpawn;
      delete require.cache[require.resolve('../src/utils/adbUtils')];
      delete require.cache[require.resolve('../src/utils/lanRelay')];
    }
  };
}

const GATE_PAIR_ERROR = "protocol fault (couldn't read status message): Undefined error: 0";
const GATE_CONNECT_ERROR = "failed to connect to '192.168.2.85:37405': No route to host";
const PAIRED = 'Successfully paired to 192.168.2.85 [guid=adb-9ba13e32-dQqyGX]';

// The relay only exists on darwin, so every test asserting relay behavior or
// its absence pins the platform explicitly: the suite runs on every OS in CI,
// and a pass that depends on where the suite happens to execute proves nothing.
function withPlatform(platform, run) {
  const realPlatform = process.platform;
  Object.defineProperty(process, 'platform', { value: platform, configurable: true });
  return run().finally(() => {
    Object.defineProperty(process, 'platform', { value: realPlatform, configurable: true });
  });
}

test('pair retries through the relay once and announces it', async () => {
  await withPlatform('darwin', async () => {
    const rig = freshAdbUtils({
      adbResults: [
        { error: GATE_PAIR_ERROR },
        { stdout: PAIRED }
      ],
      bridgeOutcome: 'alive'
    });
    try {
      const device = { address: '192.168.2.85', port: 41233 };
      await rig.utils.pair(device, '896837');

      const pairCalls = rig.calls().filter(call => call.args[0] === 'pair');
      assert.equal(pairCalls.length, 2, `exactly two dial attempts, got ${pairCalls.length}`);
      assert.equal(pairCalls[0].args[1], '192.168.2.85:41233', 'the first attempt dials the phone directly');
      assert.equal(pairCalls[1].args[1].split(':')[0], '127.0.0.1', 'the retry dials through the local relay');
      assert.ok(rig.warns().some(w => /local relay/.test(w)),
        'the relay retry must be announced, got: ' + JSON.stringify(rig.warns()));
    } finally {
      rig.restore();
    }
  });
});

test('pair never retries a third time when the relay attempt also fails', async () => {
  await withPlatform('darwin', async () => {
    const rig = freshAdbUtils({
      adbResults: [
        { error: GATE_PAIR_ERROR },
        { error: GATE_PAIR_ERROR }
      ],
      bridgeOutcome: 'alive'
    });
    try {
      const device = { address: '192.168.2.85', port: 41233 };
      await assert.rejects(rig.utils.pair(device, '896837'));
      const pairCalls = rig.calls().filter(call => call.args[0] === 'pair');
      assert.equal(pairCalls.length, 2, `a bridged failure must not spawn another retry, got ${pairCalls.length}`);
    } finally {
      rig.restore();
    }
  });
});

test('connect explains a gate-blocked failure with the local network hint, not the not-paired hint', async () => {
  await withPlatform('darwin', async () => {
    const rig = freshAdbUtils({
      adbResults: [
        { error: GATE_CONNECT_ERROR },
        { error: GATE_CONNECT_ERROR }
      ],
      bridgeOutcome: 'exit-early'
    });
    try {
      const device = { address: '192.168.2.85', port: 37405 };
      await assert.rejects(rig.utils.connectToDevice(device), error => {
        assert.match(error.message, /No route to host/);
        assert.match(error.message, /Local Network/);
        assert.equal(/Pair it again/.test(error.message), false,
          'the not-paired hint must not appear when the phone was never reached');
        assert.ok(rig.warns().some(w => /Could not start the local relay/.test(w)),
          'a failed bridge spawn must be announced, got: ' + JSON.stringify(rig.warns()));
        return true;
      });
    } finally {
      rig.restore();
    }
  });
});

test('connect explains a relay-path failure with the rotated-port hint, not the not-paired hint', async () => {
  await withPlatform('darwin', async () => {
    const rig = freshAdbUtils({
      adbResults: [
        { error: GATE_CONNECT_ERROR },
        { error: 'failed to connect to 127.0.0.1:54231' }
      ],
      bridgeOutcome: 'alive'
    });
    try {
      const device = { address: '192.168.2.85', port: 37405 };
      await assert.rejects(rig.utils.connectToDevice(device), error => {
        assert.match(error.message, /failed to connect to 127.0.0.1:54231/);
        assert.match(error.message, /port may have changed/);
        assert.equal(/Pair it again/.test(error.message), false,
          'a relay failure is not a pairing problem');
        return true;
      });
    } finally {
      rig.restore();
    }
  });
});

test('connect still succeeds through the relay when the direct dial is blocked', async () => {
  await withPlatform('darwin', async () => {
    const rig = freshAdbUtils({
      adbResults: [
        { error: GATE_CONNECT_ERROR },
        { stdout: 'connected to 127.0.0.1:54232' }
      ],
      bridgeOutcome: 'alive'
    });
    try {
      const device = { address: '192.168.2.85', port: 37405 };
      await rig.utils.connectToDevice(device);
      const connectCalls = rig.calls().filter(call => call.args[0] === 'connect');
      assert.equal(connectCalls.length, 2);
      assert.equal(connectCalls[1].args[1].split(':')[0], '127.0.0.1');
    } finally {
      rig.restore();
    }
  });
});

test('untouched failures keep their original wording', async () => {
  const rig = freshAdbUtils({
    adbResults: [
      { stdout: "failed to connect to '192.168.2.85:37405'" }
    ],
    bridgeOutcome: 'alive'
  });
  try {
    const device = { address: '192.168.2.85', port: 37405 };
    await assert.rejects(rig.utils.connectToDevice(device), error => {
      assert.match(error.message, /Pair it again/);
      assert.equal(/relay/.test(error.message.replace(/127\.0\.0\.1/g, '')) || error.message.includes('relay'), false,
        'no relay wording for a plain connection refusal');
      return true;
    });
  } finally {
    rig.restore();
  }
});

// "No route to host" is the macOS gate's signature there, but on Windows and
// Linux an ordinary unreachable phone prints the same line, and only darwin
// can serve the relay. The retry must never run off darwin.
test('pair does not relay off darwin, even when adb prints the gate signature', async () => {
  await withPlatform('win32', async () => {
    const rig = freshAdbUtils({
      adbResults: [{ error: GATE_PAIR_ERROR }],
      bridgeOutcome: 'alive'
    });
    try {
      const device = { address: '192.168.2.85', port: 41233 };
      await assert.rejects(rig.utils.pair(device, '896837'), error => {
        assert.match(error.message, /protocol fault/);
        assert.equal(/Local Network|relay/.test(error.message), false,
          'no relay or gate wording for a plain pairing failure');
        return true;
      });
      const pairCalls = rig.calls().filter(call => call.args[0] === 'pair');
      assert.equal(pairCalls.length, 1, 'exactly one dial: no relay attempt off darwin');
      assert.equal(rig.calls().some(call => call.bridge), false, 'no bridge process spawned off darwin');
    } finally {
      rig.restore();
    }
  });
});

test('connect does not relay off darwin, even when adb prints the gate signature', async () => {
  await withPlatform('win32', async () => {
    const rig = freshAdbUtils({
      adbResults: [{ error: GATE_CONNECT_ERROR }],
      bridgeOutcome: 'alive'
    });
    try {
      const device = { address: '192.168.2.85', port: 37405 };
      await assert.rejects(rig.utils.connectToDevice(device), error => {
        assert.match(error.message, /No route to host/);
        assert.equal(/Local Network|relay/.test(error.message), false,
          'no relay or gate wording for a plain connection failure');
        return true;
      });
      const connectCalls = rig.calls().filter(call => call.args[0] === 'connect');
      assert.equal(connectCalls.length, 1, 'exactly one dial: no relay attempt off darwin');
      assert.equal(rig.calls().some(call => call.bridge), false, 'no bridge process spawned off darwin');
    } finally {
      rig.restore();
    }
  });
});
