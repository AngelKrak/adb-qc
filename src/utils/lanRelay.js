const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const BRIDGE_SETTLE_MS = 300;

const GATE_SIGNATURE =
  /No route to host|protocol fault \(couldn't read status message\)/;

const bridges = new Map();
let nextPort = 54200 + Math.floor(Math.random() * 500);
let initialized = false;

const isIp = value => /^\d+\.\d+\.\d+\.\d+$/.test(String(value || ''));

/**
 * Recognizes the adb output produced when the macOS Local Network permission
 * blocks the server's dial: the honest EHOSTUNREACH text, and the protocol
 * fault the adb client prints when the server cannot open the pairing client.
 * @param {string} output - adb output (stdout or an error message).
 * @returns {boolean}
 */
function isLocalNetworkBlocked(output) {
  return GATE_SIGNATURE.test(String(output || ''));
}

const settle = ms => new Promise(resolve => setTimeout(resolve, ms));

// Windows and Linux report "No route to host" for ordinary reasons (phone
// off, wrong subnet), and only darwin can run the relay's /bin/sh + nc, so
// the bridge refuses to stand up anywhere else. The callers also gate their
// retries on darwin; this is the belt to that braces.
function spawnBridge(address, port) {
  if (process.platform !== 'darwin') {
    return Promise.resolve(null);
  }
  if (!isIp(address) || !Number.isInteger(port) || port < 1 || port > 65535) {
    return Promise.resolve(null);
  }
  const localPort = nextPort++;
  const fifo = path.join(os.tmpdir(), `adb-qc-relay-${process.pid}-${localPort}`);
  try { fs.unlinkSync(fifo); } catch (error) { /* first run: nothing to unlink */ }

  // One-shot listener: adb is the first and only client. Any readiness
  // probe would consume that accept slot before adb arrives, so readiness
  // is a settle delay plus a liveness check, never a socket connection.
  const command =
    `mkfifo "${fifo}" 2>/dev/null; ` +
    `nc -l 127.0.0.1 ${localPort} < "${fifo}" | nc ${address} ${port} > "${fifo}"`;
  let child;
  try {
    child = spawn('/bin/sh', ['-c', command], { stdio: 'ignore', detached: false });
  } catch (error) {
    return Promise.resolve(null);
  }
  child.on('error', () => bridges.delete(`${address}:${port}`));
  return settle(BRIDGE_SETTLE_MS).then(() =>
    child.exitCode === null ? { child, localPort, fifo } : null);
}

/**
 * Returns a loopback target for the phone, standing up the relay on first
 * use. Only plain IPv4 literals and integer ports reach the shell; anything
 * else is refused and null is returned.
 * @param {string} address - The phone's IPv4 address.
 * @param {number} port - The phone's port.
 * @returns {Promise<{address: string, port: number}|null>} Null when the target is unsafe or the bridge failed to start.
 */
async function bridgedTarget(address, port) {
  activateOnce();
  const key = `${address}:${port}`;
  let bridge = bridges.get(key);
  if (!bridge) {
    bridge = await spawnBridge(address, port);
    if (!bridge) return null;
    bridges.set(key, bridge);
  }
  return { address: '127.0.0.1', port: bridge.localPort };
}

function isAlive(pid) {
  try { process.kill(pid, 0); return true; } catch (error) { return false; }
}

function sweepStaleFifos() {
  try {
    for (const entry of fs.readdirSync(os.tmpdir())) {
      const match = /^adb-qc-relay-(\d+)-\d+$/.exec(entry);
      if (!match || Number(match[1]) === process.pid || isAlive(Number(match[1]))) continue;
      try { fs.unlinkSync(path.join(os.tmpdir(), entry)); } catch (error) { /* already gone */ }
    }
  } catch (sweepError) { /* tmpdir unreadable: nothing to sweep */ }
}

// Side effects (tmpdir sweep, exit hook) wait for the first bridge: most
// runs never relay, and platforms without the relay should not pay for it.
function activateOnce() {
  if (initialized) return;
  initialized = true;
  sweepStaleFifos();
  process.on('exit', () => {
    // A live bridge outlives this process: it backs an active device session and
    // tears itself down when adb disconnects (nc -l exits, its peer dies on EPIPE).
    for (const bridge of bridges.values()) {
      if (bridge.child.exitCode === null) continue;
      try { fs.unlinkSync(bridge.fifo); } catch (error) { /* already gone */ }
    }
  });
}

/**
 * Tears down every bridge this process started, killing the pipelines and
 * removing their fifos. Used by tests; live bridges are owned by adb's
 * session, not by the CLI's lifetime, and end with it.
 * @returns {void}
 */
function stopBridges() {
  for (const [key, bridge] of bridges) {
    bridges.delete(key);
    try { bridge.child.kill(); } catch (error) { /* already gone */ }
    try { fs.unlinkSync(bridge.fifo); } catch (error) { /* already gone */ }
  }
}

module.exports = { isLocalNetworkBlocked, bridgedTarget, stopBridges };
