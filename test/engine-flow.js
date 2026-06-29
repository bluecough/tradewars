// Direct engine-level test: exercises boardcolonists, claim/deposit/collect,
// and persistence reload without depending on random galaxy navigation over
// the WebSocket protocol (which the explore.js bot already covers for
// movement/trade/combat). Requires `npm run build` to have produced dist/.
const path = require('path');
const fs = require('fs');
const os = require('os');

// persistence.ts reads TW_DATA_DIR at module-load time, so this must be set
// before it's required -- otherwise it silently falls back to (and pollutes)
// the project's real dist/../data directory.
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tw-save-'));
process.env.TW_DATA_DIR = tmpDir;

const dist = path.join(__dirname, '..', 'dist');
const { Universe } = require(path.join(dist, 'engine/Universe'));
const { boardColonists } = require(path.join(dist, 'engine/stardock'));
const { colonizePlanet, depositColonists, collectProduction, tickPlanets } = require(
  path.join(dist, 'engine/planets'),
);
const { saveUniverse, loadUniverse } = require(path.join(dist, 'persistence'));

let failed = 0;
function check(label, cond) {
  console.log(`${cond ? 'PASS' : 'FAIL'} - ${label}`);
  if (!cond) failed++;
}

const universe = new Universe();
const player = universe.createPlayer('EngineTest', 'pw12345678');

// Give plenty of credits/turns headroom isn't needed; boardColonists just needs credits + cargo space + StarDock.
check('player starts at StarDock', player.sector === 1);
check('player starts with 1000 credits', player.credits === 1000);

// Board in chunks since a starting Merchant Cruiser's holds are smaller than
// the 100-colonist claim minimum (mirrors a player making a couple of supply
// runs to the StarDock before attempting a claim).
const creditsBefore = player.credits;
const { cargoFree } = require(path.join(dist, 'galaxy/ships'));
const holdCapacity = cargoFree(player.ship);
check('starting ship has cargo capacity', holdCapacity > 0);
let lastBoardMsg = '';
let targetColonists = 30;
while (player.ship.cargo.colonists < targetColonists) {
  const room = cargoFree(player.ship);
  const chunk = Math.min(room, targetColonists - player.ship.cargo.colonists);
  lastBoardMsg = boardColonists(universe, player, chunk);
}
check('boardColonists succeeded', /board your ship/.test(lastBoardMsg));
check('boardColonists deducted credits (5/unit)', player.credits === creditsBefore - targetColonists * 5);
check('boardColonists loaded cargo', player.ship.cargo.colonists === targetColonists);

const planet = universe.planets.find((p) => !p.ownerId);
check('found an unclaimed planet in the galaxy', !!planet);

// Teleport the player to the planet's sector (bypassing navigation -- movement
// itself is already covered by the WebSocket smoke test).
player.sector = planet.sectorId;

let claimMsg;
try {
  claimMsg = colonizePlanet(universe, player, planet.name);
} catch (err) {
  claimMsg = `ERROR: ${err.message}`;
}
check(`claim "${planet.name}" succeeded`, /establish a colony/.test(claimMsg));
check('planet ownerId set to player', planet.ownerId === player.id);
check(
  'colonists transferred from ship to planet',
  planet.colonists === targetColonists && player.ship.cargo.colonists === 0,
);
check('player.planetsOwned includes planet id', player.planetsOwned.includes(planet.id));

// Re-claiming should fail.
let reclaim;
try {
  reclaim = colonizePlanet(universe, player, planet.name);
} catch (err) {
  reclaim = `ERROR: ${err.message}`;
}
check('re-claiming your own planet is rejected', /ERROR/.test(reclaim));

// Board more colonists and deposit them (requires a round trip to StarDock,
// then back to the planet -- bypassing navigation as before).
player.sector = 1;
boardColonists(universe, player, 20);
player.sector = planet.sectorId;
const depositMsg = depositColonists(universe, player, planet.name, 20);
check('deposit succeeded', /Transferred 20 colonists/.test(depositMsg));
check('planet population grew by deposit', planet.colonists === targetColonists + 20);

// Run the production tick a bunch of times and collect.
for (let i = 0; i < 2000; i++) tickPlanets(universe);
check('planet accumulated production', planet.production > 0);

const cargoBefore = player.ship.cargo[planet.resource];
const collectMsg = collectProduction(universe, player, planet.name);
check('collect succeeded', /Collected/.test(collectMsg));
check('cargo increased by collected amount', player.ship.cargo[planet.resource] > cargoBefore);

// Collecting again immediately (production reset to ~0) should fail.
let collectAgain;
try {
  collectAgain = collectProduction(universe, player, planet.name);
} catch (err) {
  collectAgain = `ERROR: ${err.message}`;
}
check('collecting with no production ready is rejected', /ERROR/.test(collectAgain));

// --- Persistence round-trip ---
saveUniverse(universe.toSave());
const saveFiles = fs.readdirSync(tmpDir);
check('save file written to TW_DATA_DIR', saveFiles.length > 0);

const reloaded = loadUniverse();
check('reload returned a save payload', !!reloaded);
const universe2 = new Universe(reloaded || undefined);
const player2 = universe2.findPlayerByUsername('EngineTest');
check('player survived reload', !!player2 && player2.credits === player.credits);
const planet2 = universe2.planetsById.get(planet.id);
check('planet ownership survived reload', !!planet2 && planet2.ownerId === player.id);
check('planet colonist count survived reload', !!planet2 && planet2.colonists === planet.colonists);

console.log(`\n${failed === 0 ? 'ALL CHECKS PASSED' : `${failed} CHECK(S) FAILED`}`);
process.exit(failed === 0 ? 0 : 1);
