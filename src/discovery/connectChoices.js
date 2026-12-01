const { deviceIdentity } = require('../utils/deviceIdentity');

const STATUS_RANK = { adb: 0, online: 1 };

/**
 * Picks the saved phones worth listing: the ones still on the network, once per phone (a phone
 * that got new IPs keeps its old ones saved), and not the ones already announced over mDNS.
 * @param {Array<Object>} saved - Saved phones with their probe status, the last used first.
 * @param {Array<Object>} discovered - Phones announced on the network.
 * @param {Object} known - mDNS names and models, see {@link deviceIdentity}.
 * @returns {Array<Object>}
 */
function listableSavedDevices(saved, discovered, known) {
  const announced = new Set(discovered.flatMap(device => [device.address, device.deviceName]));
  const bestByPhone = new Map();

  saved
    .filter(device => device.status !== 'offline')
    .filter(device => !announced.has(device.address) && !announced.has(deviceIdentity(device.address, known)))
    .forEach(device => {
      const identity = deviceIdentity(device.address, known);
      const best = bestByPhone.get(identity);
      if (!best || STATUS_RANK[device.status] < STATUS_RANK[best.status]) bestByPhone.set(identity, device);
    });

  const listed = new Set(bestByPhone.values());
  return saved.filter(device => listed.has(device));
}

/**
 * Builds the choices shown when connecting to a device.
 * @param {Object} params
 * @param {Array<Object>} params.discovered - Devices announced on the network.
 * @param {Array<Object>} params.saved - Devices connected before ({address, port, status}), the
 *   last used first. status is 'adb' (adbd answers on the saved port), 'online' (the phone is on
 *   the network but its port changed) or 'offline' (not listed).
 * @param {string|null} params.lastAddress - The address of the last connected device.
 * @param {{names: Object, models: Object}} params.known - mDNS names by IP and models by mDNS name or IP.
 * @param {Object} params.labels - Translated labels: {lastUsed, findPort, manualEntry}.
 * @returns {Array<{key: string, label: string, hint: string, kind: string, device: Object|null}>}
 *   kind is 'device' (connect right away), 'scan' (find the port first) or 'manual' (ask for the address).
 */
function buildConnectChoices({ discovered, saved, lastAddress, known, labels }) {
  const { models = {} } = known;
  const modelOf = device => models[device.deviceName] || models[device.address] || '';
  const lastUsedOf = device => device.address === lastAddress && labels.lastUsed;
  const hintOf = (...parts) => parts.filter(Boolean).join(' · ');

  const choices = discovered.map(device => ({
    key: `${device.address}:${device.port}`,
    label: `${device.address}:${device.port}`,
    hint: hintOf(modelOf(device), device.deviceName, lastUsedOf(device)),
    kind: 'device',
    device
  }));

  listableSavedDevices(saved, discovered, known).forEach(device => {
    const reachable = device.status === 'adb' && Boolean(device.port);
    const target = reachable ? `${device.address}:${device.port}` : device.address;
    choices.push({
      key: target,
      label: target,
      hint: hintOf(modelOf(device), lastUsedOf(device), !reachable && labels.findPort),
      kind: reachable ? 'device' : 'scan',
      device: { address: device.address, port: reachable ? device.port : null }
    });
  });

  choices.push({ key: 'manual', label: labels.manualEntry, hint: '', kind: 'manual', device: null });
  return choices;
}

module.exports = { buildConnectChoices };
