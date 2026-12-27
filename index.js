'use strict';

const luxtronik = require('luxtronik2');

module.exports = function (RED) {
    // Creates the callback for one request to the heat pump
    function respond(node, msg, send, done) {
        return function (error, data) {
            if (error) {
                node.status({ fill: 'red', shape: 'ring', text: error.message });
                return done(error);
            }
            node.status({});
            msg.payload = data;
            send(msg);
            done();
        };
    }

    function Luxtronik2ReadNode(config) {
        RED.nodes.createNode(this, config);
        const pump = luxtronik.createConnection(config.host, config.port, { language: config.language });

        this.on('input', (msg, send, done) => {
            pump.read(respond(this, msg, send, done));
        });
    }
    RED.nodes.registerType('luxtronik2 read', Luxtronik2ReadNode);

    function Luxtronik2WriteNode(config) {
        RED.nodes.createNode(this, config);
        const pump = luxtronik.createConnection(config.host, config.port);

        this.on('input', (msg, send, done) => {
            const callback = respond(this, msg, send, done);
            if (msg.raw_parameter !== undefined) {
                pump.writeRaw(msg.raw_parameter, msg.payload, callback);
            } else {
                pump.write(config.parameter || msg.parameter, msg.payload, callback);
            }
        });
    }
    RED.nodes.registerType('luxtronik2 write', Luxtronik2WriteNode);
};
