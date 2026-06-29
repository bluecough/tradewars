"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.welcomeBanner = welcomeBanner;
exports.statusLine = statusLine;
exports.shipStatusBlock = shipStatusBlock;
exports.sectorView = sectorView;
exports.portView = portView;
exports.leaderboard = leaderboard;
exports.whoList = whoList;
exports.helpText = helpText;
exports.prompt = prompt;
const types_1 = require("../types");
const ships_1 = require("../galaxy/ships");
const ports_1 = require("../galaxy/ports");
const combat_1 = require("../engine/combat");
const generate_1 = require("../galaxy/generate");
const ansi_1 = require("./ansi");
function welcomeBanner() {
    const lines = [
        '',
        (0, ansi_1.brightCyan)((0, ansi_1.bold)('===============================================================')),
        (0, ansi_1.brightYellow)((0, ansi_1.bold)('   T R A D E W A R S   ::  C O N T A I N E R   E D I T I O N')),
        (0, ansi_1.cyan)('   A persistent multiplayer space-trading BBS door game,'),
        (0, ansi_1.cyan)('   modernized and running live in a Docker container.'),
        (0, ansi_1.brightCyan)((0, ansi_1.bold)('===============================================================')),
        '',
    ];
    return lines.join('\r\n');
}
function statusLine(player) {
    const def = (0, ships_1.getShipClass)(player.ship.classKey);
    return (`${(0, ansi_1.dim)('Sect')} ${(0, ansi_1.brightYellow)((0, ansi_1.padNum)(player.sector, 3))}  ` +
        `${(0, ansi_1.dim)('Ship')} ${(0, ansi_1.pad)(def.name, 18)}  ` +
        `${(0, ansi_1.dim)('Cred')} ${(0, ansi_1.brightGreen)((0, ansi_1.padNum)(player.credits, 8))}  ` +
        `${(0, ansi_1.dim)('Trn')} ${(0, ansi_1.padNum)(player.turns, 4)}/${player.turnsMax}  ` +
        `${(0, ansi_1.dim)('Algn')} ${alignmentColor(player.alignment)}`);
}
function alignmentColor(a) {
    if (a > 0)
        return (0, ansi_1.green)(`+${a}`);
    if (a < 0)
        return (0, ansi_1.red)(String(a));
    return (0, ansi_1.dim)('0');
}
function shipStatusBlock(player) {
    const def = (0, ships_1.getShipClass)(player.ship.classKey);
    const c = player.ship.cargo;
    const lines = [
        (0, ansi_1.bold)('--- Ship Status ---------------------------------------------'),
        `Vessel:    ${def.name}`,
        `Hull:      ${player.ship.hull} / ${def.hullMax}`,
        `Shields:   ${player.ship.shields} / ${def.shieldMax}`,
        `Fighters:  ${player.ship.fighters} / ${def.fighterMax}`,
        `Cargo:     Ore ${c.fuelOre}  Organics ${c.organics}  Equipment ${c.equipment}  Colonists ${c.colonists}  (holds: ${def.holds})`,
        `Credits:   ${player.credits}`,
        `Turns:     ${player.turns} / ${player.turnsMax}`,
        `Alignment: ${player.alignment}`,
        `Kills/Deaths: ${player.kills}/${player.deaths}    Experience: ${player.experience}`,
        `Net worth: ${(0, combat_1.netWorth)(player)}`,
        (0, ansi_1.rule)(),
    ];
    return lines.join('\r\n');
}
function sectorView(universe, player) {
    const sector = universe.sectorsById.get(player.sector);
    if (!sector)
        return (0, ansi_1.red)('You are adrift in unmapped space!');
    const port = universe.portsBySector.get(sector.id);
    const lines = [];
    lines.push('');
    lines.push((0, ansi_1.bold)(`Sector ${sector.id}`) +
        (sector.id === generate_1.STARDOCK_SECTOR ? (0, ansi_1.brightCyan)('  [StarDock]') : '') +
        (sector.safeZone ? (0, ansi_1.green)('  [Federation Safe Zone]') : ''));
    if (sector.beacon)
        lines.push((0, ansi_1.dim)(`Beacon: ${sector.beacon}`));
    lines.push(`Warps to sector(s): ${(0, ansi_1.brightYellow)(sector.warps.join(', ') || 'none')}`);
    if (port) {
        lines.push(`Docking sensors detect a port: ${(0, ansi_1.magenta)(port.name)} (Class ${port.classId})`);
    }
    if (sector.id === generate_1.STARDOCK_SECTOR) {
        lines.push((0, ansi_1.magenta)('The StarDock offers ship upgrades, fighters, shields and repairs.'));
    }
    for (const pid of sector.planetIds) {
        const planet = universe.planetsById.get(pid);
        if (!planet)
            continue;
        const ownerTag = planet.ownerId
            ? planet.ownerId === player.id
                ? (0, ansi_1.green)('(yours)')
                : (0, ansi_1.dim)('(claimed)')
            : (0, ansi_1.yellow)('(unclaimed)');
        lines.push(`Planet: ${planet.name} ${ownerTag} -- ${types_1.COMMODITY_LABEL[planet.resource]} world`);
    }
    const others = universe.playersInSector(sector.id, player.id);
    for (const other of others) {
        lines.push((0, ansi_1.red)(`Another ship is here: ${other.username}`));
    }
    for (const npc of universe.npcsInSector(sector.id)) {
        const label = npc.kind === 'pirate' ? 'A pirate raider' : 'A Federation patrol ship';
        lines.push(npc.kind === 'pirate' ? (0, ansi_1.red)(`${label} lurks here.`) : (0, ansi_1.cyan)(`${label} is on patrol here.`));
    }
    return lines.join('\r\n');
}
function portView(universe, player) {
    const port = universe.portsBySector.get(player.sector);
    if (!port)
        return (0, ansi_1.red)('There is no port in this sector.');
    const lines = [(0, ansi_1.bold)(`--- ${port.name} (Class ${port.classId}) ---`)];
    for (const c of types_1.COMMODITIES) {
        const dir = port.trade[c];
        if (dir === 'none')
            continue;
        const price = (0, ports_1.quotePrice)(port, c);
        const pct = Math.round((port.stock[c] / ports_1.STOCK_MAX) * 100);
        const dirLabel = dir === 'sell' ? (0, ansi_1.green)('SELLS to you') : (0, ansi_1.yellow)('BUYS from you');
        lines.push(`${(0, ansi_1.pad)(types_1.COMMODITY_LABEL[c], 10)} ${dirLabel}   price: ${(0, ansi_1.padNum)(price, 4)}/unit   stock: ${(0, ansi_1.padNum)(pct, 3)}%`);
    }
    lines.push((0, ansi_1.rule)());
    lines.push((0, ansi_1.dim)('Use: BUY <ore|organics|equipment> <qty>   SELL <ore|organics|equipment> <qty>'));
    return lines.join('\r\n');
}
function leaderboard(universe) {
    const ranked = [...universe.players].sort((a, b) => (0, combat_1.netWorth)(b) - (0, combat_1.netWorth)(a)).slice(0, 10);
    const lines = [(0, ansi_1.bold)('--- Galactic Rankings ---------------------------------------')];
    ranked.forEach((p, i) => {
        lines.push(`${(0, ansi_1.padNum)(i + 1, 2)}. ${(0, ansi_1.pad)(p.username, 16)} worth:${(0, ansi_1.padNum)((0, combat_1.netWorth)(p), 9)}  kills:${(0, ansi_1.padNum)(p.kills, 3)}  algn:${(0, ansi_1.padNum)(p.alignment, 5)}${p.online ? (0, ansi_1.brightGreen)('  [online]') : ''}`);
    });
    if (ranked.length === 0)
        lines.push((0, ansi_1.dim)('No traders in the galaxy yet.'));
    lines.push((0, ansi_1.rule)());
    return lines.join('\r\n');
}
function whoList(universe) {
    const online = universe.players.filter((p) => p.online);
    const lines = [(0, ansi_1.bold)(`--- Online Now (${online.length}) ---------------------------------`)];
    for (const p of online) {
        const def = (0, ships_1.getShipClass)(p.ship.classKey);
        lines.push(`${(0, ansi_1.pad)(p.username, 16)} sector ${(0, ansi_1.padNum)(p.sector, 3)}   ${def.name}`);
    }
    if (online.length === 0)
        lines.push((0, ansi_1.dim)('Nobody else is online right now.'));
    lines.push((0, ansi_1.rule)());
    return lines.join('\r\n');
}
function helpText() {
    const rows = [
        ['L / LOOK', 'Look around the current sector'],
        ['M <sector>', 'Warp/move to an adjacent sector'],
        ['D', 'Show detailed ship status'],
        ['P', 'Show port trade screen (when docked at a port)'],
        ['BUY <commodity> <qty>', 'Buy a commodity from the port'],
        ['SELL <commodity> <qty>', 'Sell a commodity to the port'],
        ['A / ATTACK <target>', 'Attack a player or NPC in this sector'],
        ['SHIPYARD', 'List ships available at the StarDock (sector 1)'],
        ['BUYSHIP <key>', 'Purchase a new ship at the StarDock'],
        ['BUYFIGHTERS <qty>', 'Buy fighters at the StarDock'],
        ['BUYSHIELDS <qty>', 'Buy shield units at the StarDock'],
        ['REPAIR', 'Repair hull damage at the StarDock'],
        ['BOARDCOLONISTS <qty>', 'Board colonists at the StarDock (needed to claim planets)'],
        ['CLAIM <planet>', 'Colonize an unclaimed planet (needs colonists aboard)'],
        ['DEPOSIT <qty> <planet>', 'Transfer colonists from your ship to your planet'],
        ['COLLECT <planet>', 'Pick up accumulated goods from your planet'],
        ['RANK / TOP', 'Show the galactic leaderboard'],
        ['WHO', 'List who else is online'],
        ['SAY <message>', 'Broadcast a message on subspace radio'],
        ['HELP / ?', 'Show this help screen'],
        ['QUIT', 'Disconnect from the game'],
    ];
    const lines = [(0, ansi_1.bold)('--- Command Reference ----------------------------------------')];
    for (const [cmd, desc] of rows) {
        lines.push(`${(0, ansi_1.cyan)((0, ansi_1.pad)(cmd, 24))} ${desc}`);
    }
    lines.push((0, ansi_1.rule)());
    return lines.join('\r\n');
}
function prompt() {
    return (0, ansi_1.brightCyan)('Command> ');
}
