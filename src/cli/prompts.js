const { Select, Input } = require('enquirer');
const { parsePort, parseHostPort } = require('../utils/deviceUtils');
const { t } = require('../i18n');

/**
 * Runs a Select prompt whose answer is the `value` of the chosen option.
 * @template T
 * @param {string} message - The question.
 * @param {Array<{label: string, hint?: string, value: T}>} options - The options, in order.
 * @returns {Promise<T>}
 */
async function select(message, options) {
  // Enquirer prints the chosen name after answering, so the label doubles as the identifier.
  const choices = options.map(option => ({ name: option.label, hint: option.hint }));
  const label = await new Select({ name: 'choice', message, choices }).run();
  return options.find(option => option.label === label).value;
}

/**
 * Asks which action to run.
 * @returns {Promise<string>} An action key, e.g. `qr_connect`.
 */
function chooseAction() {
  return select(t('menuTitle'), [
    { label: t('menuDevices'), value: 'devices' },
    { label: t('menuQr'), value: 'qr' },
    { label: t('menuQrConnect'), value: 'qr_connect' },
    { label: t('menuPair'), value: 'pair' },
    { label: t('menuPairConnect'), value: 'pair_connect' },
    { label: t('menuFixedPort'), value: 'fixed_port' },
    { label: t('menuConnect'), value: 'connect' }
  ]);
}

/**
 * Asks which connected phone to switch to TCP/IP mode.
 * @param {Array<{serial: string, model: string|null}>} devices - Phones connected to adb.
 * @returns {Promise<string>} The adb serial of the chosen phone.
 */
function chooseFixedPortDevice(devices) {
  return select(t('selectFixedPort'), devices.map(({ serial, model }) => ({
    label: serial,
    hint: model || '',
    value: serial
  })));
}

/**
 * Asks which listed device to manage.
 * @param {Array<{serial: string, hint: string}>} devices - The devices, with the text shown next to each serial.
 * @returns {Promise<string|null>} The adb serial, or `null` to leave the list.
 */
function chooseListedDevice(devices) {
  return select(t('devicesSelect'), [
    ...devices.map(({ serial, hint }) => ({ label: serial, hint, value: serial })),
    { label: t('devicesExit'), value: null }
  ]);
}

/**
 * Asks what to do with a listed device.
 * @param {string} serial - The adb serial of the device, shown in the question.
 * @param {Array<{label: string, value: string}>} actions - The actions, in order.
 * @returns {Promise<string>} The `value` of the chosen action.
 */
function chooseDeviceAction(serial, actions) {
  return select(t('deviceActionsTitle', { device: serial }), actions);
}

/**
 * Asks which phone to pair when more than one shows a pairing code.
 * @param {Array<import('../types').Device>} devices - Phones announcing the pairing service.
 * @returns {Promise<import('../types').Device>}
 */
async function choosePairingDevice(devices) {
  if (devices.length === 1) return devices[0];

  return select(t('selectPair'), devices.map(device => ({
    label: `${device.address}:${device.port}`,
    hint: device.deviceName || '',
    value: device
  })));
}

// Keep the selected endpoint focused as new results arrive.
async function chooseConnectOption(initial, search) {
  const controller = new AbortController();
  const rows = options => options.map(({ label, hint }) => ({ name: label, hint }));
  let choices = initial;
  let searching = true;
  const prompt = new Select({
    name: 'choice',
    message: () => searching && !prompt.state.submitted ? t('searchingLive') : t('selectConnect'),
    choices: rows(initial)
  });
  const stopped = () => controller.signal.aborted || prompt.state.submitted || prompt.state.cancelled;
  let pending = Promise.resolve();
  const refresh = next => {
    pending = pending.then(async () => {
      if (stopped()) return;
      if (next.length === choices.length && next.every(({ label, hint }, index) =>
        label === choices[index].label && hint === choices[index].hint)) {
        choices = next;
        return;
      }
      const items = await prompt.toChoices(rows(next));
      if (stopped()) return;
      const focused = choices.length > 1 && prompt.focused?.name;
      prompt.choices = items;
      prompt.index = Math.max(0, items.findIndex(item => item.name === focused));
      choices = next;
      await prompt.render();
    });
    return pending;
  };

  prompt.once('run', () => {
    search(refresh, controller.signal).then(async () => {
      if (stopped()) return;
      searching = false;
      if (choices.length === 1) await prompt.submit();
      else await prompt.render();
    }).catch(error => prompt.cancel(error));
  });
  try {
    const label = await prompt.run();
    return choices.find(choice => choice.label === label);
  } finally {
    controller.abort();
  }
}

/**
 * Asks for the 6-digit pairing code shown on the phone.
 * @returns {Promise<string>}
 */
async function askPairingCode() {
  const code = await new Input({
    name: 'code',
    message: t('enterCode'),
    validate: value => /^\d{6}$/.test(value.trim()) || t('invalidCode')
  }).run();
  return code.trim();
}

/**
 * Asks for "IP" or "IP:PORT".
 * @param {string|null} initial - Default value, e.g. the last used address.
 * @returns {Promise<{address: string, port: number|null}>}
 */
async function askAddress(initial) {
  const value = await new Input({
    name: 'address',
    message: t('enterAddress'),
    initial: initial || '',
    validate: input => parseHostPort(input) !== null || t('invalidAddress')
  }).run();
  return parseHostPort(value);
}

/**
 * Asks for the connect port shown in the phone's Wireless debugging screen.
 * @param {string} address - IP address of the phone, shown in the question.
 * @returns {Promise<number>}
 */
async function askPort(address) {
  const value = await new Input({
    name: 'port',
    message: t('enterPort', { address }),
    validate: input => parsePort(input) !== null || t('invalidPort')
  }).run();
  return parsePort(value);
}

module.exports = {
  chooseAction,
  chooseFixedPortDevice,
  chooseListedDevice,
  chooseDeviceAction,
  choosePairingDevice,
  chooseConnectOption,
  askPairingCode,
  askAddress,
  askPort
};
