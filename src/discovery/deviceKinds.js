const { parseHostPort } = require('../utils/deviceUtils');

const TCPIP_PORT = 5555;

/**
 * How a device is connected to adb.
 */
const CONNECTION_TYPES = {
  tcpip: 'tcpip',
  wireless: 'wireless',
  usb: 'usb'
};

/**
 * What can be done with a listed device.
 */
const DEVICE_ACTIONS = {
  disconnect: 'disconnect',
  returnToWireless: 'return_wireless',
  switchToTcpip: 'switch_tcpip',
  back: 'back'
};

/**
 * Tells how a device is connected from its adb serial.
 * @param {string} serial - The adb serial, e.g. '192.168.1.19:5555' or 'adb-1ef6d377-UtpUVU._adb-tls-connect._tcp'.
 * @returns {'tcpip'|'wireless'|'usb'}
 */
function connectionTypeOf(serial) {
  const endpoint = parseHostPort(serial);
  if (endpoint?.port === TCPIP_PORT) return CONNECTION_TYPES.tcpip;
  if (endpoint?.port || serial.includes('._adb-tls-connect')) return CONNECTION_TYPES.wireless;
  return CONNECTION_TYPES.usb;
}

/**
 * Lists the actions offered for a device, ending with the one that goes back to the list.
 * Switching modes needs a device adb can talk to, so it is not offered while it is offline.
 * @param {'tcpip'|'wireless'|'usb'} type - The connection type, from {@link connectionTypeOf}.
 * @param {string} state - The adb state, e.g. 'device', 'offline' or 'unauthorized'.
 * @returns {string[]} Values of {@link DEVICE_ACTIONS}.
 */
function actionsFor(type, state) {
  const actions = [];
  const online = state === 'device';

  if (type !== CONNECTION_TYPES.usb) actions.push(DEVICE_ACTIONS.disconnect);
  if (online && type === CONNECTION_TYPES.tcpip) actions.push(DEVICE_ACTIONS.returnToWireless);
  if (online && type !== CONNECTION_TYPES.tcpip) actions.push(DEVICE_ACTIONS.switchToTcpip);
  actions.push(DEVICE_ACTIONS.back);
  return actions;
}

/**
 * Finds the address and port of a Wireless debugging connection.
 * @param {string} serial - An `IP:PORT` serial or an mDNS one.
 * @param {Array<import('../types').Device>} services - Connect services announced on the network.
 * @returns {{address: string, port: number}|null} Null when the serial is not wireless or its service is not announced.
 */
function wirelessEndpointOf(serial, services) {
  if (connectionTypeOf(serial) !== CONNECTION_TYPES.wireless) return null;

  const endpoint = parseHostPort(serial);
  if (endpoint) return endpoint;

  const service = services.find(item => serial.startsWith(`${item.deviceName}.`));
  return service ? { address: service.address, port: service.port } : null;
}

module.exports = { TCPIP_PORT, CONNECTION_TYPES, DEVICE_ACTIONS, connectionTypeOf, actionsFor, wirelessEndpointOf };
