"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.STARDOCK_SECTOR = exports.SAFE_ZONE_SECTORS = exports.GALAXY_SIZE = void 0;
exports.generateGalaxy = generateGalaxy;
const ports_1 = require("./ports");
exports.GALAXY_SIZE = 200;
exports.SAFE_ZONE_SECTORS = [1, 2, 3];
exports.STARDOCK_SECTOR = 1;
const BEACONS = [
    'Hazardous nebula -- sensors degraded',
    'Derelict hull detected, salvage rights unclear',
    'Federation patrol checkpoint',
    'Subspace anomaly reported by traders',
    'Ancient relay station, frequency unknown',
];
// Deterministic-ish RNG so a galaxy can optionally be reproduced from a seed.
function mulberry32(seed) {
    let a = seed >>> 0;
    return function rng() {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
function generateGalaxy(size = exports.GALAXY_SIZE, seed = Date.now()) {
    const rng = mulberry32(seed);
    const sectors = [];
    for (let id = 1; id <= size; id++) {
        sectors.push({
            id,
            warps: [],
            portId: null,
            planetIds: [],
            safeZone: exports.SAFE_ZONE_SECTORS.includes(id),
            beacon: null,
        });
    }
    const byId = (id) => sectors[id - 1];
    const MAX_WARPS = 6;
    function link(a, b) {
        if (a === b)
            return;
        const sa = byId(a);
        const sb = byId(b);
        if (sa.warps.includes(b))
            return;
        if (sa.warps.length >= MAX_WARPS || sb.warps.length >= MAX_WARPS)
            return;
        sa.warps.push(b);
        sb.warps.push(a);
    }
    // 1) Randomized spanning tree guarantees every sector is reachable.
    const order = Array.from({ length: size - 1 }, (_, i) => i + 2);
    for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
    }
    for (const id of order) {
        const parent = 1 + Math.floor(rng() * (id - 1));
        link(id, parent);
    }
    // 2) Sprinkle extra warps for a richer, more "graph-like" galaxy.
    const extraLinks = Math.floor(size * 0.6);
    for (let i = 0; i < extraLinks; i++) {
        const a = 1 + Math.floor(rng() * size);
        const b = 1 + Math.floor(rng() * size);
        link(a, b);
    }
    // 3) StarDock at sector 1, no commodity port there.
    const ports = [];
    // 4) Ports on a chunk of the remaining sectors.
    for (const sector of sectors) {
        if (sector.id === exports.STARDOCK_SECTOR)
            continue;
        if (rng() < 0.4) {
            const classId = (0, ports_1.randomPortClass)(rng);
            const port = (0, ports_1.createPort)(sector.id, classId);
            ports.push(port);
            sector.portId = sector.id;
        }
    }
    // 5) Unowned planets scattered through the galaxy.
    const planets = [];
    const resources = ['fuelOre', 'organics', 'equipment'];
    let planetCounter = 1;
    for (const sector of sectors) {
        if (sector.id === exports.STARDOCK_SECTOR)
            continue;
        if (rng() < 0.1) {
            const resource = resources[Math.floor(rng() * resources.length)];
            const planet = {
                id: `planet-${planetCounter++}`,
                sectorId: sector.id,
                name: `${randomPlanetName(rng)}`,
                ownerId: null,
                colonists: 0,
                resource,
                production: 0,
                citadelLevel: 0,
            };
            planets.push(planet);
            sector.planetIds.push(planet.id);
        }
    }
    // 6) Flavor beacons.
    for (const sector of sectors) {
        if (rng() < 0.05) {
            sector.beacon = BEACONS[Math.floor(rng() * BEACONS.length)];
        }
    }
    return { sectors, ports, planets };
}
const NAME_PARTS_A = ['New', 'Old', 'Alpha', 'Outer', 'Inner', 'Crimson', 'Silent', 'Iron', 'Far'];
const NAME_PARTS_B = ['Haven', 'Reach', 'Hold', 'Point', 'Drift', 'Vale', 'Rock', 'Station', 'Belt'];
function randomPlanetName(rng) {
    const a = NAME_PARTS_A[Math.floor(rng() * NAME_PARTS_A.length)];
    const b = NAME_PARTS_B[Math.floor(rng() * NAME_PARTS_B.length)];
    return `${a} ${b}`;
}
