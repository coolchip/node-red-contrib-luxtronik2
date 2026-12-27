# Changelog

## 1.0.0

- Fix the crash of Node-RED "Cannot read properties of null (reading 'end')", if the heat pump is offline (#10)
- **Errors no longer appear as `msg.payload`.** They trigger the catch node and are shown in the status of the node
- Writing reports an error if the heat pump rejects it. Invalid values like an empty payload are never written
- Add current heat output, power input and consumed energy of newer firmwares (#14, #19)
- Read and write the heating curves of mixing circuits 2 and 3 (#18)
- Write supply temperature limit, second heat generator limit and thermal disinfection (#20)
- Texts in German or English, configurable at the read node
- Several messages at the same time are processed one after the other
- Add tests, which run with Node-RED 4 and 5
- Requires Node.js 18.5 and Node-RED 3 or newer
