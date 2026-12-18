const { execFile } = require('child_process');
const { t } = require('../i18n');
const { isLocalNetworkBlocked, bridgedTarget } = require('./lanRelay');

/**
 * Minimum adb version with support for wireless pairing (adb pair).
 */
const MIN_ADB_MAJOR_VERSION = 30;

/**
 * Runs an adb command without a shell.
 * @param {string[]} args - The command arguments for adb.
 * @returns {Promise<{stdout: string, stderr: string}>}
 */
function runAdb(args) {
  return new Promise((resolve, reject) => {
    execFile('adb', args, (error, stdout, stderr) => {
      if (error) {
        const message = error.code === 'ENOENT'
          ? t('adbNotFound')
          : (stderr || stdout || error.message).trim();
        reject(new Error(message));
        return;
      }
      resolve({ stdout, stderr });
    });
  });
}

/**
 * Extracts the major version from the output of `adb version`.
 * @param {string} output - The output of `adb version`.
 * @returns {number|null} The major version or null if it can't be found.
 */
function parseAdbVersion(output) {
  const match = /^Version (\d+)\./m.exec(output || '');
  return match ? Number(match[1]) : null;
}

/**
 * Verifies that adb is installed and supports wireless pairing.
 * @returns {Promise<void>}
 */
async function checkAdb() {
  const { stdout } = await runAdb(['version']);
  const major = parseAdbVersion(stdout);

  if (major !== null && major < MIN_ADB_MAJOR_VERSION) {
    throw new Error(t('adbTooOld', { major, min: MIN_ADB_MAJOR_VERSION }));
  }
}

/**
 * Checks if an adb error comes from a server too old to support pairing
 * (e.g. the adb bundled with Genymotion or another outdated SDK).
 * @param {string} message - The error output from adb.
 * @returns {boolean}
 */
function isOutdatedServerError(message) {
  return /unknown host service/i.test(message || '');
}

/**
 * Restarts the adb server so it is launched by the adb found in PATH.
 * @returns {Promise<void>}
 */
async function restartAdbServer() {
  console.warn(t('outdatedServer'));
  await runAdb(['kill-server']).catch(() => {});
  await runAdb(['start-server']);
}

// The relay retry is darwin-only: the gate's signatures also occur on other
// platforms for an ordinary unreachable phone, and only macOS runs the relay.
const canRelay = process.platform === 'darwin';

/**
 * Pairs a device using adb pair with the given pairing code.
 * If the adb server is too old to support pairing, it is restarted once.
 * On macOS, a dial blocked by the Local Network permission is retried once
 * through the loopback relay.
 * @param {import('../types').Device} device - The phone showing the pairing code or QR screen.
 * @param {string} code - The pairing code or QR password.
 * @param {boolean} serverRestarted - Indicates if the adb server was already restarted.
 * @returns {Promise<void>}
 */
async function pair(device, code, serverRestarted = false, viaRelay = false) {
  const target = (viaRelay && (await notifiedBridge(device))) ||
    { address: device.address, port: device.port };
  try {
    const { stdout } = await runAdb(['pair', `${target.address}:${target.port}`, code]);
    if (!/successfully paired/i.test(stdout)) {
      throw new Error(stdout.trim() || t('unknownPairingError'));
    }
  } catch (error) {
    if (!serverRestarted && isOutdatedServerError(error.message)) {
      await restartAdbServer();
      return pair(device, code, true);
    }
    if (!viaRelay && canRelay && isLocalNetworkBlocked(error.message)) {
      console.warn(t('relayNotice'));
      return pair(device, code, serverRestarted, true);
    }
    if (viaRelay) {
      const extra = target.wasBridged ? t('relayFailedHint')
        : (isLocalNetworkBlocked(error.message) ? t('localNetworkHint') : null);
      if (extra) throw new Error(`${error.message}\n${extra}`, { cause: error });
    }
    throw error;
  }
}

/**
 * Builds the relayed target for a retry, saying so out loud instead of failing silently.
 * @param {import('../types').Device} device - The phone to bridge to.
 * @returns {Promise<{address: string, port: number, wasBridged: boolean}|null>} Null when no bridge could stand up.
 */
async function notifiedBridge(device) {
  const target = await bridgedTarget(device.address, device.port);
  if (!target) {
    console.warn(t('relayUnavailable'));
    return null;
  }
  return { ...target, wasBridged: true };
}

/**
 * Connects to a phone with `adb connect`.
 * On macOS, a dial blocked by the Local Network permission is retried once
 * through the loopback relay.
 * @param {import('../types').Device} device - The phone, with its connect port.
 * @returns {Promise<void>}
 * @throws {Error} With adb's output when the phone can't be reached or rejects the connection.
 */
async function connectToDevice(device, viaRelay = false) {
  const target = (viaRelay && (await notifiedBridge(device))) ||
    { address: device.address, port: device.port };
  let output;
  try {
    const { stdout } = await runAdb(['connect', `${target.address}:${target.port}`]);
    output = stdout.trim();
  } catch (error) {
    output = error.message;
  }

  if (/^(already )?connected to/.test(output)) return;
  if (!viaRelay && canRelay && isLocalNetworkBlocked(output)) {
    console.warn(t('relayNotice'));
    return connectToDevice(device, true);
  }

  if (viaRelay) {
    if (isLocalNetworkBlocked(output)) {
      throw new Error((output || t('unknownConnectionError')) + `\n${t('localNetworkHint')}`);
    }
    const relayHint = target.wasBridged ? `\n${t('relayFailedHint')}` : `\n${t('notPairedHint')}`;
    throw new Error((output || t('unknownConnectionError')) + relayHint);
  }
  const hint = /^failed to connect/.test(output) ? `\n${t('notPairedHint')}` : '';
  throw new Error((output || t('unknownConnectionError')) + hint);
}

/**
 * Parses the output of `adb mdns services`.
 * @param {string} output - The output of `adb mdns services`.
 * @returns {Array<{deviceName: string, serviceType: string, address: string, port: number}>}
 */
function parseMdnsServices(output) {
  return (output || '')
    .split('\n')
    .map(line => /^(.+?)\s+(_adb[\w-]*\._tcp)\.?\s+([\d.]+):(\d+)\s*$/.exec(line.trim()))
    .filter(Boolean)
    .map(([, deviceName, serviceType, address, port]) => ({
      deviceName,
      serviceType,
      address,
      port: Number(port)
    }));
}

/**
 * Lists the services of the given type discovered by the adb server itself.
 * @param {string} serviceType - The service type, e.g. '_adb-tls-connect._tcp'.
 * @returns {Promise<Array<{deviceName: string, serviceType: string, address: string, port: number}>>}
 */
async function getAdbMdnsServices(serviceType) {
  try {
    const { stdout } = await runAdb(['mdns', 'services']);
    return parseMdnsServices(stdout).filter(service => service.serviceType === serviceType);
  } catch (error) {
    return [];
  }
}

/**
 * Parses the output of `adb devices` and returns the serials of the online devices.
 * @param {string} output - The output of `adb devices`.
 * @returns {string[]}
 */
function parseConnectedSerials(output) {
  return parseTransports(output)
    .filter(transport => transport.state === 'device')
    .map(transport => transport.serial);
}

/**
 * Parses the output of `adb devices` into serials and their state.
 * @param {string} output - The output of `adb devices`.
 * @returns {Array<{serial: string, state: string}>} state is e.g. 'device', 'offline' or 'unauthorized'.
 */
function parseTransports(output) {
  return (output || '')
    .split('\n')
    .slice(1)
    .map(line => line.trim().split(/\s+/))
    .filter(parts => parts[0] && parts[1])
    .map(([serial, state]) => ({ serial, state }));
}

/**
 * Returns every device adb knows about, including offline ones.
 * @returns {Promise<Array<{serial: string, state: string}>>}
 */
async function getTransports() {
  try {
    const { stdout } = await runAdb(['devices']);
    return parseTransports(stdout);
  } catch (error) {
    return [];
  }
}

/**
 * Reads the hardware serial number of a connected device, which is the same for all its connections.
 * @param {string} serial - The adb serial of the connection.
 * @returns {Promise<string|null>}
 */
async function getHardwareSerial(serial) {
  try {
    // `adb get-serialno` answers with the connection's own serial, not the phone's.
    const { stdout } = await runAdb(['-s', serial, 'shell', 'getprop', 'ro.serialno']);
    return stdout.trim() || null;
  } catch (error) {
    return null;
  }
}

/**
 * Returns the serials of the devices currently connected to adb.
 * @returns {Promise<string[]>}
 */
async function getConnectedSerials() {
  try {
    const { stdout } = await runAdb(['devices']);
    return parseConnectedSerials(stdout);
  } catch (error) {
    return [];
  }
}

/**
 * Reads the model of a connected device.
 * @param {string} serial - The adb serial of the device.
 * @returns {Promise<string|null>} The model, e.g. 'CPH2653', or null if it can't be read.
 */
async function getDeviceModel(serial) {
  try {
    const { stdout } = await runAdb(['-s', serial, 'shell', 'getprop', 'ro.product.model']);
    return stdout.trim() || null;
  } catch (error) {
    return null;
  }
}

/**
 * Extracts the IPv4 address from the output of `ip -4 addr show wlan0`.
 * @param {string} output - The output of the command, run on the phone.
 * @returns {string|null} The address, e.g. '192.168.1.19', or null if the phone has none.
 */
function parseWifiAddress(output) {
  const match = /^\s*inet (\d{1,3}(?:\.\d{1,3}){3})\//m.exec(output || '');
  return match ? match[1] : null;
}

/**
 * Reads the Wi-Fi IPv4 address of a connected phone.
 * @param {string} serial - The adb serial of the device.
 * @returns {Promise<string|null>} The address, or null if the phone is not on Wi-Fi.
 */
async function getWifiAddress(serial) {
  try {
    const { stdout } = await runAdb(['-s', serial, 'shell', 'ip', '-4', 'addr', 'show', 'wlan0']);
    return parseWifiAddress(stdout);
  } catch (error) {
    return null;
  }
}

/**
 * Restarts adbd on the phone listening on a fixed TCP port (`adb tcpip`).
 * @param {string} serial - The adb serial of the device.
 * @param {number} port - The port adbd will listen on.
 * @returns {Promise<void>}
 * @throws {Error} With adb's output when the phone refuses.
 */
async function enableTcpip(serial, port) {
  await runAdb(['-s', serial, 'tcpip', String(port)]);
}

/**
 * Takes adbd out of TCP/IP mode (`adb usb`), which restarts it. The connection to that serial is lost.
 * @param {string} serial - The adb serial of the device.
 * @returns {Promise<void>}
 * @throws {Error} With adb's output when the phone refuses.
 */
async function disableTcpip(serial) {
  await runAdb(['-s', serial, 'usb']);
}

/**
 * Disconnects a network device from adb; errors are ignored because it may already be gone.
 * @param {string} serial - The adb serial of the device.
 * @returns {Promise<void>}
 */
async function disconnectDevice(serial) {
  await runAdb(['disconnect', serial]).catch(() => {});
}

module.exports = {
  getDeviceModel,
  parseTransports,
  getTransports,
  getHardwareSerial,
  parseWifiAddress,
  getWifiAddress,
  enableTcpip,
  disableTcpip,
  disconnectDevice,
  runAdb,
  checkAdb,
  parseAdbVersion,
  isOutdatedServerError,
  pair,
  connectToDevice,
  parseMdnsServices,
  getAdbMdnsServices,
  parseConnectedSerials,
  getConnectedSerials
};
