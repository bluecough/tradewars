"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Universe = exports.STARTING_CREDITS = exports.DEFAULT_TURNS_MAX = exports.TURN_REGEN_SECONDS = exports.SAVE_VERSION = void 0;
const crypto_1 = require("crypto");
const generate_1 = require("../galaxy/generate");
const ships_1 = require("../galaxy/ships");
const auth_1 = require("../auth");
const npc_1 = require("./npc");
exports.SAVE_VERSION = 1;
exports.TURN_REGEN_SECONDS = 8; // 1 turn regained every 8 real seconds
exports.DEFAULT_TURNS_MAX = 250;
exports.STARTING_CREDITS = 1000;
class Universe {
    constructor(save) {
        this.sectorsById = new Map();
        this.portsBySector = new Map();
        this.planetsById = new Map();
        this.playersById = new Map();
        this.playersByUsername = new Map();
        this.npcsById = new Map();
        this.sessions = new Map();
        if (save) {
            this.sectors = save.sectors;
            this.ports = save.ports;
            this.planets = save.planets;
            this.players = save.players.map((p) => {
                if (p.turnsUpdatedAt === undefined)
                    p.turnsUpdatedAt = Date.now();
                return p;
            });
            this.npcs = save.npcs;
            this.createdAt = save.createdAt;
        }
        else {
            const galaxy = (0, generate_1.generateGalaxy)();
            this.sectors = galaxy.sectors;
            this.ports = galaxy.ports;
            this.planets = galaxy.planets;
            this.players = [];
            this.npcs = (0, npc_1.spawnInitialNpcs)(this.sectors);
            this.createdAt = Date.now();
        }
        this.rebuildIndexes();
    }
    rebuildIndexes() {
        this.sectorsById.clear();
        this.portsBySector.clear();
        this.planetsById.clear();
        this.playersById.clear();
        this.playersByUsername.clear();
        this.npcsById.clear();
        for (const s of this.sectors)
            this.sectorsById.set(s.id, s);
        for (const p of this.ports)
            this.portsBySector.set(p.sectorId, p);
        for (const p of this.planets)
            this.planetsById.set(p.id, p);
        for (const p of this.players) {
            this.playersById.set(p.id, p);
            this.playersByUsername.set(p.username.toLowerCase(), p);
            p.online = false;
        }
        for (const n of this.npcs)
            this.npcsById.set(n.id, n);
    }
    toSave() {
        return {
            version: exports.SAVE_VERSION,
            sectors: this.sectors,
            ports: this.ports,
            planets: this.planets,
            players: this.players,
            npcs: this.npcs,
            createdAt: this.createdAt,
        };
    }
    // --- Players -------------------------------------------------------
    createPlayer(username, password) {
        const { hash, salt } = (0, auth_1.hashPassword)(password);
        const player = {
            id: (0, crypto_1.randomUUID)(),
            username,
            passwordHash: hash,
            salt,
            sector: generate_1.STARDOCK_SECTOR,
            homeSector: generate_1.STARDOCK_SECTOR,
            credits: exports.STARTING_CREDITS,
            alignment: 0,
            experience: 0,
            turns: exports.DEFAULT_TURNS_MAX,
            turnsMax: exports.DEFAULT_TURNS_MAX,
            turnsUpdatedAt: Date.now(),
            ship: (0, ships_1.makeStartingShip)(),
            kills: 0,
            deaths: 0,
            planetsOwned: [],
            createdAt: Date.now(),
            lastSeen: Date.now(),
            online: false,
        };
        this.players.push(player);
        this.playersById.set(player.id, player);
        this.playersByUsername.set(username.toLowerCase(), player);
        return player;
    }
    findPlayerByUsername(username) {
        return this.playersByUsername.get(username.toLowerCase());
    }
    // Lazily regenerate turns based on elapsed real time. Call before reading/spending turns.
    refreshTurns(player) {
        if (player.turns >= player.turnsMax) {
            player.turnsUpdatedAt = Date.now();
            return;
        }
        const elapsedSec = (Date.now() - player.turnsUpdatedAt) / 1000;
        const gained = Math.floor(elapsedSec / exports.TURN_REGEN_SECONDS);
        if (gained > 0) {
            player.turns = Math.min(player.turnsMax, player.turns + gained);
            player.turnsUpdatedAt += gained * exports.TURN_REGEN_SECONDS * 1000;
        }
    }
    // --- Sessions / messaging ------------------------------------------
    registerSession(handle) {
        this.sessions.set(handle.playerId, handle);
        const player = this.playersById.get(handle.playerId);
        if (player)
            player.online = true;
    }
    unregisterSession(playerId) {
        this.sessions.delete(playerId);
        const player = this.playersById.get(playerId);
        if (player)
            player.online = false;
    }
    sendToPlayer(playerId, text) {
        this.sessions.get(playerId)?.send(text);
    }
    broadcast(text, exceptPlayerId) {
        for (const [pid, handle] of this.sessions) {
            if (pid === exceptPlayerId)
                continue;
            handle.send(text);
        }
    }
    playersInSector(sectorId, excludePlayerId) {
        return this.players.filter((p) => p.online && p.sector === sectorId && p.id !== excludePlayerId);
    }
    npcsInSector(sectorId) {
        return this.npcs.filter((n) => n.sector === sectorId);
    }
    onlineCount() {
        return this.sessions.size;
    }
}
exports.Universe = Universe;
