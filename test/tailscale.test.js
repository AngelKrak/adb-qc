const { test } = require('node:test');
const assert = require('node:assert/strict');
const { peerIpFromPeers, tailnetPeers } = require('../src/utils/tailscale');

const PEERS = [
  {
    HostName: 'Frappe',
    DNSName: 'frappe.tailffb074.ts.net.',
    TailscaleIPs: ['100.76.43.103', 'fd7a:115c:a1e0::2132:2b68']
  },
  {
    HostName: 'pixel-11-pro-xl',
    DNSName: 'pixel-11-pro-xl.tailffb074.ts.net.',
    TailscaleIPs: ['100.112.69.76', 'fd7a:115c:a1e0::2']
  }
];

test('peerIpFromPeers matches a peer by hostname', () => {
  assert.equal(peerIpFromPeers(PEERS, 'frappe'), '100.76.43.103');
});

test('peerIpFromPeers matches a peer by DNS label when the hostname differs', () => {
  const peeredByLabel = [
    { HostName: 'random-mac-hostname', DNSName: 'pixel-11-pro-xl.tailnet.ts.net.', TailscaleIPs: ['100.112.69.76'] }
  ];
  assert.equal(peerIpFromPeers(peeredByLabel, 'Pixel 11 Pro XL'), '100.112.69.76');
});

test('peerIpFromPeers matches across punctuation and case, as the phone model does', () => {
  // The mDNS given_name is the model, the Tailscale hostname is the DNS label.
  assert.equal(peerIpFromPeers(PEERS, 'Pixel 11 Pro XL'), '100.112.69.76');
});

test('peerIpFromPeers refuses to pick between matching peers', () => {
  const twins = [
    { HostName: 'pixel', DNSName: 'pixel.x.ts.net.', TailscaleIPs: ['100.1.1.1'] },
    { HostName: 'Pixel 11', DNSName: 'pixel-11.x.ts.net.', TailscaleIPs: ['100.2.2.2'] }
  ];
  // Both normalize to a different string, but a name matching two peers must
  // still fail closed; here both match the normalized wanted name.
  const ambiguous = [
    { HostName: 'pixel', DNSName: 'a.x.ts.net.', TailscaleIPs: ['100.1.1.1'] },
    { HostName: 'b', DNSName: 'pixel.x.ts.net.', TailscaleIPs: ['100.2.2.2'] }
  ];
  assert.equal(peerIpFromPeers(ambiguous, 'PIXEL'), null, 'two matching peers: no address');
  assert.equal(peerIpFromPeers(twins, 'pixel mod el'), null, 'no match at all: no address');
});

test('peerIpFromPeers returns null on empty, missing or IPv6-only peers', () => {
  assert.equal(peerIpFromPeers([], 'frappe'), null);
  assert.equal(peerIpFromPeers(null, 'frappe'), null);
  assert.equal(peerIpFromPeers(PEERS, ''), null);
  assert.equal(peerIpFromPeers(PEERS, null), null);
  const v6Only = [{ HostName: 'frappe', DNSName: 'f.x.ts.net.', TailscaleIPs: ['fd7a:115c:a1e0::1'] }];
  assert.equal(peerIpFromPeers(v6Only, 'frappe'), null, 'an IPv6-only peer yields no connect target');
});

test('tailnetPeers parses the JSON status into a peer array', async () => {
  const deps = {
    execFile: (cmd, args, opts, callback) => {
      callback(null, JSON.stringify({ Peer: { a: PEERS[0], b: PEERS[1] } }));
    }
  };
  const peers = await tailnetPeers(deps);
  assert.equal(peers.length, 2);
  assert.equal(peers[1].HostName, 'pixel-11-pro-xl');
});

test('tailnetPeers resolves to an empty list when tailscale is missing, fails or prints garbage', async () => {
  const missing = {
    execFile: (cmd, args, opts, callback) => callback(new Error('ENOENT'))
  };
  assert.deepEqual(await tailnetPeers(missing), []);

  const garbage = {
    execFile: (cmd, args, opts, callback) => callback(null, 'not json at all')
  };
  assert.deepEqual(await tailnetPeers(garbage), []);

  const noPeerKey = {
    execFile: (cmd, args, opts, callback) => callback(null, JSON.stringify({ Version: '1' }))
  };
  assert.deepEqual(await tailnetPeers(noPeerKey), []);
});
