import { Universe } from './Universe';
import { regenPort } from '../galaxy/ports';
import { tickNpcs } from './npc';
import { tickPlanets } from './planets';
import { saveUniverse } from '../persistence';

const ECONOMY_TICK_MS = 15_000;
const AUTOSAVE_MS = 60_000;

export function startUniverseClock(universe: Universe) {
  const economyTimer = setInterval(() => {
    for (const port of universe.ports) regenPort(port);
    tickPlanets(universe);
    tickNpcs(universe);
  }, ECONOMY_TICK_MS);

  const saveTimer = setInterval(() => {
    saveUniverse(universe.toSave());
  }, AUTOSAVE_MS);

  return function stopUniverseClock() {
    clearInterval(economyTimer);
    clearInterval(saveTimer);
  };
}
