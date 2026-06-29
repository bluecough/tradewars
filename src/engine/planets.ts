import type { Universe } from './Universe';
import { COMMODITY_LABEL, PlayerRecord } from '../types';
import { cargoFree } from '../galaxy/ships';
import { GameError } from './errors';

// Colonists ride in cargo holds alongside trade goods, and the starting
// Merchant Cruiser only has 40 holds -- keep this low enough that a new
// player can claim a planet without first having to grind for a bigger ship.
const MIN_COLONISTS_TO_CLAIM = 30;

function requirePlanetHere(universe: Universe, player: PlayerRecord, planetName: string) {
  const sector = universe.sectorsById.get(player.sector);
  if (!sector) throw new GameError('Unknown sector.');
  const planet = sector.planetIds
    .map((id) => universe.planetsById.get(id))
    .find((p) => p && p.name.toLowerCase() === planetName.toLowerCase());
  if (!planet) throw new GameError(`No planet named "${planetName}" in this sector.`);
  return planet;
}

export function colonizePlanet(universe: Universe, player: PlayerRecord, planetName: string): string {
  const planet = requirePlanetHere(universe, player, planetName);
  if (planet.ownerId) {
    if (planet.ownerId === player.id) throw new GameError(`You already own ${planet.name}.`);
    throw new GameError(`${planet.name} is already claimed.`);
  }
  if (player.ship.cargo.colonists < MIN_COLONISTS_TO_CLAIM) {
    throw new GameError(
      `Claiming a planet takes at least ${MIN_COLONISTS_TO_CLAIM} colonists aboard. You have ${player.ship.cargo.colonists}.`,
    );
  }
  planet.ownerId = player.id;
  planet.colonists = player.ship.cargo.colonists;
  player.ship.cargo.colonists = 0;
  player.planetsOwned.push(planet.id);
  return `You establish a colony on ${planet.name} with ${planet.colonists} colonists. It will produce ${COMMODITY_LABEL[planet.resource]}.`;
}

export function depositColonists(
  universe: Universe,
  player: PlayerRecord,
  planetName: string,
  qty: number,
): string {
  const planet = requirePlanetHere(universe, player, planetName);
  if (planet.ownerId !== player.id) throw new GameError(`You don't own ${planet.name}.`);
  if (qty <= 0) throw new GameError('Quantity must be positive.');
  if (qty > player.ship.cargo.colonists) {
    throw new GameError(`You only have ${player.ship.cargo.colonists} colonists aboard.`);
  }
  planet.colonists += qty;
  player.ship.cargo.colonists -= qty;
  return `Transferred ${qty} colonists to ${planet.name} (population now ${planet.colonists}).`;
}

export function collectProduction(universe: Universe, player: PlayerRecord, planetName: string): string {
  const planet = requirePlanetHere(universe, player, planetName);
  if (planet.ownerId !== player.id) throw new GameError(`You don't own ${planet.name}.`);
  const ready = Math.floor(planet.production);
  if (ready <= 0) throw new GameError(`${planet.name} has no goods ready for pickup yet.`);
  const space = cargoFree(player.ship);
  const take = Math.min(ready, space);
  if (take <= 0) throw new GameError('Your cargo holds are full.');
  player.ship.cargo[planet.resource] += take;
  planet.production -= take;
  return `Collected ${take} ${COMMODITY_LABEL[planet.resource]} from ${planet.name}.`;
}

// Tick: owned, populated planets slowly produce their resource.
export function tickPlanets(universe: Universe) {
  for (const planet of universe.planets) {
    if (!planet.ownerId || planet.colonists <= 0) continue;
    const cap = planet.colonists * 5;
    if (planet.production < cap) {
      planet.production = Math.min(cap, planet.production + planet.colonists * 0.002);
    }
    // Slow natural population growth, capped.
    if (planet.colonists < 50000) {
      planet.colonists += planet.colonists * 0.0005;
    }
  }
}
