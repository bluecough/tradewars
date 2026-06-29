import type { Universe } from './Universe';
import { Commodity, COMMODITY_LABEL, PlayerRecord } from '../types';
import { maxQuantity, quotePrice } from '../galaxy/ports';
import { cargoFree } from '../galaxy/ships';
import { GameError } from './errors';

function requirePort(universe: Universe, player: PlayerRecord) {
  const port = universe.portsBySector.get(player.sector);
  if (!port) throw new GameError('There is no trading port in this sector.');
  return port;
}

export function buyFromPort(
  universe: Universe,
  player: PlayerRecord,
  commodity: Commodity,
  qty: number,
): string {
  const port = requirePort(universe, player);
  if (port.trade[commodity] !== 'sell') {
    throw new GameError(`This port does not sell ${COMMODITY_LABEL[commodity]}.`);
  }
  if (qty <= 0) throw new GameError('Quantity must be positive.');
  const available = maxQuantity(port, commodity, 'buying-from-port');
  if (qty > available) {
    throw new GameError(`The port only has ${available} units of ${COMMODITY_LABEL[commodity]} in stock.`);
  }
  if (qty > cargoFree(player.ship)) {
    throw new GameError(`Not enough cargo space. You have ${cargoFree(player.ship)} holds free.`);
  }
  const price = quotePrice(port, commodity);
  const total = price * qty;
  if (total > player.credits) {
    throw new GameError(`You can't afford that. ${total} credits needed, you have ${player.credits}.`);
  }
  player.credits -= total;
  player.ship.cargo[commodity] += qty;
  port.stock[commodity] -= qty;
  return `Purchased ${qty} ${COMMODITY_LABEL[commodity]} for ${total} credits (${price}/unit).`;
}

export function sellToPort(
  universe: Universe,
  player: PlayerRecord,
  commodity: Commodity,
  qty: number,
): string {
  const port = requirePort(universe, player);
  if (port.trade[commodity] !== 'buy') {
    throw new GameError(`This port does not buy ${COMMODITY_LABEL[commodity]}.`);
  }
  if (qty <= 0) throw new GameError('Quantity must be positive.');
  if (qty > player.ship.cargo[commodity]) {
    throw new GameError(`You only have ${player.ship.cargo[commodity]} ${COMMODITY_LABEL[commodity]} aboard.`);
  }
  const room = maxQuantity(port, commodity, 'selling-to-port');
  if (qty > room) {
    throw new GameError(`The port's warehouse only has room for ${room} more units.`);
  }
  const price = quotePrice(port, commodity);
  const total = price * qty;
  player.credits += total;
  player.ship.cargo[commodity] -= qty;
  port.stock[commodity] += qty;
  return `Sold ${qty} ${COMMODITY_LABEL[commodity]} for ${total} credits (${price}/unit).`;
}
