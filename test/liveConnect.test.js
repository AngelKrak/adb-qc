const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Select } = require('enquirer');
const { chooseConnectOption } = require('../src/cli/prompts');

test('Enter selects a live result before discovery ends and stops further updates', async t => {
  let menu;
  t.mock.method(Select.prototype, 'start', function () { menu = this; });
  t.mock.method(Select.prototype, 'write', () => {});
  const manual = { label: 'Manual' };
  const first = { label: '192.168.1.1:12345' };
  const other = { label: '192.168.1.2:23456' };
  let signal;
  const selected = await chooseConnectOption([manual], async (refresh, abort) => {
    signal = abort;
    await refresh([first, manual]);
    assert.equal(menu.focused.name, first.label);
    await refresh([other, first, manual]);
    assert.equal(menu.focused.name, first.label);
    await menu.submit();
    await new Promise(() => {});
  });
  assert.equal(selected, first);
  assert.ok(signal.aborted);
});
