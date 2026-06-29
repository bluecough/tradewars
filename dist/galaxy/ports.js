"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CLASS_NAMES = exports.STOCK_MAX = void 0;
exports.randomPortClass = randomPortClass;
exports.createPort = createPort;
exports.quotePrice = quotePrice;
exports.maxQuantity = maxQuantity;
exports.regenPort = regenPort;
const types_1 = require("../types");
exports.STOCK_MAX = 10000;
// Trade tables per class. 0 = StarDock (no commodity trading, ship/fighter sales only).
const CLASS_TABLE = {
    0: { fuelOre: 'none', organics: 'none', equipment: 'none' },
    1: { fuelOre: 'sell', organics: 'buy', equipment: 'buy' },
    2: { fuelOre: 'buy', organics: 'sell', equipment: 'buy' },
    3: { fuelOre: 'buy', organics: 'buy', equipment: 'sell' },
    4: { fuelOre: 'sell', organics: 'sell', equipment: 'buy' },
    5: { fuelOre: 'sell', organics: 'buy', equipment: 'sell' },
    6: { fuelOre: 'buy', organics: 'sell', equipment: 'sell' },
    7: { fuelOre: 'sell', organics: 'sell', equipment: 'sell' },
    8: { fuelOre: 'buy', organics: 'buy', equipment: 'buy' },
};
exports.CLASS_NAMES = {
    0: 'StarDock',
    1: 'Ore Exporter',
    2: 'Organics Exporter',
    3: 'Equipment Exporter',
    4: 'Agricultural Hub',
    5: 'Industrial Hub',
    6: 'Manufacturing Hub',
    7: 'Free Trade Post',
    8: 'Bulk Importer',
};
function randomPortClass(rng) {
    // Weighted: classes 1-7 common, class 8 less common. StarDock (0) is placed manually.
    const choices = [1, 1, 2, 2, 3, 3, 4, 5, 6, 7, 8];
    return choices[Math.floor(rng() * choices.length)];
}
function createPort(sectorId, classId) {
    const trade = CLASS_TABLE[classId];
    const stock = { fuelOre: 0, organics: 0, equipment: 0 };
    for (const c of types_1.COMMODITIES) {
        stock[c] = trade[c] === 'none' ? 0 : Math.round(exports.STOCK_MAX * 0.5);
    }
    return {
        sectorId,
        classId,
        name: exports.CLASS_NAMES[classId] ?? `Class ${classId} Port`,
        trade,
        stock,
    };
}
// Price the port quotes for a unit of `commodity`, from the port's point of view.
// Works symmetrically for both 'sell' (port -> player) and 'buy' (player -> port):
// the fuller the port's stock, the cheaper it sells / the less eagerly it buys.
function quotePrice(port, commodity) {
    const base = types_1.BASE_PRICE[commodity];
    const pct = port.stock[commodity] / exports.STOCK_MAX; // 0..1
    const multiplier = 1.5 - pct; // 0.5 .. 1.5
    return Math.max(1, Math.round(base * multiplier));
}
function maxQuantity(port, commodity, direction) {
    if (direction === 'buying-from-port') {
        // limited by how much stock the port has to sell
        return Math.floor(port.stock[commodity]);
    }
    // selling-to-port: limited by remaining warehouse room
    return Math.floor(exports.STOCK_MAX - port.stock[commodity]);
}
// Economy tick: sell-stock drifts back up toward 70%, buy-stock drifts back down toward 30%,
// so prices recover over time after players trade.
function regenPort(port, rate = 0.03) {
    for (const c of types_1.COMMODITIES) {
        const dir = port.trade[c];
        if (dir === 'none')
            continue;
        const target = dir === 'sell' ? exports.STOCK_MAX * 0.7 : exports.STOCK_MAX * 0.3;
        const delta = (target - port.stock[c]) * rate;
        port.stock[c] = Math.min(exports.STOCK_MAX, Math.max(0, port.stock[c] + delta));
    }
}
