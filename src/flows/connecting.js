const { CONNECT_SERVICE, waitForServices } = require('../discovery/serviceDiscovery');
const { findDeviceByPorts, filterAvailableDevices } = require('../discovery/portSearch');
const { buildConnectChoices } = require('../discovery/connectChoices');
const { connectAndRemember } = require('../connection/connect');
const { chooseConnectOption, askAddress } = require('../cli/prompts');
const { getLastDevice, getSavedDevices, getKnownDevices } = require('../utils/configStore');
const { firstFound, wait } = require('../utils/async');
const { t } = require('../i18n');

/**
 * Finds the port of a phone by checking its ports, telling the user while it runs.
 * @param {string} address - IP address of the phone.
 * @returns {Promise<import('../types').Device|null>}
 */
async function searchPorts(address) {
  console.log(t('scanningPorts', { address }));
  const device = await findDeviceByPorts(address);
  if (!device) console.error(t('connectNotFound'));
  return device;
}

/**
 * Asks for "IP" or "IP:PORT" and finds the port when only the IP was typed.
 * @param {string|null} initial - Default value shown in the prompt.
 * @returns {Promise<import('../types').Device|null>}
 */
async function askForDevice(initial) {
  const target = await askAddress(initial);
  return target.port ? target : searchPorts(target.address);
}

// Share pending and successful handshakes, but let later rounds retry failures.
async function collectDevices(seconds, update, signal) {
  const probes = new Map();
  let announced = new Map();
  const candidates = getSavedDevices().filter(device => device.port);
  const available = new Set();
  const deadline = Date.now() + seconds * 1000;

  const refresh = () => update([...announced.values()], candidates.filter(item => available.has(item)));
  const checkAvailability = async (devices, saved = false) => {
    const results = await Promise.all(devices.map(async device => {
      if (signal.aborted) return null;
      const key = `${device.address}:${device.port}`;
      const [verified] = await filterAvailableDevices([device], probes);
      if (!verified) {
        probes.delete(key);
        return null;
      }
      if (signal.aborted) return null;
      if (saved) available.add(device);
      else announced.set(key, device);
      await refresh();
      return device;
    }));
    return results.filter(Boolean);
  };

  while (!signal.aborted && Date.now() < deadline) {
    const start = Date.now();
    const [devices] = await Promise.all([
      waitForServices(CONNECT_SERVICE, { maxRetries: 1, listenSeconds: 2, checkAvailability }),
      checkAvailability(candidates, true)
    ]);
    if (signal.aborted) return;
    // Prefer independent mDNS over the adb cache when both report the same phone.
    const current = new Map(devices.map(device => [`${device.address}:${device.port}`, device]));
    for (const [key, device] of announced) {
      if (!current.has(key)) current.set(key, device);
    }
    announced = current;
    await refresh();
    const pause = Math.min(start + 2000, deadline) - Date.now();
    if (pause > 0 && !signal.aborted) await wait(pause);
  }
}

async function chooseFromList() {
  const lastAddress = getLastDevice()?.address || null;
  const known = getKnownDevices();
  const seconds = 60;
  const choices = (discovered = [], saved = []) => buildConnectChoices({
    discovered, saved, lastAddress, known,
    labels: { lastUsed: t('lastUsed'), manualEntry: t('manualEntry') }
  });
  const choice = await chooseConnectOption(choices(), (refresh, signal) =>
    collectDevices(seconds, (devices, saved) => refresh(choices(devices, saved)), signal));
  if (choice.kind === 'manual') return askForDevice(lastAddress);
  return choice.device;
}

/**
 * Picks a phone without asking, for non-interactive use: the first one announced on the network
 * or, searched in parallel, the last one used.
 * @returns {Promise<import('../types').Device|null>}
 */
async function findAutomatically() {
  const lastAddress = getLastDevice()?.address || null;
  const controller = new AbortController();
  const searches = [
    waitForServices(CONNECT_SERVICE, { signal: controller.signal }).then(([device]) => device || null)
  ];
  if (lastAddress) searches.push(findDeviceByPorts(lastAddress, controller.signal));

  const device = await firstFound(searches);
  controller.abort();

  if (!device) console.log(t('noConnectDevices'));
  return device;
}

/**
 * `--connect`: finds a paired phone and connects to it.
 * @returns {Promise<void>}
 */
async function connectDevice() {
  if (!process.stdin.isTTY) console.log(t('searching'));
  const device = process.stdin.isTTY ? await chooseFromList() : await findAutomatically();
  if (device) await connectAndRemember(device);
}

module.exports = { connectDevice };
