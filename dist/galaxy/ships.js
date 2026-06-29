"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.STARTING_SHIP_KEY = exports.SHIP_CLASSES = void 0;
exports.getShipClass = getShipClass;
exports.makeStartingShip = makeStartingShip;
exports.shipValue = shipValue;
exports.cargoUsed = cargoUsed;
exports.cargoFree = cargoFree;
// Ship progression. STARTING_SHIP is given free to new players.
exports.SHIP_CLASSES = [
    {
        key: 'merchant_cruiser',
        name: 'Merchant Cruiser',
        cost: 0,
        hullMax: 100,
        shieldMax: 50,
        holds: 40,
        fighterMax: 50,
        weapon: 4,
        warpCost: 1,
    },
    {
        key: 'scout',
        name: 'Scout Ship',
        cost: 18000,
        hullMax: 70,
        shieldMax: 30,
        holds: 25,
        fighterMax: 30,
        weapon: 4,
        warpCost: 1,
    },
    {
        key: 'frigate',
        name: 'Federation Frigate',
        cost: 45000,
        hullMax: 160,
        shieldMax: 110,
        holds: 60,
        fighterMax: 120,
        weapon: 7,
        warpCost: 1,
    },
    {
        key: 'freighter',
        name: 'Heavy Freighter',
        cost: 65000,
        hullMax: 130,
        shieldMax: 80,
        holds: 160,
        fighterMax: 90,
        weapon: 5,
        warpCost: 1,
    },
    {
        key: 'flagship',
        name: 'Corporate Flagship',
        cost: 160000,
        hullMax: 320,
        shieldMax: 260,
        holds: 110,
        fighterMax: 320,
        weapon: 13,
        warpCost: 1,
    },
    {
        key: 'imperial',
        name: 'Imperial Starship',
        cost: 420000,
        hullMax: 650,
        shieldMax: 520,
        holds: 160,
        fighterMax: 650,
        weapon: 26,
        warpCost: 1,
    },
];
exports.STARTING_SHIP_KEY = 'merchant_cruiser';
function getShipClass(key) {
    const def = exports.SHIP_CLASSES.find((s) => s.key === key);
    if (!def)
        throw new Error(`Unknown ship class: ${key}`);
    return def;
}
function makeStartingShip() {
    const def = getShipClass(exports.STARTING_SHIP_KEY);
    return {
        classKey: def.key,
        hull: def.hullMax,
        shields: def.shieldMax,
        fighters: def.fighterMax,
        cargo: { fuelOre: 0, organics: 0, equipment: 0, colonists: 0 },
    };
}
function shipValue(ship) {
    const def = getShipClass(ship.classKey);
    return Math.round(def.cost * 0.6 + ship.fighters * 20 + ship.hull * 10);
}
function cargoUsed(ship) {
    return (ship.cargo.fuelOre + ship.cargo.organics + ship.cargo.equipment + ship.cargo.colonists);
}
function cargoFree(ship) {
    const def = getShipClass(ship.classKey);
    return def.holds - cargoUsed(ship);
}
