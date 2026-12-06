const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const BRIDGE_SETTLE_MS = 300;

const GATE_SIGNATURE =
  /No route to host|protocol fault \(couldn't read status message\)/;

const bridges = new Map();
let nextPort = 54200 + Math.floor(Math.random() * 500);

const isIp = value => /^\d+\.\d+\.\d+\.\d+$/.test(String(value || ''));

function isLocalNetworkBlocked(output) {
  return GATE_SIGNATURE.test(String(output || ''));
}

const settle = ms => new Promise(resolve => setTimeout(resolve, ms));

function spawnBridge(address, port) {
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

async function bridgedTarget(address, port) {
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

sweepStaleFifos();

process.on('exit', () => {
  // A live bridge outlives this process: it backs an active device session and
  // tears itself down when adb disconnects (nc -l exits, its peer dies on EPIPE).
  for (const bridge of bridges.values()) {
    if (bridge.child.exitCode === null) continue;
    try { fs.unlinkSync(bridge.fifo); } catch (error) { /* already gone */ }
  }
});

function stopBridges() {
  for (const [key, bridge] of bridges) {
    bridges.delete(key);
    try { bridge.child.kill(); } catch (error) { /* already gone */ }
    try { fs.unlinkSync(bridge.fifo); } catch (error) { /* already gone */ }
  }
}

module.exports = { isLocalNetworkBlocked, bridgedTarget, stopBridges };
