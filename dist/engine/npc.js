"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.spawnInitialNpcs = spawnInitialNpcs;
exports.tickNpcs = tickNpcs;
const crypto_1 = require("crypto");
const generate_1 = require("../galaxy/generate");
const combat_1 = require("./combat");
const PIRATE_DENSITY = 1 / 14; // roughly one pirate per 14 sectors
const FEDERATION_PATROL_COUNT = 6;
function spawnInitialNpcs(sectors) {
    const npcs = [];
    for (const sector of sectors) {
        if (generate_1.SAFE_ZONE_SECTORS.includes(sector.id))
            continue;
        if (Math.random() < PIRATE_DENSITY) {
            npcs.push({
                id: (0, crypto_1.randomUUID)(),
                kind: 'pirate',
                sector: sector.id,
                fighters: 20 + Math.floor(Math.random() * 60),
                hull: 40 + Math.floor(Math.random() * 80),
                homeSector: sector.id,
            });
        }
    }
    for (let i = 0; i < FEDERATION_PATROL_COUNT; i++) {
        const sectorId = generate_1.SAFE_ZONE_SECTORS[i % generate_1.SAFE_ZONE_SECTORS.length];
        npcs.push({
            id: (0, crypto_1.randomUUID)(),
            kind: 'federation',
            sector: sectorId,
            fighters: 100 + Math.floor(Math.random() * 60),
            hull: 200 + Math.floor(Math.random() * 80),
            homeSector: sectorId,
        });
    }
    return npcs;
}
// Called periodically by the universe tick loop: NPCs wander and occasionally
// ambush a player who shares their sector.
function tickNpcs(universe) {
    for (const npc of [...universe.npcs]) {
        const sector = universe.sectorsById.get(npc.sector);
        if (!sector)
            continue;
        // Movement
        if (Math.random() < 0.25 && sector.warps.length > 0) {
            const candidates = sector.warps
                .map((id) => universe.sectorsById.get(id))
                .filter((s) => !!s)
                .filter((s) => (npc.kind === 'pirate' ? !s.safeZone : s.safeZone || isNearSafeZone(s)));
            if (candidates.length > 0) {
                const target = candidates[Math.floor(Math.random() * candidates.length)];
                npc.sector = target.id;
                continue;
            }
        }
        // Aggression
        const playersHere = universe.playersInSector(npc.sector);
        if (playersHere.length === 0)
            continue;
        const target = playersHere[Math.floor(Math.random() * playersHere.length)];
        if (npc.kind === 'pirate' && Math.random() < 0.2) {
            (0, combat_1.npcAttackPlayer)(universe, npc, target);
        }
        else if (npc.kind === 'federation' && target.alignment <= -50 && Math.random() < 0.5) {
            (0, combat_1.npcAttackPlayer)(universe, npc, target);
        }
    }
}
function isNearSafeZone(sector) {
    return sector.safeZone || sector.warps.some((id) => generate_1.SAFE_ZONE_SECTORS.includes(id));
}
