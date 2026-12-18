const { switchSerialToTcpip } = require('./fixedPort');
const { returnToWirelessDebugging } = require('../connection/wirelessReturn');
const { chooseListedDevice, chooseDeviceAction } = require('../cli/prompts');
const { CONNECTION_TYPES, DEVICE_ACTIONS, connectionTypeOf, actionsFor } = require('../discovery/deviceKinds');
const { getTransports, getDeviceModel, disconnectDevice } = require('../utils/adbUtils');
const { t } = require('../i18n');

const TYPE_MESSAGES = {
  [CONNECTION_TYPES.tcpip]: 'typeTcpip',
  [CONNECTION_TYPES.wireless]: 'typeWireless',
  [CONNECTION_TYPES.usb]: 'typeUsb'
};

const ACTION_MESSAGES = {
  [DEVICE_ACTIONS.disconnect]: 'actionDisconnect',
  [DEVICE_ACTIONS.returnToWireless]: 'actionReturnWireless',
  [DEVICE_ACTIONS.switchToTcpip]: 'actionSwitchTcpip',
  [DEVICE_ACTIONS.back]: 'actionBack'
};

/**
 * Describes a device for the list: model (only when adb can read it), connection type and state.
 * @param {{serial: string, state: string}} transport
 * @returns {Promise<string>}
 */
async function describeTransport({ serial, state }) {
  const model = state === 'device' ? await getDeviceModel(serial) : null;
  const unavailable = state === 'device' ? null : state;
  return [model, t(TYPE_MESSAGES[connectionTypeOf(serial)]), unavailable].filter(Boolean).join(' · ');
}

/**
 * Runs the chosen action on a device.
 * @param {string} action - A value of {@link DEVICE_ACTIONS}.
 * @param {string} serial - The adb serial of the device.
 * @returns {Promise<void>}
 */
async function runDeviceAction(action, serial) {
  if (action === DEVICE_ACTIONS.disconnect) {
    await disconnectDevice(serial);
    console.log(t('deviceDisconnected', { device: serial }));
  } else if (action === DEVICE_ACTIONS.returnToWireless) {
    await returnToWirelessDebugging(serial);
  } else if (action === DEVICE_ACTIONS.switchToTcpip) {
    await switchSerialToTcpip(serial);
  }
}

/**
 * Asks what to do with one device and does it.
 * @param {{serial: string, state: string}} transport
 * @returns {Promise<void>}
 */
async function manageDevice({ serial, state }) {
  const actions = actionsFor(connectionTypeOf(serial), state)
    .map(value => ({ label: t(ACTION_MESSAGES[value]), value }));
  const action = await chooseDeviceAction(serial, actions);

  try {
    await runDeviceAction(action, serial);
  } catch (error) {
    // A failed action must not close the list; a cancelled prompt rejects without an error.
    if (!error) throw error;
    console.error(`❌ ${error.message || error}`);
  }
}

/**
 * `--devices`: lists the devices adb knows about and lets the user disconnect them or change
 * their mode. The list is shown again after each action, until the user exits.
 * @returns {Promise<void>}
 */
async function manageDevices() {
  for (;;) {
    const transports = await getTransports();
    if (transports.length === 0) {
      console.log(t('devicesNone'));
      return;
    }

    const hints = await Promise.all(transports.map(describeTransport));
    const listed = transports.map((transport, index) => ({ serial: transport.serial, hint: hints[index] }));
    const serial = await chooseListedDevice(listed);
    if (!serial) return;

    await manageDevice(transports.find(transport => transport.serial === serial));
  }
}

module.exports = { manageDevices };
