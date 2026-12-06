const { spawn } = require('child_process');
const dns = require('dns');

const LOOKUP_TIMEOUT_MS = 5000;

function parseServiceName(name) {
  const match = /^(.+?)\.local\.?$/.exec(String(name || '').trim());
  return match ? { service: match[1], domain: 'local.' } : null;
}

function parseBrowseLine(line, service) {
  const kind = /^\S+\s+Add/.test(line) ? 'add' : (/^\S+\s+Rmv/.test(line) ? 'rmv' : null);
  if (!kind) return null;
  const at = line.indexOf(`${service}.`);
  if (at === -1) return null;
  const instance = line.slice(at + `${service}.`.length).trim();
  return instance ? { instance, kind } : null;
}

function resolveInstance(instance, parts, deps) {
  return new Promise(resolve => {
    const child = deps.spawn('dns-sd', ['-L', instance, parts.service, parts.domain]);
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

async function discover(params, deps = {}) {
  const spawnDnsSd = deps.spawn || spawn;
  const parts = parseServiceName(params && params.name);
  const waitMs = (params && params.wait ? params.wait : 3) * 1000 + 250;
  if (!parts) return [];

  return new Promise(resolve => {
    const browse = spawnDnsSd('dns-sd', ['-B', parts.service, parts.domain]);
    const seen = new Map();
    const children = [browse];

    const killAll = () => {
      for (const child of children) {
        try { child.kill(); } catch (error) { /* already gone */ }
      }
    };
    const finish = () => {
      killAll();
      resolve([...seen.values()].filter(Boolean));
    };
    setTimeout(finish, waitMs);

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
        resolveInstance(instance, parts, { spawn: deps.spawn }).then(resolved => {
          if (!resolved) { seen.delete(instance); return; }
          if (process.env.ADBQC_SHIM_DEBUG) {
            console.error(`[dns-sd-cli] instance=${instance} lan=${resolved.address}`);
          }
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
        });
      }
    });
    browse.on('error', () => {
      killAll();
      resolve([]);
    });
  });
}

module.exports = { discover, parseServiceName, parseBrowseLine };
