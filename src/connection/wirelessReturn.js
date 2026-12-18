const { connectAndRemember } = require('./connect');
const { findDeviceByPorts } = require('../discovery/portSearch');
const { CONNECT_SERVICE } = require('../discovery/serviceDiscovery');
const { CONNECTION_TYPES, connectionTypeOf, wirelessEndpointOf } = require('../discovery/deviceKinds');
const {
  disableTcpip,
  disconnectDevice,
  getAdbMdnsServices,
  getHardwareSerial,
  getTransports
} = require('../utils/adbUtils');
const { parseHostPort } = require('../utils/deviceUtils');
const { wait } = require('../utils/async');
const { t } = require('../i18n');

// After leaving TCP/IP mode, adb usually reconnects through mDNS within a few seconds.
const RECONNECT_WAIT_MS = 8000;
const RECONNECT_POLL_MS = 1000;

/**
 * Looks for an online Wireless debugging connection to the same phone.
 * @param {string} address - IPv4 address of the phone.
 * @param {string|null} hardwareSerial - The phone's serial number, to recognize it under an mDNS name.
 * @returns {Promise<import('../types').Device|null>} The phone with its current port.
 */
async function findWirelessConnection(address, hardwareSerial) {
  const online = (await getTransports())
    .filter(({ serial, state }) => state === 'device' && connectionTypeOf(serial) === CONNECTION_TYPES.wireless);
  if (online.length === 0) return null;

  const services = await getAdbMdnsServices(CONNECT_SERVICE);
  for (const { serial } of online) {
    const endpoint = wirelessEndpointOf(serial, services);
    if (endpoint?.address === address) return endpoint;
    // An mDNS connection without an announced service: the serial number tells whose it is.
    const unresolved = !endpoint && !parseHostPort(serial);
    if (unresolved && hardwareSerial && await getHardwareSerial(serial) === hardwareSerial) {
      return findDeviceByPorts(address);
    }
  }
  return null;
}

/**
 * Waits for adb to reconnect to the phone by itself through Wireless debugging.
 * @param {string} address - IPv4 address of the phone.
 * @param {string|null} hardwareSerial - The phone's serial number.
 * @returns {Promise<import('../types').Device|null>}
 */
async function waitForAutoReconnect(address, hardwareSerial) {
  const deadline = Date.now() + RECONNECT_WAIT_MS;
  while (Date.now() < deadline) {
    await wait(RECONNECT_POLL_MS);
    const found = await findWirelessConnection(address, hardwareSerial);
    if (found) return found;
  }
  return null;
}

/**
 * Takes a phone out of TCP/IP mode and goes back to Wireless debugging, which stays enabled on the
 * phone but listens on a new port. The new port is saved, replacing port 5555.
 * @param {string} serial - The `IP:5555` serial of the phone.
 * @returns {Promise<boolean>} Whether the phone is connected again through Wireless debugging.
 * @throws {Error} When the phone refuses to leave TCP/IP mode.
 */
async function returnToWirelessDebugging(serial) {
  const { address } = parseHostPort(serial);
  const hardwareSerial = await getHardwareSerial(serial);

  console.log(t('wirelessReturning', { device: serial }));
  await disableTcpip(serial);
  // The 5555 transport stays listed as offline until it is disconnected.
  await disconnectDevice(serial);

  let device = await waitForAutoReconnect(address, hardwareSerial);
  if (!device) {
    console.log(t('scanningPorts', { address }));
    device = await findDeviceByPorts(address);
  }
  if (!device) {
    console.error(t('wirelessNotFound'));
    return false;
  }

  await connectAndRemember(device);
  return true;
}

module.exports = { returnToWirelessDebugging };
