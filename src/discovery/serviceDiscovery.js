const mDnsSd = require('node-dns-sd');
const dnsSdCli = require('../utils/dnsSdCli');
const { getDevice } = require('../utils/deviceUtils');
const { getAdbMdnsServices } = require('../utils/adbUtils');
const { wait } = require('../utils/async');

/**
 * On darwin, own Multicast DNS goes through the system's `dns-sd` command
 * (backed by mDNSResponder) instead of node-dns-sd: mDNSResponder keeps
 * seeing phones when the Local Network permission blocks this process, which
 * silently blocks raw multicast sockets before a pairing can be observed.
 * @type {{ discover: (params: { name: string, wait?: number }) => Promise<Array<Object>> }}
 */
const mdnsQuery = process.platform === 'darwin' ? dnsSdCli : mDnsSd;

/** mDNS service announced while a phone shows a pairing code or scans a QR code. */
const PAIRING_SERVICE = '_adb-tls-pairing._tcp';

/** mDNS service announced by a phone with Wireless debugging on, for `adb connect`. */
const CONNECT_SERVICE = '_adb-tls-connect._tcp';

/**
 * Finds the announced services of a type, through the adb server and our own mDNS query.
 * @param {string} serviceType - {@link PAIRING_SERVICE} or {@link CONNECT_SERVICE}.
 * @param {function(import('../types').Device): boolean} isWanted - Filter for the wanted devices.
 * @param {number} listenSeconds - How long our own mDNS query listens for answers.
 * @param {function(Array<import('../types').Device>): Promise<Array<import('../types').Device>>} [checkAvailability]
 *   Verifies candidates from both sources as each source finishes.
 * @returns {Promise<Array<import('../types').Device>>} The wanted devices, without duplicates.
 */
async function findServices(serviceType, isWanted, listenSeconds, checkAvailability) {
  const isUsable = device => Boolean(device.address && device.port) && isWanted(device);

  // adb can answer immediately. For the interactive list, prefer the independent mDNS results
  // because they reflect the current search and can include the preferred Tailscale address.
  const mdnsSearch = mdnsQuery.discover({ name: `${serviceType}.local`, wait: listenSeconds })
    .then(list => list.map(service => getDevice(service, serviceType)).filter(isUsable))
    .catch(() => []);
  const adbSearch = getAdbMdnsServices(serviceType).then(list => list.filter(isUsable));
  let services;
  if (checkAvailability) {
    services = (await Promise.all([
      mdnsSearch.then(checkAvailability),
      adbSearch.then(checkAvailability)
    ])).flat();
  } else {
    const adbServices = await adbSearch;
    services = adbServices.length ? adbServices : await mdnsSearch;
  }

  const devices = new Map();
  services.forEach(device => {
    const key = `${device.address}:${device.port}`;
    if (!devices.has(key)) devices.set(key, device);
  });
  return [...devices.values()];
}

/**
 * Searches announced services repeatedly until a wanted device shows up or the retries run out.
 * @param {string} serviceType - {@link PAIRING_SERVICE} or {@link CONNECT_SERVICE}.
 * @param {Object} [options]
 * @param {function(import('../types').Device): boolean} [options.isWanted] - Filter for the wanted devices.
 * @param {number} [options.maxRetries] - Number of searches; each one takes up to listenSeconds.
 * @param {number} [options.listenSeconds] - How long each search listens for mDNS answers.
 * @param {number} [options.retryDelay] - Pause between searches in milliseconds.
 * @param {function(Array<import('../types').Device>): Promise<Array<import('../types').Device>>} [options.checkAvailability]
 *   Verifies candidates from both sources as each source finishes.
 * @param {AbortSignal} [options.signal] - Stops the search when aborted.
 * @returns {Promise<Array<import('../types').Device>>} The wanted devices, or an empty list.
 */
async function waitForServices(serviceType, { isWanted = () => true, maxRetries = 5, listenSeconds = 3, retryDelay = 1000, checkAvailability, signal } = {}) {
  for (let retry = 0; retry < maxRetries && !signal?.aborted; retry++) {
    if (retry > 0) await wait(retryDelay);

    const devices = await findServices(serviceType, isWanted, listenSeconds, checkAvailability);
    if (devices.length > 0) return devices;
  }
  return [];
}

module.exports = { PAIRING_SERVICE, CONNECT_SERVICE, waitForServices };
