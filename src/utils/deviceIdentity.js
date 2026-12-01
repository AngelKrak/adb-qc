const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

/**
 * Tells which phone an IP address belonged to, so the old addresses of a phone that got a new
 * IP from the router are recognized as the same phone.
 *
 * Uses the mDNS name saved for the address. Older configs only saved the model, so when exactly
 * one mDNS name has that model, the address is taken as that phone.
 * @param {string} address - IP address of the phone.
 * @param {Object} known - What the config knows about devices.
 * @param {Object<string, string>} [known.names] - mDNS names by IP address.
 * @param {Object<string, string>} [known.models] - Models by mDNS name or IP address.
 * @returns {string} The mDNS name of the phone, or the address itself when it is unknown.
 */
function deviceIdentity(address, { names = {}, models = {} }) {
  if (names[address]) return names[address];

  const model = models[address];
  if (!model) return address;

  const namesWithModel = Object.keys(models).filter(key => !IPV4.test(key) && models[key] === model);
  return namesWithModel.length === 1 ? namesWithModel[0] : address;
}

/**
 * Finds the saved addresses that belong to a phone, other than its current one.
 * @param {string} name - mDNS name of the phone.
 * @param {string} currentAddress - The address the phone has now.
 * @param {string[]} addresses - Every saved address.
 * @param {Object} known - See {@link deviceIdentity}.
 * @returns {string[]}
 */
function staleAddressesOf(name, currentAddress, addresses, known) {
  return addresses.filter(address => address !== currentAddress && deviceIdentity(address, known) === name);
}

module.exports = { deviceIdentity, staleAddressesOf };
