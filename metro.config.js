// L'app pour ordinateur (desktop/) a ses propres dépendances : Metro ne doit pas les parcourir.
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const desktop = path.join(__dirname, 'desktop').replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
config.resolver.blockList = [...[config.resolver.blockList].flat(), new RegExp(`^${desktop}[\\\\/].*`)];

module.exports = config;
