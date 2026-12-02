'use strict';
const fs = require('node:fs');
const path = require('node:path');
const dir = path.join(__dirname, '../assets/models');
const sources = {};
for (const file of ['guardian-dragon-rigged.glb', 'restaurant-cube.glb']) {
  sources['assets/models/' + file] = 'data:model/gltf-binary;base64,' + fs.readFileSync(path.join(dir, file)).toString('base64');
}
fs.writeFileSync(path.join(dir, 'file-preview.js'), 'window.AnyenFileModels=' + JSON.stringify(sources) + ';\n');
