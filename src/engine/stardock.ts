import type { Universe } from './Universe';
import { PlayerRecord } from '../types';
import { cargoFree, getShipClass, shipValue, SHIP_CLASSES } from '../galaxy/ships';
import { STARDOCK_SECTOR } from '../galaxy/generate';
import { GameError } from './errors';

const FIGHTER_COST = 50;
const SHIELD_COST = 75;
const HULL_REPAIR_COST = 30;
const COLONIST_COST = 5;

function requireStardock(player: PlayerRecord) {
  if (player.sector !== STARDOCK_SECTOR) {
    throw new GameError('You must be docked at the StarDock (sector 1) to do that.');
  }
}

export function listShipyard(): string[] {
  return SHIP_CLASSES.map(
    (s) =>
      `${s.name.padEnd(22)} cost:${String(s.cost).padStart(7)}  hull:${s.hullMax} shield:${s.shieldMax} holds:${s.holds} fighters:${s.fighterMax} weapon:${s.weapon}`,
  );
}

export function buyShip(universe: Universe, player: PlayerRecord, shipKey: string): string {
  requireStardock(player);
  const def = getShipClass(shipKey);
  if (def.key === player.ship.classKey) {
    throw new GameError(`You already fly a ${def.name}.`);
  }
  const tradeIn = Math.round(shipValue(player.ship) * 0.5);
  const cost = Math.max(0, def.cost - tradeIn);
  if (cost > player.credits) {
    throw new GameError(`Not enough credits. Need ${cost} after trade-in (you have ${player.credits}).`);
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

export function buyFighters(universe: Universe, player: PlayerRecord, qty: number): string {
  requireStardock(player);
  if (qty <= 0) throw new GameError('Quantity must be positive.');
  const def = getShipClass(player.ship.classKey);
  const room = def.fighterMax - player.ship.fighters;
  if (qty > room) throw new GameError(`Your ship can only hold ${room} more fighters.`);
  const cost = qty * FIGHTER_COST;
  if (cost > player.credits) throw new GameError(`Need ${cost} credits, you have ${player.credits}.`);
  player.credits -= cost;
  player.ship.fighters += qty;
  return `Purchased ${qty} fighters for ${cost} credits.`;
}

export function buyShields(universe: Universe, player: PlayerRecord, qty: number): string {
  requireStardock(player);
  if (qty <= 0) throw new GameError('Quantity must be positive.');
  const def = getShipClass(player.ship.classKey);
  const room = def.shieldMax - player.ship.shields;
  if (qty > room) throw new GameError(`Your shields can only hold ${room} more units.`);
  const cost = qty * SHIELD_COST;
  if (cost > player.credits) throw new GameError(`Need ${cost} credits, you have ${player.credits}.`);
  player.credits -= cost;
  player.ship.shields += qty;
  return `Charged ${qty} shield units for ${cost} credits.`;
}

export function repairHull(universe: Universe, player: PlayerRecord): string {
  requireStardock(player);
  const def = getShipClass(player.ship.classKey);
  const missing = def.hullMax - player.ship.hull;
  if (missing <= 0) throw new GameError('Your hull is already at full integrity.');
  const cost = missing * HULL_REPAIR_COST;
  if (cost > player.credits) {
    const affordable = Math.floor(player.credits / HULL_REPAIR_COST);
    if (affordable <= 0) throw new GameError(`Repairs cost ${HULL_REPAIR_COST}/point; you have ${player.credits} credits.`);
    player.ship.hull += affordable;
    player.credits -= affordable * HULL_REPAIR_COST;
    return `Partial repair: +${affordable} hull for ${affordable * HULL_REPAIR_COST} credits. Come back when you have more credits.`;
  }
  player.ship.hull = def.hullMax;
  player.credits -= cost;
  return `Hull fully repaired for ${cost} credits.`;
}

export function boardColonists(universe: Universe, player: PlayerRecord, qty: number): string {
  requireStardock(player);
  if (qty <= 0) throw new GameError('Quantity must be positive.');
  const space = cargoFree(player.ship);
  if (qty > space) throw new GameError(`You only have ${space} cargo holds free.`);
  const cost = qty * COLONIST_COST;
  if (cost > player.credits) throw new GameError(`Need ${cost} credits, you have ${player.credits}.`);
  player.credits -= cost;
  player.ship.cargo.colonists += qty;
  return `${qty} colonists board your ship for the journey (${cost} credits in transport fees).`;
}
