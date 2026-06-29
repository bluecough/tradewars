"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buyFromPort = buyFromPort;
exports.sellToPort = sellToPort;
const types_1 = require("../types");
const ports_1 = require("../galaxy/ports");
const ships_1 = require("../galaxy/ships");
const errors_1 = require("./errors");
function requirePort(universe, player) {
    const port = universe.portsBySector.get(player.sector);
    if (!port)
        throw new errors_1.GameError('There is no trading port in this sector.');
    return port;
}
function buyFromPort(universe, player, commodity, qty) {
    const port = requirePort(universe, player);
    if (port.trade[commodity] !== 'sell') {
        throw new errors_1.GameError(`This port does not sell ${types_1.COMMODITY_LABEL[commodity]}.`);
    }
    if (qty <= 0)
        throw new errors_1.GameError('Quantity must be positive.');
    const available = (0, ports_1.maxQuantity)(port, commodity, 'buying-from-port');
    if (qty > available) {
        throw new errors_1.GameError(`The port only has ${available} units of ${types_1.COMMODITY_LABEL[commodity]} in stock.`);
    }
    if (qty > (0, ships_1.cargoFree)(player.ship)) {
        throw new errors_1.GameError(`Not enough cargo space. You have ${(0, ships_1.cargoFree)(player.ship)} holds free.`);
    }
    const price = (0, ports_1.quotePrice)(port, commodity);
    const total = price * qty;
    if (total > player.credits) {
        throw new errors_1.GameError(`You can't afford that. ${total} credits needed, you have ${player.credits}.`);
    }
    player.credits -= total;
    player.ship.cargo[commodity] += qty;
    port.stock[commodity] -= qty;
    return `Purchased ${qty} ${types_1.COMMODITY_LABEL[commodity]} for ${total} credits (${price}/unit).`;
}
function sellToPort(universe, player, commodity, qty) {
    const port = requirePort(universe, player);
    if (port.trade[commodity] !== 'buy') {
        throw new errors_1.GameError(`This port does not buy ${types_1.COMMODITY_LABEL[commodity]}.`);
    }
    if (qty <= 0)
        throw new errors_1.GameError('Quantity must be positive.');
    if (qty > player.ship.cargo[commodity]) {
        throw new errors_1.GameError(`You only have ${player.ship.cargo[commodity]} ${types_1.COMMODITY_LABEL[commodity]} aboard.`);
    }
    const room = (0, ports_1.maxQuantity)(port, commodity, 'selling-to-port');
    if (qty > room) {
        throw new errors_1.GameError(`The port's warehouse only has room for ${room} more units.`);
    }
    const price = (0, ports_1.quotePrice)(port, commodity);
    const total = price * qty;
    player.credits += total;
    player.ship.cargo[commodity] -= qty;
    port.stock[commodity] += qty;
    return `Sold ${qty} ${types_1.COMMODITY_LABEL[commodity]} for ${total} credits (${price}/unit).`;
}
