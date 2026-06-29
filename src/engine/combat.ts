import type { Universe } from './Universe';
import { NpcState, PlayerRecord } from '../types';
import { getShipClass, makeStartingShip, shipValue } from '../galaxy/ships';

export interface CombatUnit {
  hull: number;
  hullMax: number;
  shields: number;
  shieldMax: number;
  fighters: number;
  weapon: number;
}

export interface RoundResult {
  attackerDamage: number;
  defenderDamage: number;
  defenderDestroyed: boolean;
  attackerDestroyed: boolean;
}

export function attackPower(u: CombatUnit): number {
  return u.weapon * (1 + u.fighters / 100);
}

function applyDamage(u: CombatUnit, dmg: number) {
  let remaining = dmg;
  if (u.shields > 0) {
    const absorbed = Math.min(u.shields, remaining);
    u.shields -= absorbed;
    remaining -= absorbed;
  }
  if (remaining > 0) {
    u.hull -= remaining;
    const fighterLoss = Math.min(u.fighters, Math.ceil(remaining / 3));
    u.fighters -= fighterLoss;
  }
}

export function fightRound(
  attacker: CombatUnit,
  defender: CombatUnit,
  rng: () => number = Math.random,
): RoundResult {
  const attackerDamage = Math.max(1, Math.round(attackPower(attacker) * (0.85 + rng() * 0.3)));
  applyDamage(defender, attackerDamage);
  const defenderDestroyed = defender.hull <= 0;

  let defenderDamage = 0;
  let attackerDestroyed = false;
  if (!defenderDestroyed) {
    defenderDamage = Math.max(1, Math.round(attackPower(defender) * (0.85 + rng() * 0.3)));
    applyDamage(attacker, defenderDamage);
    attackerDestroyed = attacker.hull <= 0;
  }

  return { attackerDamage, defenderDamage, defenderDestroyed, attackerDestroyed };
}

function playerToUnit(p: PlayerRecord): CombatUnit {
  const def = getShipClass(p.ship.classKey);
  return {
    hull: p.ship.hull,
    hullMax: def.hullMax,
    shields: p.ship.shields,
    shieldMax: def.shieldMax,
    fighters: p.ship.fighters,
    weapon: def.weapon,
  };
}

function writeUnitBackToPlayer(p: PlayerRecord, u: CombatUnit) {
  p.ship.hull = Math.max(0, u.hull);
  p.ship.shields = Math.max(0, u.shields);
  p.ship.fighters = Math.max(0, u.fighters);
}

function npcToUnit(n: NpcState): CombatUnit {
  return { hull: n.hull, hullMax: n.hull, shields: 0, shieldMax: 0, fighters: n.fighters, weapon: n.kind === 'federation' ? 6 : 4 };
}

const PIRATE_BOUNTY_PER_FIGHTER = 8;

export function respawnPlayer(universe: Universe, player: PlayerRecord) {
  player.ship = makeStartingShip();
  player.sector = player.homeSector;
  player.credits = Math.max(0, Math.round(player.credits * 0.5));
  player.deaths += 1;
}

export interface CombatOutcome {
  log: string[];
  ended: boolean;
}

export function playerAttackNpc(universe: Universe, player: PlayerRecord, npc: NpcState): CombatOutcome {
  const log: string[] = [];
  const atk = playerToUnit(player);
  const def = npcToUnit(npc);
  const result = fightRound(atk, def);
  writeUnitBackToPlayer(player, atk);
  npc.hull = Math.max(0, def.hull);
  npc.fighters = Math.max(0, def.fighters);

  log.push(
    `You open fire! ${result.attackerDamage} damage dealt, ${result.defenderDamage} damage taken.`,
  );

  if (result.defenderDestroyed) {
    const bounty = Math.max(250, npc.fighters * PIRATE_BOUNTY_PER_FIGHTER + 500);
    player.credits += bounty;
    player.experience += 50;
    player.kills += 1;
    player.alignment += npc.kind === 'pirate' ? 5 : -5;
    log.push(`The ${npc.kind} vessel is destroyed! You collect a ${bounty} credit bounty.`);
    universe.npcs = universe.npcs.filter((n) => n.id !== npc.id);
    universe.npcsById.delete(npc.id);
    return { log, ended: true };
  }

  if (result.attackerDestroyed) {
    log.push(`Your ship is torn apart! Escape pod ejects you back to sector ${player.homeSector}.`);
    universe.broadcast(`*** ${player.username}'s ship was destroyed in sector ${player.sector}! ***`, player.id);
    respawnPlayer(universe, player);
    return { log, ended: true };
  }

  return { log, ended: false };
}

export function playerAttackPlayer(
  universe: Universe,
  attacker: PlayerRecord,
  defender: PlayerRecord,
): CombatOutcome {
  const log: string[] = [];
  const atk = playerToUnit(attacker);
  const def = playerToUnit(defender);
  const result = fightRound(atk, def);
  writeUnitBackToPlayer(attacker, atk);
  writeUnitBackToPlayer(defender, def);

  log.push(
    `You attack ${defender.username}! ${result.attackerDamage} damage dealt, ${result.defenderDamage} damage taken.`,
  );
  universe.sendToPlayer(
    defender.id,
    `*** ${attacker.username} is attacking you in sector ${defender.sector}! ***\n` +
      `They deal ${result.attackerDamage} damage; you return ${result.defenderDamage}.`,
  );

  if (result.defenderDestroyed) {
    const loot = Math.round(defender.credits * 0.25);
    attacker.credits += loot;
    defender.credits -= loot;
    attacker.experience += 75;
    attacker.kills += 1;
    attacker.alignment -= 15;
    log.push(`${defender.username}'s ship is destroyed! You loot ${loot} credits.`);
    universe.sendToPlayer(
      defender.id,
      `*** Your ship was destroyed by ${attacker.username}! You limp home in an escape pod, losing ${loot} credits. ***`,
    );
    universe.broadcast(
      `*** ${attacker.username} destroyed ${defender.username}'s ship in sector ${defender.sector}! ***`,
      attacker.id,
    );
    respawnPlayer(universe, defender);
    return { log, ended: true };
  }

  if (result.attackerDestroyed) {
    log.push(`Your ship is destroyed! Escape pod ejects you back to sector ${attacker.homeSector}.`);
    universe.sendToPlayer(defender.id, `*** You destroyed ${attacker.username}'s ship! ***`);
    respawnPlayer(universe, attacker);
    return { log, ended: true };
  }

  return { log, ended: false };
}

export function npcAttackPlayer(universe: Universe, npc: NpcState, player: PlayerRecord) {
  const atk = npcToUnit(npc);
  const def = playerToUnit(player);
  const result = fightRound(atk, def);
  npc.hull = Math.max(0, atk.hull);
  npc.fighters = Math.max(0, atk.fighters);
  writeUnitBackToPlayer(player, def);

  const label = npc.kind === 'pirate' ? 'A pirate raider' : 'A Federation patrol';
  universe.sendToPlayer(
    player.id,
    `*** ${label} ambushes you in sector ${player.sector}! They deal ${result.attackerDamage} damage; you return ${result.defenderDamage}. ***`,
  );

  if (result.defenderDestroyed) {
    universe.sendToPlayer(
      player.id,
      `*** Your ship is destroyed! Escape pod ejects you back to sector ${player.homeSector}. ***`,
    );
    universe.broadcast(`*** ${player.username}'s ship was destroyed by ${label.toLowerCase()} in sector ${player.sector}! ***`, player.id);
    respawnPlayer(universe, player);
  } else if (result.attackerDestroyed) {
    universe.npcs = universe.npcs.filter((n) => n.id !== npc.id);
    universe.npcsById.delete(npc.id);
    universe.sendToPlayer(player.id, `*** You destroyed the ${npc.kind === 'pirate' ? 'pirate raider' : 'Federation patrol'} that ambushed you! ***`);
  }
}

export function netWorth(player: PlayerRecord): number {
  return (
    player.credits +
    shipValue(player.ship) +
    player.planetsOwned.length * 5000 +
    player.experience * 10
  );
}
