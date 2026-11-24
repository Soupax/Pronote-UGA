const { withGradleProperties } = require('expo/config-plugins');

// R8 (AGP 9) retire des constructeurs appelés par réflexion, dont celui de la base de WorkManager :
// l'app plantait au lancement (1.0.2). Le gain de taille ne vaut pas ce risque.
const OFF = ['android.enableMinifyInReleaseBuilds', 'android.enableShrinkResourcesInReleaseBuilds'];

module.exports = (config) =>
  withGradleProperties(config, (c) => {
    c.modResults = c.modResults.filter((p) => p.type !== 'property' || !OFF.includes(p.key));
    for (const key of OFF) c.modResults.push({ type: 'property', key, value: 'false' });
    return c;
  });
