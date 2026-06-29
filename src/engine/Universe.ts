import { randomUUID } from 'crypto';
import { generateGalaxy, STARDOCK_SECTOR } from '../galaxy/generate';
import { makeStartingShip } from '../galaxy/ships';
import { hashPassword } from '../auth';
import {
  NpcState,
  PlanetInfo,
  PlayerRecord,
  PortInfo,
  SectorInfo,
  UniverseSave,
} from '../types';
import { spawnInitialNpcs } from './npc';

export const SAVE_VERSION = 1;
export const TURN_REGEN_SECONDS = 8; // 1 turn regained every 8 real seconds
export const DEFAULT_TURNS_MAX = 250;
export const STARTING_CREDITS = 1000;

export interface SessionHandle {
  send(text: string): void;
  playerId: string;
}

export class Universe {
  sectors: SectorInfo[];
  ports: PortInfo[];
  planets: PlanetInfo[];
  players: PlayerRecord[];
  npcs: NpcState[];
  createdAt: number;

  sectorsById = new Map<number, SectorInfo>();
  portsBySector = new Map<number, PortInfo>();
  planetsById = new Map<string, PlanetInfo>();
  playersById = new Map<string, PlayerRecord>();
  playersByUsername = new Map<string, PlayerRecord>();
  npcsById = new Map<string, NpcState>();

  sessions = new Map<string, SessionHandle>();

  constructor(save?: UniverseSave) {
    if (save) {
      this.sectors = save.sectors;
      this.ports = save.ports;
      this.planets = save.planets;
      this.players = save.players.map((p) => {
        if (p.turnsUpdatedAt === undefined) p.turnsUpdatedAt = Date.now();
        return p;
      });
      this.npcs = save.npcs;
      this.createdAt = save.createdAt;
    } else {
      const galaxy = generateGalaxy();
      this.sectors = galaxy.sectors;
      this.ports = galaxy.ports;
      this.planets = galaxy.planets;
      this.players = [];
      this.npcs = spawnInitialNpcs(this.sectors);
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
    for (const s of this.sectors) this.sectorsById.set(s.id, s);
    for (const p of this.ports) this.portsBySector.set(p.sectorId, p);
    for (const p of this.planets) this.planetsById.set(p.id, p);
    for (const p of this.players) {
      this.playersById.set(p.id, p);
      this.playersByUsername.set(p.username.toLowerCase(), p);
      p.online = false;
    }
    for (const n of this.npcs) this.npcsById.set(n.id, n);
  }

  toSave(): UniverseSave {
    return {
      version: SAVE_VERSION,
      sectors: this.sectors,
      ports: this.ports,
      planets: this.planets,
      players: this.players,
      npcs: this.npcs,
      createdAt: this.createdAt,
    };
  }

  // --- Players -------------------------------------------------------

  createPlayer(username: string, password: string): PlayerRecord {
    const { hash, salt } = hashPassword(password);
    const player: PlayerRecord = {
      id: randomUUID(),
      username,
      passwordHash: hash,
      salt,
      sector: STARDOCK_SECTOR,
      homeSector: STARDOCK_SECTOR,
      credits: STARTING_CREDITS,
      alignment: 0,
      experience: 0,
      turns: DEFAULT_TURNS_MAX,
      turnsMax: DEFAULT_TURNS_MAX,
      turnsUpdatedAt: Date.now(),
      ship: makeStartingShip(),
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

  findPlayerByUsername(username: string): PlayerRecord | undefined {
    return this.playersByUsername.get(username.toLowerCase());
  }

  // Lazily regenerate turns based on elapsed real time. Call before reading/spending turns.
  refreshTurns(player: PlayerRecord) {
    if (player.turns >= player.turnsMax) {
      player.turnsUpdatedAt = Date.now();
      return;
    }
    const elapsedSec = (Date.now() - player.turnsUpdatedAt) / 1000;
    const gained = Math.floor(elapsedSec / TURN_REGEN_SECONDS);
    if (gained > 0) {
      player.turns = Math.min(player.turnsMax, player.turns + gained);
      player.turnsUpdatedAt += gained * TURN_REGEN_SECONDS * 1000;
    }
  }

  // --- Sessions / messaging ------------------------------------------

  registerSession(handle: SessionHandle) {
    this.sessions.set(handle.playerId, handle);
    const player = this.playersById.get(handle.playerId);
    if (player) player.online = true;
  }

  unregisterSession(playerId: string) {
    this.sessions.delete(playerId);
    const player = this.playersById.get(playerId);
    if (player) player.online = false;
  }

  sendToPlayer(playerId: string, text: string) {
    this.sessions.get(playerId)?.send(text);
  }

  broadcast(text: string, exceptPlayerId?: string) {
    for (const [pid, handle] of this.sessions) {
      if (pid === exceptPlayerId) continue;
      handle.send(text);
    }
  }

  playersInSector(sectorId: number, excludePlayerId?: string): PlayerRecord[] {
    return this.players.filter(
      (p) => p.online && p.sector === sectorId && p.id !== excludePlayerId,
    );
  }

  npcsInSector(sectorId: number): NpcState[] {
    return this.npcs.filter((n) => n.sector === sectorId);
  }

  onlineCount(): number {
    return this.sessions.size;
  }
}
