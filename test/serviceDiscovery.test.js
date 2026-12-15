const { test } = require('node:test');
const assert = require('node:assert/strict');
const adbUtils = require('../src/utils/adbUtils');
const mdns = process.platform === 'darwin' ? require('../src/utils/dnsSdCli') : require('node-dns-sd');

test('checks adb announcements while mDNS is still listening and keeps verified results from both', { timeout: 2000 }, async () => {
  const stale = { address: '192.168.1.10', port: 40000, deviceName: 'adb-phone' };
  const saved = { address: '192.168.1.11', port: 40001, deviceName: 'adb-other' };
  const current = { ...stale, port: 40002 };
  let finishMdns;
  const mdnsResults = new Promise(resolve => { finishMdns = resolve; });
  const originalDiscover = mdns.discover;
  const originalGetServices = adbUtils.getAdbMdnsServices;
  mdns.discover = () => mdnsResults;
  adbUtils.getAdbMdnsServices = async () => [stale, saved];

  try {
    const { CONNECT_SERVICE, waitForServices } = require('../src/discovery/serviceDiscovery');
    const checkAvailability = async candidates => {
      if (candidates.includes(stale)) {
        finishMdns([{
          address: current.address,
          service: { port: current.port },
          packet: { answers: [{
            type: 'PTR',
            name: `${CONNECT_SERVICE}.local.`,
            rdata: `${current.deviceName}.${CONNECT_SERVICE}.local.`
          }] }
        }]);
      }
      return candidates.filter(device => device !== stale);
    };

    assert.deepEqual(await waitForServices(CONNECT_SERVICE, { maxRetries: 1, checkAvailability }), [current, saved]);
  } finally {
    mdns.discover = originalDiscover;
    adbUtils.getAdbMdnsServices = originalGetServices;
  }
});
