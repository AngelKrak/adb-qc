const childProcess = require('child_process');
const dns = require('dns');

const LOOKUP_TIMEOUT_MS = 5000;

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
  const kind = /^\S+\s+Add/.test(line) ? 'add' : (/^\S+\s+Rmv/.test(line) ? 'rmv' : null);
  if (!kind) return null;
  const at = line.indexOf(`${service}.`);
  if (at === -1) return null;
  const instance = line.slice(at + `${service}.`.length).trim();
  return instance ? { instance, kind } : null;
}

/**
 * Resolves one announced instance with `dns-sd -L` into an address and port.
 * The same spawn function the browse used must be passed in, so the caller
 * controls all child processes from one place.
 * @param {string} instance - The mDNS instance name, e.g. 'adb-9ba13e32-dQqyGX'.
 * @param {{service: string, domain: string}} parts - From parseServiceName.
 * @param {Function} spawnFn - The spawn function to use for the lookup child.
 * @param {import('child_process').ChildProcess[]} children - Live children; the lookup is added so the caller can kill it.
 * @returns {Promise<{fqdn: string, address: string, port: number}|null>}
 */
function resolveInstance(instance, parts, spawnFn, children) {
  return new Promise(resolve => {
    const child = spawnFn('dns-sd', ['-L', instance, parts.service, parts.domain]);
    children.push(child);
    let output = '';
    let settled = false;

    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      child.kill();
      const reached = /can be reached at (\S+?):(\d+) /.exec(output);
      if (!reached) return resolve(null);
      const fqdn = reached[1].replace(/\.$/, '');
      dns.lookup(fqdn, { family: 4 }, (err, address) => {
        if (err || !/^\d+\.\d+\.\d+\.\d+$/.test(address || '')) return resolve(null);
        resolve({ fqdn, address, port: Number(reached[2]) });
      });
    };

    const timer = setTimeout(finish, LOOKUP_TIMEOUT_MS);
    child.stdout.on('data', chunk => {
      if (settled) return;
      output += chunk;
      if (/can be reached at /.test(output)) finish();
    });
    child.on('error', () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(null);
    });
  });
}

/**
 * Finds phones of the wanted service type with the `dns-sd` CLI. Preferred
 * over node-dns-sd on darwin: dns-sd talks to mDNSResponder, which keeps
 * seeing phones when the Local Network permission blocks this process.
 * Browse and resolve children are all killed when the search ends.
 * @param {{name: string, wait?: number}} params - The service name and the listen time in seconds.
 * @param {{spawn?: Function}} [deps] - Overrides for the child_process seam, used by tests.
 * @returns {Promise<Array<{fqdn: string, address: string, service: Object, packet: Object}>>}
 */
async function discover(params, deps = {}) {
  const spawnDnsSd = deps.spawn || childProcess.spawn;
  const trackedSpawn = (cmd, args) => {
    const child = spawnDnsSd(cmd, args);
    children.push(child);
    return child;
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
    const finish = () => {
      killAll();
      resolve([...seen.values()].filter(Boolean));
    };
    const seen = new Map();
    setTimeout(finish, waitMs);

    const browse = trackedSpawn('dns-sd', ['-B', parts.service, parts.domain]);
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
        resolveInstance(instance, parts, spawnDnsSd, children)
          .then(resolved => {
            if (!resolved) { seen.delete(instance); return; }
            seen.set(instance, {
              fqdn: `${resolved.fqdn}.`,
              address: resolved.address,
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
      killAll();
      resolve([]);
    });
  });
}

module.exports = { discover, parseServiceName, parseBrowseLine };
