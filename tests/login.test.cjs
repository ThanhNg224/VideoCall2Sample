const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const source = fs.readFileSync(path.join(__dirname, '../call2_demo.js'), 'utf8');

function fixture(value, hasSdk) {
    const field = { value };
    const calls = [];
    const events = new Map();
    let status;
    const context = {
        document: { getElementById: id => {
            assert.equal(id, 'demoAccessToken');
            return field;
        } },
        $: () => ({ ready() {}, text(value) { status = value; } }),
        StringeeClient: hasSdk ? class {
            on(event, handler) { events.set(event, handler); }
            connect(token) { calls.push(token); }
        } : undefined,
    };
    vm.createContext(context);
    vm.runInContext(source, context);
    assert.deepEqual(calls, []);
    return { login: () => context.testLogin(), field, calls, events, status: () => status };
}

test('empty token never connects', () => {
    const f = fixture('  ', true);
    f.login();
    assert.deepEqual(f.calls, []);
    assert.match(f.status(), /sandbox access token/);
});

test('missing SDK reports failure without connecting', () => {
    const f = fixture('fake-sandbox-token', false);
    f.login();
    assert.deepEqual(f.calls, []);
    assert.match(f.status(), /could not load/);
});

test('login sends a supplied synthetic token once and clears the field', () => {
    const f = fixture(' fake-sandbox-token ', true);
    f.login();
    assert.equal(f.field.value, '');
    assert.deepEqual(f.calls, ['fake-sandbox-token']);
    assert.ok(f.events.has('authen'));
    f.login();
    assert.deepEqual(f.calls, ['fake-sandbox-token']);
});
