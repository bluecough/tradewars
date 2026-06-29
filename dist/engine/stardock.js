"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listShipyard = listShipyard;
exports.buyShip = buyShip;
exports.buyFighters = buyFighters;
exports.buyShields = buyShields;
exports.repairHull = repairHull;
exports.boardColonists = boardColonists;
const ships_1 = require("../galaxy/ships");
const generate_1 = require("../galaxy/generate");
const errors_1 = require("./errors");
const FIGHTER_COST = 50;
const SHIELD_COST = 75;
const HULL_REPAIR_COST = 30;
const COLONIST_COST = 5;
function requireStardock(player) {
    if (player.sector !== generate_1.STARDOCK_SECTOR) {
        throw new errors_1.GameError('You must be docked at the StarDock (sector 1) to do that.');
    }
}
function listShipyard() {
    return ships_1.SHIP_CLASSES.map((s) => `${s.name.padEnd(22)} cost:${String(s.cost).padStart(7)}  hull:${s.hullMax} shield:${s.shieldMax} holds:${s.holds} fighters:${s.fighterMax} weapon:${s.weapon}`);
}
function buyShip(universe, player, shipKey) {
    requireStardock(player);
    const def = (0, ships_1.getShipClass)(shipKey);
    if (def.key === player.ship.classKey) {
        throw new errors_1.GameError(`You already fly a ${def.name}.`);
    }
    const tradeIn = Math.round((0, ships_1.shipValue)(player.ship) * 0.5);
    const cost = Math.max(0, def.cost - tradeIn);
    if (cost > player.credits) {
        throw new errors_1.GameError(`Not enough credits. Need ${cost} after trade-in (you have ${player.credits}).`);
    }
    player.credits -= cost;
    player.ship = {
        classKey: def.key,
        hull: def.hullMax,
        shields: def.shieldMax,
        fighters: def.fighterMax,
        cargo: { fuelOre: 0, organics: 0, equipment: 0, colonists: 0 },
    };
    return `Welcome aboard your new ${def.name}! (${cost} credits, trade-in credited: ${tradeIn})`;
}
function buyFighters(universe, player, qty) {
    requireStardock(player);
    if (qty <= 0)
        throw new errors_1.GameError('Quantity must be positive.');
    const def = (0, ships_1.getShipClass)(player.ship.classKey);
    const room = def.fighterMax - player.ship.fighters;
    if (qty > room)
        throw new errors_1.GameError(`Your ship can only hold ${room} more fighters.`);
    const cost = qty * FIGHTER_COST;
    if (cost > player.credits)
        throw new errors_1.GameError(`Need ${cost} credits, you have ${player.credits}.`);
    player.credits -= cost;
    player.ship.fighters += qty;
    return `Purchased ${qty} fighters for ${cost} credits.`;
}
function buyShields(universe, player, qty) {
    requireStardock(player);
    if (qty <= 0)
        throw new errors_1.GameError('Quantity must be positive.');
    const def = (0, ships_1.getShipClass)(player.ship.classKey);
    const room = def.shieldMax - player.ship.shields;
    if (qty > room)
        throw new errors_1.GameError(`Your shields can only hold ${room} more units.`);
    const cost = qty * SHIELD_COST;
    if (cost > player.credits)
        throw new errors_1.GameError(`Need ${cost} credits, you have ${player.credits}.`);
    player.credits -= cost;
    player.ship.shields += qty;
    return `Charged ${qty} shield units for ${cost} credits.`;
}
function repairHull(universe, player) {
    requireStardock(player);
    const def = (0, ships_1.getShipClass)(player.ship.classKey);
    const missing = def.hullMax - player.ship.hull;
    if (missing <= 0)
        throw new errors_1.GameError('Your hull is already at full integrity.');
    const cost = missing * HULL_REPAIR_COST;
    if (cost > player.credits) {
        const affordable = Math.floor(player.credits / HULL_REPAIR_COST);
        if (affordable <= 0)
            throw new errors_1.GameError(`Repairs cost ${HULL_REPAIR_COST}/point; you have ${player.credits} credits.`);
        player.ship.hull += affordable;
        player.credits -= affordable * HULL_REPAIR_COST;
        return `Partial repair: +${affordable} hull for ${affordable * HULL_REPAIR_COST} credits. Come back when you have more credits.`;
    }
    player.ship.hull = def.hullMax;
    player.credits -= cost;
    return `Hull fully repaired for ${cost} credits.`;
}
function boardColonists(universe, player, qty) {
    requireStardock(player);
    if (qty <= 0)
        throw new errors_1.GameError('Quantity must be positive.');
    const space = (0, ships_1.cargoFree)(player.ship);
    if (qty > space)
        throw new errors_1.GameError(`You only have ${space} cargo holds free.`);
    const cost = qty * COLONIST_COST;
    if (cost > player.credits)
        throw new errors_1.GameError(`Need ${cost} credits, you have ${player.credits}.`);
    player.credits -= cost;
    player.ship.cargo.colonists += qty;
    return `${qty} colonists board your ship for the journey (${cost} credits in transport fees).`;
}
