/* Loads the browser scripts that hold the simulation into Node. */
const path = require('path');
for (const f of ['core', 'levels', 'world']) require(path.join(__dirname, '..', 'js', f + '.js'));
module.exports = globalThis.EG;
