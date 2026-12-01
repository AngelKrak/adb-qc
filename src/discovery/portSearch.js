const { findAdbPort, isAdbPort, isHostOnline } = require('../utils/portScanner');
const { getSavedDevices } = require('../utils/configStore');

/**
 * Finds the Wireless debugging port of a phone by checking the ports of its IP address.
 *
 * Needed because some phones (e.g. OnePlus 13) never announce their connect port over mDNS.
 * The port saved from a previous connection is checked first, since it stays the same until
 * Wireless debugging is turned off.
 * @param {string} address - IP address of the phone.
 * @param {AbortSignal} [signal] - Stops the search when aborted.
 * @returns {Promise<import('../types').Device|null>} The phone with its port, or `null` if not found.
 */
async function findDeviceByPorts(address, signal) {
  const saved = getSavedDevices().find(device => device.address === address);
  const port = await findAdbPort(address, { preferredPort: saved?.port, signal });
  return port ? { address, port } : null;
}

/**
 * Port probed when no port was saved: any port works, a live host refuses it right away.
 */
const FALLBACK_PROBE_PORT = 5555;

/**
 * Checks a phone connected before: whether adbd still answers on its saved port, or at least
 * the phone is still on the network (its port changed), or it is gone.
 * @param {{address: string, port: number|null}} device - The saved phone.
 * @returns {Promise<'adb'|'online'|'offline'>}
 */
async function probeSavedDevice({ address, port }) {
  const [adb, online] = await Promise.all([
    port ? isAdbPort(address, port) : false,
    isHostOnline(address, port || FALLBACK_PROBE_PORT)
  ]);
  if (adb) return 'adb';
  return online ? 'online' : 'offline';
}

module.exports = { findDeviceByPorts, probeSavedDevice };
