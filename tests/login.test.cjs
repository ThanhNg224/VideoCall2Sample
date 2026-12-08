const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const source = fs.readFileSync(path.join(__dirname, '../call2_demo.js'), 'utf8');

function fixture(value = 'fake-sandbox-token', hasSdk = true) {
    const field = { value };
    const connects = [];
    const calls = [];
    const clients = [];
    const dom = new Map();
    const get = selector => {
        if (!dom.has(selector)) dom.set(selector, { text: '', value: '', disabled: false });
        return dom.get(selector);
    };
    const context = {
        document: { getElementById: id => {
            assert.equal(id, 'demoAccessToken');
            return field;
        } },
        $: selector => ({
            ready() {}, show() {}, hide() {},
            text(value) {
                if (value === undefined) return get(selector).text;
                get(selector).text = value;
            },
            prop(name, value) { get(selector)[name] = value; },
            val() { return get(selector).value; },
        }),
        StringeeClient: hasSdk ? class {
            constructor() { this.events = new Map(); clients.push(this); }
            on(event, handler) { this.events.set(event, handler); }
            connect(token) { connects.push(token); }
            fire(event, payload) { this.events.get(event)(payload); }
        } : undefined,
        StringeeCall2: class {
            constructor(client, from, to) {
                this.request = { client, from, to };
                this.subscribedTracks = [];
            }
            on() {}
            makeCall(callback) { calls.push(this); this.finish = callback; }
        },
    };
    vm.createContext(context);
    vm.runInContext(source, context);
    assert.deepEqual(connects, []);
    return {
        login: () => context.testLogin(), call: () => context.testCall2(),
        field, connects, clients, calls, get, status: () => get('#txtStatus').text,
    };
}

test('empty token never connects', () => {
    const f = fixture('  ');
    f.login();
    assert.deepEqual(f.connects, []);
    assert.match(f.status(), /sandbox access token/);
});

test('missing SDK reports failure without connecting', () => {
    const f = fixture('fake-sandbox-token', false);
    f.login();
    assert.deepEqual(f.connects, []);
    assert.match(f.status(), /could not load/);
});

test('explicit login clears the token and prevents duplicate connections', () => {
    const f = fixture(' fake-sandbox-token ');
    f.login();
    assert.equal(f.field.value, '');
    assert.equal(f.get('#loginBtn').disabled, true);
    f.field.value = 'different-sandbox-token';
    f.login();
    assert.deepEqual(f.connects, ['fake-sandbox-token']);
});

test('call creation requires authenticated state, not the displayed user ID', () => {
    const f = fixture();
    f.login();
    f.get('#loggedUserId').text = 'stale-ui-value';
    f.get('#toNumberBtn').value = 'sandbox-peer';
    f.call();
    assert.equal(f.calls.length, 0);
    f.clients[0].fire('authen', { r: 0, userId: 'sandbox-user' });
    f.call();
    assert.equal(f.calls.length, 1);
    assert.equal(f.calls[0].request.from, 'sandbox-user');
    assert.equal(f.calls[0].request.to, 'sandbox-peer');
    f.call();
    assert.equal(f.calls.length, 1);
});

test('failed calling unlocks a retry without another login', () => {
    const f = fixture();
    f.login();
    f.clients[0].fire('authen', { r: 0, userId: 'sandbox-user' });
    f.get('#toNumberBtn').value = 'sandbox-peer';
    f.call();
    f.calls[0].finish({ r: 1 });
    assert.match(f.status(), /could not start/);
    assert.equal(f.get('#call2Btn').disabled, false);
    f.call();
    assert.equal(f.calls.length, 2);
});

test('expiry hides stale identity, disables calls, and ignores old auth events', () => {
    const f = fixture();
    f.login();
    f.clients[0].fire('authen', { r: 0, userId: 'sandbox-user' });
    f.clients[0].fire('requestnewtoken');
    assert.equal(f.get('#loggedUserId').text, 'Not logged');
    assert.equal(f.get('#call2Btn').disabled, true);
    assert.equal(f.get('#loginBtn').disabled, false);
    f.clients[0].fire('authen', { r: 0, userId: 'stale-user' });
    assert.equal(f.get('#loggedUserId').text, 'Not logged');
    f.field.value = 'another-fake-token';
    f.login();
    assert.deepEqual(f.connects, ['fake-sandbox-token', 'another-fake-token']);
});
