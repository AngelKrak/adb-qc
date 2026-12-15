const { findAdbPort, isAdbPort } = require('../utils/portScanner');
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
 * Checks that each candidate currently answers the ADB handshake on its connect port.
 * @param {import('../types').Device[]} devices - Discovered or saved devices.
 * @param {Map<string, Promise<boolean>>} [probes] - Shared probes for this search only.
 * @returns {Promise<import('../types').Device[]>}
 */
async function filterAvailableDevices(devices, probes = new Map()) {
  const available = await Promise.all(devices.map(({ address, port }) => {
    const key = `${address}:${port}`;
    if (!probes.has(key)) probes.set(key, isAdbPort(address, port));
    return probes.get(key);
  }));
  return devices.filter((device, index) => available[index]);
}

module.exports = { findDeviceByPorts, filterAvailableDevices };
