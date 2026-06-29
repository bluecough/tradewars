// Shared type definitions for the TradeWars universe.

export type Commodity = 'fuelOre' | 'organics' | 'equipment';

export const COMMODITIES: Commodity[] = ['fuelOre', 'organics', 'equipment'];

export const COMMODITY_LABEL: Record<Commodity, string> = {
  fuelOre: 'Fuel Ore',
  organics: 'Organics',
  equipment: 'Equipment',
};

export const BASE_PRICE: Record<Commodity, number> = {
  fuelOre: 15,
  organics: 30,
  equipment: 80,
};

export type TradeDirection = 'sell' | 'buy' | 'none';
// From the PORT's perspective: 'sell' = port sells this to players,
// 'buy' = port buys this from players, 'none' = port does not trade it.

export interface PortInfo {
  sectorId: number;
  classId: number; // 0 = StarDock, 1-8 = trading post classes
  name: string;
  trade: Record<Commodity, TradeDirection>;
  stock: Record<Commodity, number>; // 0..STOCK_MAX, drives pricing
}

export interface PlanetInfo {
  id: string;
  sectorId: number;
  name: string;
  ownerId: string | null;
  colonists: number;
  resource: Commodity;
  production: number; // accumulated commodity ready for pickup
  citadelLevel: number;
}

export interface SectorInfo {
  id: number;
  warps: number[];
  portId: number | null; // index into Universe.ports, sectorId doubles as key
  planetIds: string[];
  safeZone: boolean;
  beacon: string | null;
}

export interface ShipClassDef {
  key: string;
  name: string;
  cost: number;
  hullMax: number;
  shieldMax: number;
  holds: number;
  fighterMax: number;
  weapon: number;
  warpCost: number; // turns consumed per warp
}

export interface Cargo {
  fuelOre: number;
  organics: number;
  equipment: number;
  colonists: number;
}

export interface ShipState {
  classKey: string;
  hull: number;
  shields: number;
  fighters: number;
  cargo: Cargo;
}

export interface PlayerRecord {
  id: string;
  username: string;
  passwordHash: string;
  salt: string;
  sector: number;
  homeSector: number;
  credits: number;
  alignment: number;
  experience: number;
  turns: number;
  turnsMax: number;
  turnsUpdatedAt: number;
  ship: ShipState;
  kills: number;
  deaths: number;
  planetsOwned: string[];
  createdAt: number;
  lastSeen: number;
  online: boolean;
}

export interface NpcState {
  id: string;
  kind: 'pirate' | 'federation';
  sector: number;
  fighters: number;
  hull: number;
  homeSector: number;
}

export interface UniverseSave {
  version: number;
  sectors: SectorInfo[];
  ports: PortInfo[];
  planets: PlanetInfo[];
  players: PlayerRecord[];
  npcs: NpcState[];
  createdAt: number;
}
