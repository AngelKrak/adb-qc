const { deviceIdentity } = require('../utils/deviceIdentity');

/**
 * Picks one verified saved address per phone, giving priority to verified mDNS announcements.
 * @param {Array<Object>} saved - Verified saved phones, the last used first.
 * @param {Array<Object>} discovered - Verified phones announced on the network.
 * @param {Object} known - mDNS names and models, see {@link deviceIdentity}.
 * @returns {Array<Object>}
 */
function listableSavedDevices(saved, discovered, known) {
  const listed = new Set(discovered.flatMap(device => [device.address, device.deviceName]));
  return saved.filter(device => {
    const identity = deviceIdentity(device.address, known);
    if (listed.has(device.address) || listed.has(identity)) return false;
    listed.add(identity);
    return true;
  });
}

/**
 * Builds the choices shown when connecting to a device.
 * @param {Object} params
 * @param {Array<Object>} params.discovered - Verified devices announced on the network.
 * @param {Array<Object>} params.saved - Verified saved devices, the last used first.
 * @param {string|null} params.lastAddress - The address of the last connected device.
 * @param {{names: Object, models: Object}} params.known - mDNS names by IP and models by mDNS name or IP.
 * @param {Object} params.labels - Translated labels: {lastUsed, manualEntry}.
 * @returns {Array<{key: string, label: string, hint: string, kind: string, device: Object|null}>}
 *   kind is 'device' (connect right away) or 'manual' (ask for the address).
 */
function buildConnectChoices({ discovered, saved, lastAddress, known, labels }) {
  const { models = {} } = known;
  const modelOf = device => models[device.deviceName] || models[device.address] || '';
  const lastUsedOf = device => device.address === lastAddress && labels.lastUsed;
  const hintOf = (...parts) => parts.filter(Boolean).join(' · ');

  const names = new Set();
  const announced = discovered.filter(({ deviceName }) => {
    if (!deviceName) return true;
    if (names.has(deviceName)) return false;
    names.add(deviceName);
    return true;
  });
  const devices = [...announced, ...listableSavedDevices(saved, discovered, known)];
  const choices = devices.map(device => ({
    key: `${device.address}:${device.port}`,
    label: `${device.address}:${device.port}`,
    hint: hintOf(modelOf(device), device.deviceName, lastUsedOf(device)),
    kind: 'device',
    device
  }));

  choices.push({ key: 'manual', label: labels.manualEntry, hint: '', kind: 'manual', device: null });
  return choices;
}

module.exports = { buildConnectChoices };
