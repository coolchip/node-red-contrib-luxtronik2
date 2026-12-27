'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const { test, before, after, beforeEach, afterEach } = require('node:test');

const luxtronik = require('luxtronik2');
const helper = require('node-red-node-test-helper');

const luxtronikNodes = require('../index.js');

const encode = (numbers) => {
    const buffer = Buffer.alloc(numbers.length * 4);
    numbers.forEach((number, index) => buffer.writeInt32BE(number, index * 4));
    return buffer;
};

// Minimal heat pump, all values are 0. The protocol itself is tested by the module luxtronik2.
let server;
let written;
let rejectWrites;

function respond(data) {
    const command = data.readInt32BE(0);
    if (command === 3002) {
        written.push([data.readInt32BE(4), data.readInt32BE(8)]);
        return encode([3002, rejectWrites ? -1 : data.readInt32BE(4)]);
    }
    if (command === 3004) {
        return encode([3004, 0, 232, ...new Array(232).fill(0)]);
    }
    return command === 3003 ? encode([3003, 1123, ...new Array(1123).fill(0)]) : Buffer.concat([encode([3005, 344]), Buffer.alloc(344)]);
}

before((t, done) => {
    helper.init(require.resolve('node-red'));
    helper.startServer(done);
});

after((t, done) => {
    helper.stopServer(done);
});

beforeEach(async () => {
    written = [];
    rejectWrites = false;
    server = net.createServer((socket) => {
        socket.on('error', () => {});
        socket.on('data', (data) => socket.write(respond(data)));
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
});

afterEach(async () => {
    await helper.unload();
    if (server.listening) {
        await new Promise((resolve) => server.close(resolve));
    }
});

// Sends one message to the node. Resolves with the message at the output or the message of a catch node.
async function run(config, msg) {
    const flow = [
        { id: 'tab', type: 'tab' },
        { id: 'node1', z: 'tab', host: '127.0.0.1', port: String(server.address()?.port ?? config.port), wires: [['output1']], ...config },
        { id: 'output1', z: 'tab', type: 'helper' },
        { id: 'catch1', z: 'tab', type: 'catch', scope: null, wires: [['caught1']] },
        { id: 'caught1', z: 'tab', type: 'helper' },
    ];
    await helper.load([luxtronikNodes, require('@node-red/nodes/core/common/25-catch.js')], flow);
    return new Promise((resolve) => {
        helper.getNode('output1').on('input', (output) => resolve({ output }));
        helper.getNode('caught1').on('input', (caught) => resolve({ caught }));
        helper.getNode('node1').receive(msg);
    });
}

test('read: sends all values and keeps the other properties of the message', async () => {
    const { output } = await run({ type: 'luxtronik2 read' }, { topic: 'heat pump', payload: 1 });
    assert.equal(output.topic, 'heat pump');
    assert.equal(output.payload.values.temperature_supply, 0);
    assert.equal(output.payload.parameters.heating_operation_mode_string, 'Automatik');
});

test('read: texts in english', async () => {
    const { output } = await run({ type: 'luxtronik2 read', language: 'en' }, {});
    assert.equal(output.payload.parameters.heating_operation_mode_string, 'Automatic');
});

test('read: offline heat pump triggers the catch node', async () => {
    const { port } = server.address();
    await new Promise((resolve) => server.close(resolve));
    const { caught } = await run({ type: 'luxtronik2 read', port: String(port) }, { payload: 1 });
    assert.match(caught.error.message, /ECONNREFUSED/);
    assert.equal(caught.payload, 1);
});

test('write: parameter of the configuration', async () => {
    const { output } = await run({ type: 'luxtronik2 write', parameter: 'warmwater_target_temperature' }, { payload: '48.5' });
    assert.deepEqual(output.payload, { msg: 'write ok', echo: 2 });
    assert.deepEqual(written, [[2, 485]]);
});

test('write: parameter of the message', async () => {
    await run({ type: 'luxtronik2 write', parameter: '' }, { parameter: 'heating_operation_mode', payload: 4 });
    assert.deepEqual(written, [[3, 4]]);
});

test('write: raw parameter wins', async () => {
    await run({ type: 'luxtronik2 write', parameter: 'heating_operation_mode' }, { raw_parameter: 507, payload: 32400 });
    assert.deepEqual(written, [[507, 32400]]);
});

test('write: errors trigger the catch node', async () => {
    const missing = await run({ type: 'luxtronik2 write' }, { payload: 4 });
    assert.match(missing.caught.error.message, /unknown parameter/);
    await helper.unload();

    const invalid = await run({ type: 'luxtronik2 write', parameter: 'heating_operation_mode' }, { payload: '' });
    assert.match(invalid.caught.error.message, /invalid value/);
    assert.deepEqual(written, []);
    await helper.unload();

    rejectWrites = true;
    const rejected = await run({ type: 'luxtronik2 write', parameter: 'heating_operation_mode' }, { payload: 4 });
    assert.match(rejected.caught.error.message, /rejected/);
});

test('editor offers and documents all writable parameters', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const expected = [...luxtronik.writableParameters].sort();
    const options = [...html.matchAll(/<option value="(\w+)">.*\(\d+\)<\/option>/g)].map(([, name]) => name);
    const documented = [...html.matchAll(/<li>'(\w+)'<\/li>/g)].map(([, name]) => name);
    assert.deepEqual(options.sort(), expected);
    assert.deepEqual(documented.sort(), expected);
});
