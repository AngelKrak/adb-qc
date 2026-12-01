const fs = require('fs');
const os = require('os');
const path = require('path');
const { staleAddressesOf } = require('./deviceIdentity');

const CONFIG_FILE = path.join(os.homedir(), '.config', 'adb-qc', 'config.json');

/**
 * Reads the saved config. Never throws: returns an empty object on any error.
 * @returns {Object}
 */
function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
  } catch (error) {
    return {};
  }
}

/**
 * Saves the config. Never throws: saving it is only a convenience.
 * @param {Object} config - The config to save.
 */
function writeConfig(config) {
  try {
    fs.mkdirSync(path.dirname(CONFIG_FILE), { recursive: true });
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
  } catch (error) {
    // Ignore: the tool works without a saved config.
  }
}

/**
 * Returns the last connected device.
 * @returns {{address: string, port: number|null}|null}
 */
function getLastDevice() {
  const { lastAddress, lastPort } = readConfig();
  return lastAddress ? { address: lastAddress, port: lastPort || null } : null;
}

/**
 * Saves the last connected device.
 * @param {{address: string, port: number}} device - The device.
 */
function saveLastDevice({ address, port }) {
  const config = readConfig();
  const ports = { ...config.ports, [address]: port };
  writeConfig({ ...config, lastAddress: address, lastPort: port, ports });
}

/**
 * Returns every device connected before, the last one first.
 * @returns {Array<{address: string, port: number|null}>}
 */
function getSavedDevices() {
  const { lastAddress, lastPort, ports = {} } = readConfig();
  const saved = { ...ports };
  if (lastAddress) saved[lastAddress] = lastPort || saved[lastAddress] || null;

  return Object.entries(saved)
    .map(([address, port]) => ({ address, port: port || null }))
    .sort((a, b) => (b.address === lastAddress) - (a.address === lastAddress));
}

/**
 * Returns the known device models, by mDNS name or IP address.
 * @returns {Object<string, string>}
 */
function getDeviceModels() {
  return readConfig().models || {};
}

/**
 * Saves the model of a device under the given keys (mDNS name and/or IP address).
 * @param {string[]} keys - The keys to save the model under.
 * @param {string} model - The device model, e.g. 'CPH2653'.
 */
function saveDeviceModel(keys, model) {
  const config = readConfig();
  const models = { ...config.models };
  keys.filter(Boolean).forEach(key => {
    models[key] = model;
  });
  writeConfig({ ...config, models });
}

/**
 * Returns what is known about each device: mDNS names by IP address and models.
 * @returns {{names: Object<string, string>, models: Object<string, string>}}
 */
function getKnownDevices() {
  const { names = {}, models = {} } = readConfig();
  return { names, models };
}

/**
 * Saves the mDNS name of the phone at an address, and forgets the addresses it had before,
 * so a phone whose IP changed is not listed once per old IP.
 * @param {string} address - The current IP address of the phone.
 * @param {string} name - Its mDNS name, e.g. 'adb-1ef6d377-UtpUVU'.
 */
function saveDeviceName(address, name) {
  const config = readConfig();
  const names = { ...config.names, [address]: name };
  const ports = { ...config.ports };
  const models = { ...config.models };

  const stale = staleAddressesOf(name, address, Object.keys(ports), { names, models });
  stale.forEach(oldAddress => {
    delete ports[oldAddress];
    delete models[oldAddress];
    delete names[oldAddress];
  });
  writeConfig({ ...config, names, ports, models });
}

/**
 * Returns the last answer of the npm registry about the latest version.
 * @returns {{checkedAt: number, latest: string}|null}
 */
function getUpdateCheck() {
  return readConfig().updateCheck || null;
}

/**
 * Saves the answer of the npm registry about the latest version.
 * @param {{checkedAt: number, latest: string}} updateCheck - When it was checked and the version found.
 */
function saveUpdateCheck(updateCheck) {
  writeConfig({ ...readConfig(), updateCheck });
}

module.exports = {
  getLastDevice,
  saveLastDevice,
  getSavedDevices,
  getDeviceModels,
  saveDeviceModel,
  getKnownDevices,
  saveDeviceName,
  getUpdateCheck,
  saveUpdateCheck,
};
