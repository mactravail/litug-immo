// DÉPRÉCIÉ — conservé comme alias pour ne pas casser les habitudes.
// La source unique du prompt + du workflow est désormais ./build-sara-workflow.js
// (qui suit regle_sara.md). Ce fichier ne fait que déléguer, pour éviter qu'une
// ancienne version du prompt ne réécrase n8n-sara-workflow.json.
//
// Utilise plutôt :  node build-sara-workflow.js
const fs = require('fs');
const path = require('path');
const { buildWorkflow } = require('./build-sara-workflow');

const out = path.join(__dirname, 'n8n-sara-workflow.json');
fs.writeFileSync(out, JSON.stringify(buildWorkflow(), null, 2), 'utf8');
console.log('[déprécié] Régénéré via build-sara-workflow.js :', out);
