const { connectDevice } = require('./connecting');
const { connectAndRemember } = require('../connection/connect');
const { chooseFixedPortDevice } = require('../cli/prompts');
const {
  getConnectedSerials,
  getTransports,
  getHardwareSerial,
  getDeviceModel,
  getWifiAddress,
  enableTcpip,
  disconnectDevice
} = require('../utils/adbUtils');
const { parseHostPort } = require('../utils/deviceUtils');
const { TCPIP_PORT: FIXED_PORT, CONNECTION_TYPES, connectionTypeOf } = require('../discovery/deviceKinds');
const { wait } = require('../utils/async');
const { t } = require('../i18n');


// adbd restarts when it changes mode, and the phone needs a moment before it listens again.
const RESTART_WAIT_MS = 2000;
const CONNECT_ATTEMPTS = 3;
const CONNECT_RETRY_WAIT_MS = 2000;

/**
 * Lists the connected phones, running the connect flow first when there are none.
 * @returns {Promise<string[]>} The adb serials.
 * @throws {Error} When no phone is connected even after trying to connect.
 */
async function findConnectedSerials() {
  let serials = await getConnectedSerials();
  if (serials.length === 0) {
    await connectDevice();
    serials = await getConnectedSerials();
  }
  if (serials.length === 0) throw new Error(t('fixedPortNoDevice'));
  return serials;
}

/**
 * Picks the phone to switch, asking only when several are connected.
 * @param {string[]} serials - The adb serials of the connected phones.
 * @returns {Promise<string>}
 */
async function chooseSerial(serials) {
  if (serials.length === 1) return serials[0];

  const devices = await Promise.all(serials.map(async serial => ({ serial, model: await getDeviceModel(serial) })));
  return chooseFixedPortDevice(devices);
}

/**
 * Connects to the TCP/IP port, retrying while adbd finishes restarting.
 * @param {string} address - IPv4 address of the phone.
 * @returns {Promise<void>}
 * @throws {Error} When the phone does not answer on port 5555.
 */
async function connectToFixedPort(address) {
  const device = { address, port: FIXED_PORT };
  await wait(RESTART_WAIT_MS);

  for (let attempt = 1; attempt <= CONNECT_ATTEMPTS; attempt++) {
    try {
      return await connectAndRemember(device);
    } catch (error) {
      if (attempt === CONNECT_ATTEMPTS) {
        throw new Error(`${error.message}\n${t('fixedPortFailed', { address, port: FIXED_PORT })}`, { cause: error });
      }
      await wait(CONNECT_RETRY_WAIT_MS);
    }
  }
}

/**
 * Closes the phone's other network connections once it answers on port 5555.
 *
 * Wireless debugging stays on after `adb tcpip`, on a new random port, and adb may reconnect to it
 * through mDNS. Two connections to one phone make every adb command without `-s` fail with
 * "more than one device", so only the TCP/IP one is kept.
 * @param {string} address - IPv4 address of the phone.
 * @returns {Promise<void>}
 */
async function dropDuplicateConnections(address) {
  const target = `${address}:${FIXED_PORT}`;
  const targetHardware = await getHardwareSerial(target);
  const others = (await getTransports())
    .filter(({ serial }) => serial !== target && connectionTypeOf(serial) !== CONNECTION_TYPES.usb);

  await Promise.all(others.map(async ({ serial, state }) => {
    const samePhone = state === 'device'
      ? targetHardware && await getHardwareSerial(serial) === targetHardware
      : parseHostPort(serial)?.address === address;
    if (samePhone) await disconnectDevice(serial);
  }));
}

function printFixedPortSummary(target) {
  console.log(t('fixedPortDone', { device: target }));
  console.log(t('fixedPortReconnect', { device: target }));
  console.log(t('fixedPortReboot'));
  console.log(t('fixedPortSecurity'));
}

/**
 * Switches one connected phone to adb's classic TCP mode on port 5555 and connects to it.
 *
 * Unlike Wireless debugging, whose port changes whenever the phone loses Wi-Fi, this port stays
 * the same until the phone restarts, so adb reconnects by itself after a network change.
 * @param {string} serial - The adb serial of the phone, over USB or the network.
 * @returns {Promise<void>}
 * @throws {Error} When the phone has no Wi-Fi address or does not answer on port 5555.
 */
async function switchSerialToTcpip(serial) {
  const current = parseHostPort(serial);
  if (current?.port === FIXED_PORT) {
    // Saving it makes `adb-qc -c` offer port 5555 instead of an old Wireless debugging one.
    await connectAndRemember(current);
    await dropDuplicateConnections(current.address);
    console.log(t('fixedPortAlready', { device: serial }));
    console.log(t('fixedPortReconnect', { device: serial }));
    return;
  }

  const address = await getWifiAddress(serial) || current?.address;
  if (!address) throw new Error(t('fixedPortNoWifi'));

  console.log(t('fixedPortSwitching', { device: serial, port: FIXED_PORT }));
  await enableTcpip(serial, FIXED_PORT);
  await connectToFixedPort(address);
  await dropDuplicateConnections(address);
  printFixedPortSummary(`${address}:${FIXED_PORT}`);
}

/**
 * `--tcpip`: switches a connected phone to TCP/IP mode, asking which one when there are several.
 * @returns {Promise<void>}
 * @throws {Error} When no phone is connected, it has no Wi-Fi address or it does not answer on port 5555.
 */
async function switchToFixedPort() {
  await switchSerialToTcpip(await chooseSerial(await findConnectedSerials()));
}

module.exports = { switchToFixedPort, switchSerialToTcpip };
