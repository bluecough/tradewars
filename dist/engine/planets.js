"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.colonizePlanet = colonizePlanet;
exports.depositColonists = depositColonists;
exports.collectProduction = collectProduction;
exports.tickPlanets = tickPlanets;
const types_1 = require("../types");
const ships_1 = require("../galaxy/ships");
const errors_1 = require("./errors");
// Colonists ride in cargo holds alongside trade goods, and the starting
// Merchant Cruiser only has 40 holds -- keep this low enough that a new
// player can claim a planet without first having to grind for a bigger ship.
const MIN_COLONISTS_TO_CLAIM = 30;
function requirePlanetHere(universe, player, planetName) {
    const sector = universe.sectorsById.get(player.sector);
    if (!sector)
        throw new errors_1.GameError('Unknown sector.');
    const planet = sector.planetIds
        .map((id) => universe.planetsById.get(id))
        .find((p) => p && p.name.toLowerCase() === planetName.toLowerCase());
    if (!planet)
        throw new errors_1.GameError(`No planet named "${planetName}" in this sector.`);
    return planet;
}
function colonizePlanet(universe, player, planetName) {
    const planet = requirePlanetHere(universe, player, planetName);
    if (planet.ownerId) {
        if (planet.ownerId === player.id)
            throw new errors_1.GameError(`You already own ${planet.name}.`);
        throw new errors_1.GameError(`${planet.name} is already claimed.`);
    }
    if (player.ship.cargo.colonists < MIN_COLONISTS_TO_CLAIM) {
        throw new errors_1.GameError(`Claiming a planet takes at least ${MIN_COLONISTS_TO_CLAIM} colonists aboard. You have ${player.ship.cargo.colonists}.`);
    }
    planet.ownerId = player.id;
    planet.colonists = player.ship.cargo.colonists;
    player.ship.cargo.colonists = 0;
    player.planetsOwned.push(planet.id);
    return `You establish a colony on ${planet.name} with ${planet.colonists} colonists. It will produce ${types_1.COMMODITY_LABEL[planet.resource]}.`;
}
function depositColonists(universe, player, planetName, qty) {
    const planet = requirePlanetHere(universe, player, planetName);
    if (planet.ownerId !== player.id)
        throw new errors_1.GameError(`You don't own ${planet.name}.`);
    if (qty <= 0)
        throw new errors_1.GameError('Quantity must be positive.');
    if (qty > player.ship.cargo.colonists) {
        throw new errors_1.GameError(`You only have ${player.ship.cargo.colonists} colonists aboard.`);
    }
    planet.colonists += qty;
    player.ship.cargo.colonists -= qty;
    return `Transferred ${qty} colonists to ${planet.name} (population now ${planet.colonists}).`;
}
function collectProduction(universe, player, planetName) {
    const planet = requirePlanetHere(universe, player, planetName);
    if (planet.ownerId !== player.id)
        throw new errors_1.GameError(`You don't own ${planet.name}.`);
    const ready = Math.floor(planet.production);
    if (ready <= 0)
        throw new errors_1.GameError(`${planet.name} has no goods ready for pickup yet.`);
    const space = (0, ships_1.cargoFree)(player.ship);
    const take = Math.min(ready, space);
    if (take <= 0)
        throw new errors_1.GameError('Your cargo holds are full.');
    player.ship.cargo[planet.resource] += take;
    planet.production -= take;
    return `Collected ${take} ${types_1.COMMODITY_LABEL[planet.resource]} from ${planet.name}.`;
}
// Tick: owned, populated planets slowly produce their resource.
function tickPlanets(universe) {
    for (const planet of universe.planets) {
        if (!planet.ownerId || planet.colonists <= 0)
            continue;
        const cap = planet.colonists * 5;
        if (planet.production < cap) {
            planet.production = Math.min(cap, planet.production + planet.colonists * 0.002);
        }
        // Slow natural population growth, capped.
        if (planet.colonists < 50000) {
            planet.colonists += planet.colonists * 0.0005;
        }
    }
}
