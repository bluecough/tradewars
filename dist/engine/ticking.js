"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.startUniverseClock = startUniverseClock;
const ports_1 = require("../galaxy/ports");
const npc_1 = require("./npc");
const planets_1 = require("./planets");
const persistence_1 = require("../persistence");
const ECONOMY_TICK_MS = 15000;
const AUTOSAVE_MS = 60000;
function startUniverseClock(universe) {
    const economyTimer = setInterval(() => {
        for (const port of universe.ports)
            (0, ports_1.regenPort)(port);
        (0, planets_1.tickPlanets)(universe);
        (0, npc_1.tickNpcs)(universe);
    }, ECONOMY_TICK_MS);
    const saveTimer = setInterval(() => {
        (0, persistence_1.saveUniverse)(universe.toSave());
    }, AUTOSAVE_MS);
    return function stopUniverseClock() {
        clearInterval(economyTimer);
        clearInterval(saveTimer);
    };
}
