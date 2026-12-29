# node-red-contrib-luxtronik2

[![npm version](https://badge.fury.io/js/node-red-contrib-luxtronik2.svg)](https://badge.fury.io/js/node-red-contrib-luxtronik2)
[![licence](https://img.shields.io/npm/l/node-red-contrib-luxtronik2.svg)](https://www.npmjs.com/package/node-red-contrib-luxtronik2)

Node-RED nodes that read and control heat pumps based on the Luxtronik 2.0 control unit. Supports for example Alpha Innotec or Siemens Novelan (WPR NET).

This work depends on the luxtronik2 module ([luxtronik2@github](https://github.com/coolchip/luxtronik2) and [luxtronik2@npm](https://www.npmjs.com/package/luxtronik2)).

## Install

Use *Manage palette* in the menu of the Node-RED editor and search for `node-red-contrib-luxtronik2`, or run this in your Node-RED user directory (typically `~/.node-red`) and restart Node-RED:

```shell
npm install node-red-contrib-luxtronik2
```

Node.js 18.5 and Node-RED 3 or newer are required.

## How to use

Connect your heat pump via LAN and configure its IP address at the control unit. The port is 8888 by default. If it doesn't work, try 8889. There are two nodes, both are named *luxtronik2* in the palette: one for reading (category *input*) and one for writing (category *output*).

### Read

For every incoming message the read node sends a message with all readable data of the heat pump:

- `msg.payload.values`: measured values and states, for example `msg.payload.values.temperature_outside`
- `msg.payload.parameters`: settings, for example `msg.payload.parameters.heating_operation_mode`

Values which are not available at your heat pump are `'no'`. Current heat output (`thermal_power`), power input (`electrical_power`) and consumed energy (`electricalenergy_...`) need a newer firmware.

The language of texts like states and errors is configurable at the node: German (default) or English.

### Write

Select the parameter at the write node and send the new value as `msg.payload`. If you leave the parameter blank, `msg.parameter` is used instead:

```javascript
msg.parameter = 'temperature_hot_water_target';
msg.payload = 48; // °C
return msg;
```

After writing, the node sends a message with the payload `{ msg: 'write ok', echo: 105 }`. `echo` is the number of the written parameter.

All parameters with their units and ranges are listed in the [README of luxtronik2](https://github.com/coolchip/luxtronik2#write). Values outside of the range are set to the nearest limit without an error.

**Attention:** The heat pump stores every written value permanently. Only write a value when it has changed, not cyclically.

### Write any parameter

Every other parameter can be written by its number. Set `msg.raw_parameter` and `msg.payload`, for example with a function node. The parameter selected at the node is ignored in this case.

```javascript
// Circulation pump, timer table "week": turn on at 09:00
msg.raw_parameter = 507;
msg.payload = 9 * 60 * 60; // seconds since midnight
return msg;
```

Both have to be of type `number`, strings are rejected. Raw values are sent without any check. Temperatures have to be multiplied by 10. You find a list of all parameters [here](https://github.com/Bouni/python-luxtronik/blob/main/luxtronik/definitions/parameters.py).

### Errors

If something goes wrong, no message is sent. The error is shown in the status of the node and triggers the *catch* node.

## Update from version 0.x

Until version 0.5.5 errors were sent as `msg.payload`. If your flow checks the payload for errors, use a catch node instead. See the [changelog](CHANGELOG.md) for all changes.

## Example

Import this flow and enter the IP address of your heat pump at the three luxtronik2 nodes. It reads all data, switches the heating off or to automatic, and sets the hot water hysteresis via `msg.parameter`.

```json
[{"id":"37b48b5f.acd154","type":"luxtronik2 read","z":"7971f5eb.adf7ec","name":"","host":"192.168.178.22","port":"8888","x":380,"y":1020,"wires":[["4d147b0b.6b2374"]]},{"id":"fffc8fb2.caed7","type":"inject","z":"7971f5eb.adf7ec","name":"read","topic":"","payload":"","payloadType":"date","repeat":"","crontab":"","once":false,"x":190,"y":1020,"wires":[["37b48b5f.acd154"]]},{"id":"4d147b0b.6b2374","type":"debug","z":"7971f5eb.adf7ec","name":"","active":true,"console":"false","complete":"false","x":870,"y":1020,"wires":[]},{"id":"7f67bb9b.9ec4c4","type":"luxtronik2 write","z":"7971f5eb.adf7ec","name":"","host":"192.168.178.22","port":"8888","parameter":"heating_operation_mode","x":380,"y":1080,"wires":[["4d147b0b.6b2374"]]},{"id":"7efd4e99.9e31","type":"inject","z":"7971f5eb.adf7ec","name":"set off","topic":"","payload":"4","payloadType":"num","repeat":"","crontab":"","once":false,"x":190,"y":1080,"wires":[["7f67bb9b.9ec4c4"]]},{"id":"adc7e959.0c7128","type":"inject","z":"7971f5eb.adf7ec","name":"set auto","topic":"","payload":"0","payloadType":"num","repeat":"","crontab":"","once":false,"x":190,"y":1120,"wires":[["7f67bb9b.9ec4c4"]]},{"id":"193f2ac6.8a91a5","type":"luxtronik2 write","z":"7971f5eb.adf7ec","name":"","host":"192.168.178.22","port":"8888","parameter":"","x":680,"y":1180,"wires":[["4d147b0b.6b2374"]]},{"id":"b27fb524.386c58","type":"inject","z":"7971f5eb.adf7ec","name":"","topic":"","payload":"2","payloadType":"num","repeat":"","crontab":"","once":false,"onceDelay":"","x":190,"y":1180,"wires":[["e25471f2.5c0e4"]]},{"id":"a934f805.3f2fd8","type":"inject","z":"7971f5eb.adf7ec","name":"","topic":"","payload":"3","payloadType":"num","repeat":"","crontab":"","once":false,"onceDelay":"","x":190,"y":1220,"wires":[["e25471f2.5c0e4"]]},{"id":"e25471f2.5c0e4","type":"change","z":"7971f5eb.adf7ec","name":"hotwater_temperature_hysteresis","rules":[{"t":"set","p":"parameter","pt":"msg","to":"hotwater_temperature_hysteresis","tot":"str"}],"action":"","property":"","from":"","to":"","reg":false,"x":440,"y":1180,"wires":[["193f2ac6.8a91a5"]]}]
```

## Development

```shell
npm install
npm install --no-save node-red@5
npm test
npm run lint
```

Node-RED is only needed for the tests and isn't part of the dependencies, so you can test with any version. Install it again after every `npm install`, because npm removes it.

The tests run against a simulated heat pump. A real one isn't needed.
