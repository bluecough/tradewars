"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.prompt = void 0;
exports.handleCommand = handleCommand;
const ships_1 = require("../galaxy/ships");
const errors_1 = require("../engine/errors");
const trade_1 = require("../engine/trade");
const combat_1 = require("../engine/combat");
const stardock_1 = require("../engine/stardock");
const planets_1 = require("../engine/planets");
const render_1 = require("./render");
Object.defineProperty(exports, "prompt", { enumerable: true, get: function () { return render_1.prompt; } });
const ansi_1 = require("./ansi");
const COMMODITY_ALIASES = {
    ore: 'fuelOre',
    fuelore: 'fuelOre',
    fuel: 'fuelOre',
    organics: 'organics',
    org: 'organics',
    equipment: 'equipment',
    equip: 'equipment',
    eq: 'equipment',
};
function resolveCommodity(token) {
    if (!token)
        throw new errors_1.GameError('Specify a commodity: ore, organics, or equipment.');
    const c = COMMODITY_ALIASES[token.toLowerCase()];
    if (!c)
        throw new errors_1.GameError(`Unknown commodity "${token}". Try ore, organics, or equipment.`);
    return c;
}
function requireTurns(player, amount) {
    if (player.turns < amount) {
        throw new errors_1.GameError(`Out of turns. You have ${player.turns}; this needs ${amount}. Turns regenerate over time.`);
    }
}
function handleCommand(ctx, rawLine) {
    const { universe, player } = ctx;
    universe.refreshTurns(player);
    player.lastSeen = Date.now();
    const line = rawLine.trim();
    if (!line)
        return { text: framed('') };
    const [cmdRaw, ...args] = line.split(/\s+/);
    const cmd = cmdRaw.toLowerCase();
    try {
        switch (cmd) {
            case 'l':
            case 'look':
                return { text: framed((0, render_1.sectorView)(universe, player)) };
            case 'm':
            case 'move':
            case 'warp':
                return { text: framed(doMove(ctx, args)) };
            case 'd':
            case 'status':
                return { text: framed((0, render_1.shipStatusBlock)(player)) };
            case 'p':
            case 'port':
                return { text: framed((0, render_1.portView)(universe, player)) };
            case 'buy':
                return { text: framed((0, trade_1.buyFromPort)(universe, player, resolveCommodity(args[0]), parseInt(args[1], 10))) };
            case 'sell':
                return { text: framed((0, trade_1.sellToPort)(universe, player, resolveCommodity(args[0]), parseInt(args[1], 10))) };
            case 'a':
            case 'attack':
                return { text: framed(doAttack(ctx, args)) };
            case 'shipyard':
                return { text: framed([(0, ansi_1.bold)('--- StarDock Shipyard ---'), ...(0, stardock_1.listShipyard)()].join('\r\n')) };
            case 'buyship':
                return { text: framed((0, stardock_1.buyShip)(universe, player, (args[0] ?? '').toLowerCase())) };
            case 'buyfighters':
                return { text: framed((0, stardock_1.buyFighters)(universe, player, parseInt(args[0], 10))) };
            case 'buyshields':
                return { text: framed((0, stardock_1.buyShields)(universe, player, parseInt(args[0], 10))) };
            case 'repair':
                return { text: framed((0, stardock_1.repairHull)(universe, player)) };
            case 'boardcolonists':
            case 'colonists':
                return { text: framed((0, stardock_1.boardColonists)(universe, player, parseInt(args[0], 10))) };
            case 'claim':
                return { text: framed((0, planets_1.colonizePlanet)(universe, player, args.join(' '))) };
            case 'deposit': {
                const qty = parseInt(args[0], 10);
                const name = args.slice(1).join(' ');
                return { text: framed((0, planets_1.depositColonists)(universe, player, name, qty)) };
            }
            case 'collect':
                return { text: framed((0, planets_1.collectProduction)(universe, player, args.join(' '))) };
            case 'rank':
            case 'top':
                return { text: framed((0, render_1.leaderboard)(universe)) };
            case 'who':
                return { text: framed((0, render_1.whoList)(universe)) };
            case 'say': {
                const msg = args.join(' ');
                if (!msg)
                    throw new errors_1.GameError('Say what?');
                universe.broadcast(`${(0, ansi_1.brightYellow)('[radio]')} ${player.username}: ${msg}`, player.id);
                return { text: framed(`You broadcast: "${msg}"`) };
            }
            case 'help':
            case '?':
                return { text: framed((0, render_1.helpText)()) };
            case 'quit':
            case 'logoff':
            case 'exit':
                return { text: '\r\nSafe travels, commander. Disconnecting...\r\n', quit: true };
            default:
                return { text: framed((0, ansi_1.red)(`Unknown command "${cmdRaw}". Type HELP for a list of commands.`)) };
        }
    }
    catch (err) {
        if (err instanceof errors_1.GameError) {
            return { text: framed((0, ansi_1.red)(err.message)) };
        }
        console.error('[command error]', err);
        return { text: framed((0, ansi_1.red)('Something went wrong processing that command.')) };
    }
}
function framed(body) {
    return `${body}\r\n`;
}
function doMove(ctx, args) {
    const { universe, player } = ctx;
    const target = parseInt(args[0], 10);
    if (!target)
        throw new errors_1.GameError('Move where? Usage: MOVE <sector number>');
    const sector = universe.sectorsById.get(player.sector);
    if (!sector)
        throw new errors_1.GameError('You are lost in unmapped space.');
    if (!sector.warps.includes(target)) {
        throw new errors_1.GameError(`No direct warp to sector ${target}. Available warps: ${sector.warps.join(', ')}`);
    }
    const shipDef = (0, ships_1.getShipClass)(player.ship.classKey);
    requireTurns(player, shipDef.warpCost);
    player.turns -= shipDef.warpCost;
    for (const other of universe.playersInSector(player.sector, player.id)) {
        universe.sendToPlayer(other.id, (0, ansi_1.dim)(`${player.username} warps out toward sector ${target}.`));
    }
    player.sector = target;
    for (const other of universe.playersInSector(player.sector, player.id)) {
        universe.sendToPlayer(other.id, (0, ansi_1.dim)(`${player.username} warps in.`));
    }
    return `${(0, render_1.statusLine)(player)}\r\n${(0, render_1.sectorView)(universe, player)}`;
}
function doAttack(ctx, args) {
    const { universe, player } = ctx;
    const targetName = args.join(' ').trim();
    if (!targetName)
        throw new errors_1.GameError('Attack whom? Usage: ATTACK <player or "pirate"/"federation">');
    const sector = universe.sectorsById.get(player.sector);
    if (!sector)
        throw new errors_1.GameError('You are lost in unmapped space.');
    if (sector.safeZone)
        throw new errors_1.GameError('Federation regulations forbid combat in this sector.');
    requireTurns(player, 1);
    const targetPlayer = universe
        .playersInSector(player.sector, player.id)
        .find((p) => p.username.toLowerCase() === targetName.toLowerCase());
    if (targetPlayer) {
        player.turns -= 1;
        const outcome = (0, combat_1.playerAttackPlayer)(universe, player, targetPlayer);
        return outcome.log.join('\r\n');
    }
    const npc = universe
        .npcsInSector(player.sector)
        .find((n) => n.kind.startsWith(targetName.toLowerCase()) || targetName.toLowerCase().startsWith(n.kind));
    if (npc) {
        player.turns -= 1;
        const outcome = (0, combat_1.playerAttackNpc)(universe, player, npc);
        return outcome.log.join('\r\n');
    }
    throw new errors_1.GameError(`No such target "${targetName}" in this sector.`);
}
