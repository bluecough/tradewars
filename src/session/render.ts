import type { Universe } from '../engine/Universe';
import { PlayerRecord, COMMODITIES, COMMODITY_LABEL } from '../types';
import { getShipClass } from '../galaxy/ships';
import { quotePrice, STOCK_MAX } from '../galaxy/ports';
import { netWorth } from '../engine/combat';
import { STARDOCK_SECTOR } from '../galaxy/generate';
import {
  bold,
  brightCyan,
  brightGreen,
  brightYellow,
  cyan,
  dim,
  green,
  magenta,
  pad,
  padNum,
  red,
  rule,
  yellow,
} from './ansi';

export function welcomeBanner(): string {
  const lines = [
    '',
    brightCyan(bold('===============================================================')),
    brightYellow(bold('   T R A D E W A R S   ::  C O N T A I N E R   E D I T I O N')),
    cyan('   A persistent multiplayer space-trading BBS door game,'),
    cyan('   modernized and running live in a Docker container.'),
    brightCyan(bold('===============================================================')),
    '',
  ];
  return lines.join('\r\n');
}

export function statusLine(player: PlayerRecord): string {
  const def = getShipClass(player.ship.classKey);
  return (
    `${dim('Sect')} ${brightYellow(padNum(player.sector, 3))}  ` +
    `${dim('Ship')} ${pad(def.name, 18)}  ` +
    `${dim('Cred')} ${brightGreen(padNum(player.credits, 8))}  ` +
    `${dim('Trn')} ${padNum(player.turns, 4)}/${player.turnsMax}  ` +
    `${dim('Algn')} ${alignmentColor(player.alignment)}`
  );
}

function alignmentColor(a: number): string {
  if (a > 0) return green(`+${a}`);
  if (a < 0) return red(String(a));
  return dim('0');
}

export function shipStatusBlock(player: PlayerRecord): string {
  const def = getShipClass(player.ship.classKey);
  const c = player.ship.cargo;
  const lines = [
    bold('--- Ship Status ---------------------------------------------'),
    `Vessel:    ${def.name}`,
    `Hull:      ${player.ship.hull} / ${def.hullMax}`,
    `Shields:   ${player.ship.shields} / ${def.shieldMax}`,
    `Fighters:  ${player.ship.fighters} / ${def.fighterMax}`,
    `Cargo:     Ore ${c.fuelOre}  Organics ${c.organics}  Equipment ${c.equipment}  Colonists ${c.colonists}  (holds: ${def.holds})`,
    `Credits:   ${player.credits}`,
    `Turns:     ${player.turns} / ${player.turnsMax}`,
    `Alignment: ${player.alignment}`,
    `Kills/Deaths: ${player.kills}/${player.deaths}    Experience: ${player.experience}`,
    `Net worth: ${netWorth(player)}`,
    rule(),
  ];
  return lines.join('\r\n');
}

export function sectorView(universe: Universe, player: PlayerRecord): string {
  const sector = universe.sectorsById.get(player.sector);
  if (!sector) return red('You are adrift in unmapped space!');
  const port = universe.portsBySector.get(sector.id);
  const lines: string[] = [];
  lines.push('');
  lines.push(
    bold(`Sector ${sector.id}`) +
      (sector.id === STARDOCK_SECTOR ? brightCyan('  [StarDock]') : '') +
      (sector.safeZone ? green('  [Federation Safe Zone]') : ''),
  );
  if (sector.beacon) lines.push(dim(`Beacon: ${sector.beacon}`));
  lines.push(`Warps to sector(s): ${brightYellow(sector.warps.join(', ') || 'none')}`);

  if (port) {
    lines.push(`Docking sensors detect a port: ${magenta(port.name)} (Class ${port.classId})`);
  }
  if (sector.id === STARDOCK_SECTOR) {
    lines.push(magenta('The StarDock offers ship upgrades, fighters, shields and repairs.'));
  }

  for (const pid of sector.planetIds) {
    const planet = universe.planetsById.get(pid);
    if (!planet) continue;
    const ownerTag = planet.ownerId
      ? planet.ownerId === player.id
        ? green('(yours)')
        : dim('(claimed)')
      : yellow('(unclaimed)');
    lines.push(`Planet: ${planet.name} ${ownerTag} -- ${COMMODITY_LABEL[planet.resource]} world`);
  }

  const others = universe.playersInSector(sector.id, player.id);
  for (const other of others) {
    lines.push(red(`Another ship is here: ${other.username}`));
  }

  for (const npc of universe.npcsInSector(sector.id)) {
    const label = npc.kind === 'pirate' ? 'A pirate raider' : 'A Federation patrol ship';
    lines.push(npc.kind === 'pirate' ? red(`${label} lurks here.`) : cyan(`${label} is on patrol here.`));
  }

  return lines.join('\r\n');
}

export function portView(universe: Universe, player: PlayerRecord): string {
  const port = universe.portsBySector.get(player.sector);
  if (!port) return red('There is no port in this sector.');
  const lines = [bold(`--- ${port.name} (Class ${port.classId}) ---`)];
  for (const c of COMMODITIES) {
    const dir = port.trade[c];
    if (dir === 'none') continue;
    const price = quotePrice(port, c);
    const pct = Math.round((port.stock[c] / STOCK_MAX) * 100);
    const dirLabel = dir === 'sell' ? green('SELLS to you') : yellow('BUYS from you');
    lines.push(
      `${pad(COMMODITY_LABEL[c], 10)} ${dirLabel}   price: ${padNum(price, 4)}/unit   stock: ${padNum(pct, 3)}%`,
    );
  }
  lines.push(rule());
  lines.push(dim('Use: BUY <ore|organics|equipment> <qty>   SELL <ore|organics|equipment> <qty>'));
  return lines.join('\r\n');
}

export function leaderboard(universe: Universe): string {
  const ranked = [...universe.players].sort((a, b) => netWorth(b) - netWorth(a)).slice(0, 10);
  const lines = [bold('--- Galactic Rankings ---------------------------------------')];
  ranked.forEach((p, i) => {
    lines.push(
      `${padNum(i + 1, 2)}. ${pad(p.username, 16)} worth:${padNum(netWorth(p), 9)}  kills:${padNum(
        p.kills,
        3,
      )}  algn:${padNum(p.alignment, 5)}${p.online ? brightGreen('  [online]') : ''}`,
    );
  });
  if (ranked.length === 0) lines.push(dim('No traders in the galaxy yet.'));
  lines.push(rule());
  return lines.join('\r\n');
}

export function whoList(universe: Universe): string {
  const online = universe.players.filter((p) => p.online);
  const lines = [bold(`--- Online Now (${online.length}) ---------------------------------`)];
  for (const p of online) {
    const def = getShipClass(p.ship.classKey);
    lines.push(`${pad(p.username, 16)} sector ${padNum(p.sector, 3)}   ${def.name}`);
  }
  if (online.length === 0) lines.push(dim('Nobody else is online right now.'));
  lines.push(rule());
  return lines.join('\r\n');
}

export function helpText(): string {
  const rows: [string, string][] = [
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
  const lines = [bold('--- Command Reference ----------------------------------------')];
  for (const [cmd, desc] of rows) {
    lines.push(`${cyan(pad(cmd, 24))} ${desc}`);
  }
  lines.push(rule());
  return lines.join('\r\n');
}

export function prompt(): string {
  return brightCyan('Command> ');
}
