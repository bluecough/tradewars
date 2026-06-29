import type { Universe } from '../engine/Universe';
import { Commodity, PlayerRecord } from '../types';
import { getShipClass } from '../galaxy/ships';
import { GameError } from '../engine/errors';
import { buyFromPort, sellToPort } from '../engine/trade';
import { playerAttackNpc, playerAttackPlayer } from '../engine/combat';
import { boardColonists, buyFighters, buyShields, buyShip, listShipyard, repairHull } from '../engine/stardock';
import { colonizePlanet, collectProduction, depositColonists } from '../engine/planets';
import {
  helpText,
  leaderboard,
  portView,
  prompt,
  sectorView,
  shipStatusBlock,
  statusLine,
  whoList,
} from './render';
import { bold, brightYellow, dim, red } from './ansi';

export interface CommandContext {
  universe: Universe;
  player: PlayerRecord;
}

export interface CommandResult {
  text: string;
  quit?: boolean;
}

const COMMODITY_ALIASES: Record<string, Commodity> = {
  ore: 'fuelOre',
  fuelore: 'fuelOre',
  fuel: 'fuelOre',
  organics: 'organics',
  org: 'organics',
  equipment: 'equipment',
  equip: 'equipment',
  eq: 'equipment',
};

function resolveCommodity(token: string | undefined): Commodity {
  if (!token) throw new GameError('Specify a commodity: ore, organics, or equipment.');
  const c = COMMODITY_ALIASES[token.toLowerCase()];
  if (!c) throw new GameError(`Unknown commodity "${token}". Try ore, organics, or equipment.`);
  return c;
}

function requireTurns(player: PlayerRecord, amount: number) {
  if (player.turns < amount) {
    throw new GameError(`Out of turns. You have ${player.turns}; this needs ${amount}. Turns regenerate over time.`);
  }
}

export function handleCommand(ctx: CommandContext, rawLine: string): CommandResult {
  const { universe, player } = ctx;
  universe.refreshTurns(player);
  player.lastSeen = Date.now();

  const line = rawLine.trim();
  if (!line) return { text: framed('') };
  const [cmdRaw, ...args] = line.split(/\s+/);
  const cmd = cmdRaw.toLowerCase();

  try {
    switch (cmd) {
      case 'l':
      case 'look':
        return { text: framed(sectorView(universe, player)) };

      case 'm':
      case 'move':
      case 'warp':
        return { text: framed(doMove(ctx, args)) };

      case 'd':
      case 'status':
        return { text: framed(shipStatusBlock(player)) };

      case 'p':
      case 'port':
        return { text: framed(portView(universe, player)) };

      case 'buy':
        return { text: framed(buyFromPort(universe, player, resolveCommodity(args[0]), parseInt(args[1], 10))) };

      case 'sell':
        return { text: framed(sellToPort(universe, player, resolveCommodity(args[0]), parseInt(args[1], 10))) };

      case 'a':
      case 'attack':
        return { text: framed(doAttack(ctx, args)) };

      case 'shipyard':
        return { text: framed([bold('--- StarDock Shipyard ---'), ...listShipyard()].join('\r\n')) };

      case 'buyship':
        return { text: framed(buyShip(universe, player, (args[0] ?? '').toLowerCase())) };

      case 'buyfighters':
        return { text: framed(buyFighters(universe, player, parseInt(args[0], 10))) };

      case 'buyshields':
        return { text: framed(buyShields(universe, player, parseInt(args[0], 10))) };

      case 'repair':
        return { text: framed(repairHull(universe, player)) };

      case 'boardcolonists':
      case 'colonists':
        return { text: framed(boardColonists(universe, player, parseInt(args[0], 10))) };

      case 'claim':
        return { text: framed(colonizePlanet(universe, player, args.join(' '))) };

      case 'deposit': {
        const qty = parseInt(args[0], 10);
        const name = args.slice(1).join(' ');
        return { text: framed(depositColonists(universe, player, name, qty)) };
      }

      case 'collect':
        return { text: framed(collectProduction(universe, player, args.join(' '))) };

      case 'rank':
      case 'top':
        return { text: framed(leaderboard(universe)) };

      case 'who':
        return { text: framed(whoList(universe)) };

      case 'say': {
        const msg = args.join(' ');
        if (!msg) throw new GameError('Say what?');
        universe.broadcast(`${brightYellow('[radio]')} ${player.username}: ${msg}`, player.id);
        return { text: framed(`You broadcast: "${msg}"`) };
      }

      case 'help':
      case '?':
        return { text: framed(helpText()) };

      case 'quit':
      case 'logoff':
      case 'exit':
        return { text: '\r\nSafe travels, commander. Disconnecting...\r\n', quit: true };

      default:
        return { text: framed(red(`Unknown command "${cmdRaw}". Type HELP for a list of commands.`)) };
    }
  } catch (err) {
    if (err instanceof GameError) {
      return { text: framed(red(err.message)) };
    }
    console.error('[command error]', err);
    return { text: framed(red('Something went wrong processing that command.')) };
  }
}

function framed(body: string): string {
  return `${body}\r\n`;
}

function doMove(ctx: CommandContext, args: string[]): string {
  const { universe, player } = ctx;
  const target = parseInt(args[0], 10);
  if (!target) throw new GameError('Move where? Usage: MOVE <sector number>');
  const sector = universe.sectorsById.get(player.sector);
  if (!sector) throw new GameError('You are lost in unmapped space.');
  if (!sector.warps.includes(target)) {
    throw new GameError(`No direct warp to sector ${target}. Available warps: ${sector.warps.join(', ')}`);
  }
  const shipDef = getShipClass(player.ship.classKey);
  requireTurns(player, shipDef.warpCost);
  player.turns -= shipDef.warpCost;

  for (const other of universe.playersInSector(player.sector, player.id)) {
    universe.sendToPlayer(other.id, dim(`${player.username} warps out toward sector ${target}.`));
  }
  player.sector = target;
  for (const other of universe.playersInSector(player.sector, player.id)) {
    universe.sendToPlayer(other.id, dim(`${player.username} warps in.`));
  }

  return `${statusLine(player)}\r\n${sectorView(universe, player)}`;
}

function doAttack(ctx: CommandContext, args: string[]): string {
  const { universe, player } = ctx;
  const targetName = args.join(' ').trim();
  if (!targetName) throw new GameError('Attack whom? Usage: ATTACK <player or "pirate"/"federation">');

  const sector = universe.sectorsById.get(player.sector);
  if (!sector) throw new GameError('You are lost in unmapped space.');
  if (sector.safeZone) throw new GameError('Federation regulations forbid combat in this sector.');

  requireTurns(player, 1);

  const targetPlayer = universe
    .playersInSector(player.sector, player.id)
    .find((p) => p.username.toLowerCase() === targetName.toLowerCase());

  if (targetPlayer) {
    player.turns -= 1;
    const outcome = playerAttackPlayer(universe, player, targetPlayer);
    return outcome.log.join('\r\n');
  }

  const npc = universe
    .npcsInSector(player.sector)
    .find((n) => n.kind.startsWith(targetName.toLowerCase()) || targetName.toLowerCase().startsWith(n.kind));

  if (npc) {
    player.turns -= 1;
    const outcome = playerAttackNpc(universe, player, npc);
    return outcome.log.join('\r\n');
  }

  throw new GameError(`No such target "${targetName}" in this sector.`);
}

export { prompt };
