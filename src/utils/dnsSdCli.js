const childProcess = require('child_process');
const dns = require('dns');
const { peerIpFromPeers, tailnetPeers } = require('./tailscale');

const LOOKUP_TIMEOUT_MS = 5000;
const TXT_GRACE_MS = 500;
const REACHED_ADDRESS = /can be reached at (\S+?):(\d+) /;

/**
 * Splits "<service>.local" into { service, domain }.
 * Returns null for anything that is not a .local service name.
 * @param {string} name - The mDNS service name, e.g. '_adb-tls-connect._tcp.local'.
 * @returns {{service: string, domain: string}|null}
 */
function parseServiceName(name) {
  const match = /^(.+?)\.local\.?$/.exec(String(name || '').trim());
  return match ? { service: match[1], domain: 'local.' } : null;
}

/**
 * Reads one stdout line of `dns-sd -B`: an Add or Rmv event for the wanted
 * service. Phones withdraw their announcement (Rmv) whenever wireless
 * debugging pauses, and re-announce with a fresh connect port afterwards,
 * so distinguish both from the headers and from other services.
 * @param {string} line - One stdout line of the browse output.
 * @param {string} service - The service type without domain, e.g. '_adb-tls-connect._tcp'.
 * @returns {{instance: string, kind: string}|null}
 */
function parseBrowseLine(line, service) {
  // dns-sd space-pads timestamps before 10:00 (the hour is one digit wide),
  // so the line can start with whitespace and never with the timestamp.
  const kind = /^\s*\S+\s+Add/.test(line) ? 'add' : (/^\s*\S+\s+Rmv/.test(line) ? 'rmv' : null);
  if (!kind) return null;
  const at = line.indexOf(`${service}.`);
  if (at === -1) return null;
  const instance = line.slice(at + `${service}.`.length).trim();
  return instance ? { instance, kind } : null;
}

/**
 * Extracts the phone's given_name from the TXT lines of `dns-sd -L`.
 * dns-sd prints display names with backslash-escaped spaces, and the
 * TXT record continues on the same line after a plain space, so the first
 * unescaped space ends the value. Anything absent is an empty string.
 * @param {string} output - The accumulated lookup output.
 * @returns {string}
 */
function givenNameFromTxt(output) {
  const at = output.indexOf('given_name=');
  if (at === -1) return '';
  const rest = output.slice(at + 'given_name='.length);
  const token = rest.split(/(?<!\\) /)[0];
  return token.replace(/\\(.)/g, '$1');
}

/**
 * Resolves one announced instance with `dns-sd -L` into address, port and
 * the phone's given_name. Waits briefly for a separate TXT line when Tailscale matching needs it.
 * @param {string} instance - The mDNS instance name, e.g. 'adb-9ba13e32-dQqyGX'.
 * @param {{service: string, domain: string}} parts - From parseServiceName.
 * @param {Function} spawnFn - The spawn function to use for the lookup child.
 * @param {import('child_process').ChildProcess[]} children - Live children; the lookup is added so the caller can kill it.
 * @param {boolean} wantTailnet - Whether the phone's given_name is needed.
 * @returns {Promise<{fqdn: string, address: string, port: number, givenName: string}|null>}
 */
function resolveInstance(instance, parts, spawnFn, children, wantTailnet) {
  return new Promise(resolve => {
    const child = spawnFn('dns-sd', ['-L', instance, parts.service, parts.domain]);
    children.push(child);
    let output = '';
    let settled = false;
    let graceTimer = null;

    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (graceTimer) clearTimeout(graceTimer);
      child.kill();
      const reached = REACHED_ADDRESS.exec(output);
      if (!reached) return resolve(null);
      const fqdn = reached[1].replace(/\.$/, '');
      dns.lookup(fqdn, { family: 4 }, (err, address) => {
        if (err || !/^\d+\.\d+\.\d+\.\d+$/.test(address || '')) return resolve(null);
        resolve({ fqdn, address, port: Number(reached[2]), givenName: givenNameFromTxt(output) });
      });
    };

    const timer = setTimeout(finish, LOOKUP_TIMEOUT_MS);
    child.stdout.on('data', chunk => {
      if (settled) return;
      output += chunk;
      if (!REACHED_ADDRESS.test(output)) return;
      if (!wantTailnet || givenNameFromTxt(output)) return finish();
      if (!graceTimer) graceTimer = setTimeout(finish, TXT_GRACE_MS);
    });
    child.on('error', () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (graceTimer) clearTimeout(graceTimer);
      resolve(null);
    });
  });
}

/**
 * Finds phones of the wanted service type with the `dns-sd` CLI. Preferred
 * over node-dns-sd on darwin: dns-sd talks to mDNSResponder, which keeps
 * seeing phones when the Local Network permission blocks this process.
 * Browse and resolve children are all killed when the search ends.
 *
 * With ADB_QC_PREFER_TAILNET=1 in the environment, a phone whose given_name
 * matches exactly one Tailscale peer of this machine is answered at the
 * peer's tailnet address (the mDNS port is kept); otherwise the LAN address
 * is used. Tailscale is consulted once per search, only when the flag is on.
 * @param {{name: string, wait?: number}} params - The service name and the listen time in seconds.
 * @param {{spawn?: Function, execFile?: Function}} [deps] - Overrides for the child_process seams, used by tests.
 * @returns {Promise<Array<{fqdn: string, address: string, service: Object, packet: Object}>>}
 */
async function discover(params, deps = {}) {
  const spawnDnsSd = deps.spawn || childProcess.spawn;
  const wantTailnet = process.env.ADB_QC_PREFER_TAILNET === '1';
  let peersPromise = null;
  const peersOf = () => {
    if (!peersPromise) peersPromise = tailnetPeers(deps);
    return peersPromise;
  };
  const parts = parseServiceName(params && params.name);
  const waitMs = (params && params.wait ? params.wait : 3) * 1000 + 250;
  if (!parts) return [];

  const children = [];
  return new Promise(resolve => {
    const killAll = () => {
      for (const child of children) {
        try { child.kill(); } catch (error) { /* already gone */ }
      }
    };
    // The CLI may exit as soon as a live selection connects.
    process.once('exit', killAll);
    const finish = () => {
      process.off('exit', killAll);
      killAll();
      resolve([...seen.values()].filter(Boolean));
    };
    const seen = new Map();
    setTimeout(finish, waitMs);

    const browse = spawnDnsSd('dns-sd', ['-B', parts.service, parts.domain]);
    children.push(browse);
    let buffer = '';
    browse.stdout.on('data', chunk => {
      buffer += chunk;
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        const event = parseBrowseLine(line, parts.service);
        if (!event) continue;
        const { instance, kind } = event;
        if (kind === 'rmv') { seen.delete(instance); continue; }
        resolveInstance(instance, parts, spawnDnsSd, children, wantTailnet)
          .then(async resolved => {
            if (!resolved) { seen.delete(instance); return; }
            const tailnetIp = wantTailnet ? peerIpFromPeers(await peersOf(), resolved.givenName) : null;
            const address = tailnetIp || resolved.address;
            seen.set(instance, {
              fqdn: `${resolved.fqdn}.`,
              address,
              service: { name: instance, type: parts.service, domain: parts.domain, port: resolved.port },
              packet: {
                answers: [
                  { type: 'PTR', name: `${parts.service}.local.`, rdata: `${instance}.${parts.service}.local.` },
                  { type: 'SRV', name: `${instance}.${parts.service}.local.`, rdata: { port: resolved.port } }
                ]
              }
            });
          })
          .catch(() => { seen.delete(instance); });
      }
    });
    browse.on('error', () => {
      process.off('exit', killAll);
      killAll();
      resolve([]);
    });
  });
}

module.exports = { discover, parseServiceName, parseBrowseLine, givenNameFromTxt };
