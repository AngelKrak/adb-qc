const { execFile } = require('child_process');

const STATUS_TIMEOUT_MS = 3000;

/**
 * Lowercase and strip everything but letters and digits, so a phone model
 * name ("Pixel 11 Pro XL") can match a Tailscale hostname or DNS label
 * ("pixel-11-pro-xl") without character-by-character agreement.
 * @param {string} name - A phone name, hostname or DNS label.
 * @returns {string}
 */
function normalizeName(name) {
  return String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Picks the tailnet IPv4 of the peer that matches the wanted name.
 * Refuses to guess: zero matching peers or more than one matching peer
 * both return null, because the mDNS given_name is usually just the phone
 * model, which two identical phones (or similar peer hostnames) can share.
 * @param {Array<{HostName: string, DNSName: string, TailscaleIPs: string[]}>} peers - Peer objects from `tailscale status --json`.
 * @param {string} wantedName - The phone's mDNS given_name.
 * @returns {string|null} The peer's IPv4 tailnet address, or null.
 */
function peerIpFromPeers(peers, wantedName) {
  const wanted = normalizeName(wantedName);
  if (!wanted) return null;
  const matches = [];
  for (const peer of peers || []) {
    const host = normalizeName(peer && peer.HostName);
    const dnsLabel = normalizeName(String(peer && peer.DNSName || '').split('.')[0]);
    if (host === wanted || dnsLabel === wanted) matches.push(peer);
  }
  if (matches.length !== 1) return null;
  return (matches[0].TailscaleIPs || []).find(ip => /^\d+\.\d+\.\d+\.\d+$/.test(ip)) || null;
}

/**
 * Reads the machine's Tailscale peers once, as parsed JSON. Never throws:
 * a missing binary, a timeout or malformed output all resolve to an empty
 * peer list, which simply produces no tailnet match.
 * @param {{execFile?: Function}} [deps] - Overrides the execFile seam, used by tests.
 * @returns {Promise<Array<Object>>}
 */
function tailnetPeers(deps = {}) {
  return new Promise(resolve => {
    const exec = deps.execFile || execFile;
    exec('tailscale', ['status', '--json'], { timeout: STATUS_TIMEOUT_MS }, (error, stdout) => {
      if (error) return resolve([]);
      try {
        const status = JSON.parse(stdout);
        resolve(Object.values(status.Peer || {}));
      } catch (parseError) {
        resolve([]);
      }
    });
  });
}

module.exports = { peerIpFromPeers, tailnetPeers };
