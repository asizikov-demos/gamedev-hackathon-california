import { GeneratedCityData } from '../world/cityGeneration';
// Centralized reactive-ish game state (no external lib yet)
export interface PlayerState {
  position: { x: number; y: number; z: number };
  velocity: { x: number; y: number; z: number };
  heading: number; // radians
  hasPassenger: boolean;
  controls: { throttle: number; steer: number; handbrake: boolean };
}

export interface PassengerRequest {
  id: string;
  pickup: { x: number; z: number };
  dropoff: { x: number; z: number };
  reward: number;
  active: boolean; // false once completed or expired
  pickedUp: boolean;
  mesh?: any; // THREE.Object3D reference
  pathLine?: any; // THREE.Line for path visualization
}

export interface CityConfig {
  seed: number;
  size: number; // grid size NxN
  blockWorldSize: number;
  roadWidth: number;
  parkProbability: number;
  zoning: string[];
  metersPerBlock: number; // real-world meters per grid block
}
export interface GameConfig {
  sessionDurationSec: number;
  maxActivePassengers: number;
}

export interface GameRuntimeState {
  timeElapsed: number;
  score: number; // dollars earned
  passengersDelivered: number;
  distanceTraveled: number; // meters
  rating: number; // placeholder 0-5
  activeRequests: PassengerRequest[];
}

export interface PathStateNode { x: number; z: number; }
export interface PathState { nodes: PathStateNode[]; active: boolean; traversing: boolean; currentIndex: number; }

export interface GameState {
  config: GameConfig;
  city: CityConfig;
  player: PlayerState;
  runtime: GameRuntimeState;
  path: PathState;
  cityData?: GeneratedCityData; // immutable city layout generated externally
}

// Simple singleton-style state (can be replaced later with something more robust)
export const gameState: GameState = {
  config: { sessionDurationSec: 300, maxActivePassengers: 5 },
  city: { seed: Date.now(), size: 50, blockWorldSize: 3, roadWidth: 1.2, parkProbability: 0.06, zoning: ['Residential','Commercial','Industrial'], metersPerBlock: 500 },
  player: {
    position: { x: 0, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    heading: 0,
    hasPassenger: false,
    controls: { throttle: 0, steer: 0, handbrake: false },
  },
  runtime: {
    timeElapsed: 0,
    score: 0,
    passengersDelivered: 0,
    distanceTraveled: 0,
    rating: 0,
    activeRequests: [],
  },
  path: { nodes: [], active: false, traversing: false, currentIndex: 0 },
};

export type GameStateListener = (state: GameState) => void;
const listeners = new Set<GameStateListener>();

export function subscribe(listener: GameStateListener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function emit() {
  listeners.forEach(l => l(gameState));
}

// Utility mutators
export function updatePlayer(delta: Partial<PlayerState>) {
  Object.assign(gameState.player, delta);
  emit();
}

export function addPassengerRequest(req: PassengerRequest) {
  gameState.runtime.activeRequests.push(req);
  emit();
}

export function completePassenger(id: string, reward: number) {
  const p = gameState.runtime.activeRequests.find(r => r.id === id);
  if (p && p.active) {
    p.active = false;
    gameState.runtime.passengersDelivered += 1;
    gameState.runtime.score += reward;
    gameState.player.hasPassenger = false;
    emit();
  }
}

export function tick(dt: number) {
  gameState.runtime.timeElapsed += dt;
  emit();
}

export function addTravelDistance(d: number) {
  gameState.runtime.distanceTraveled += d;
  emit();
}

export function setPlannedPath(nodes: PathStateNode[]) {
  gameState.path.nodes = nodes;
  gameState.path.active = nodes.length > 1;
  gameState.path.traversing = false;
  gameState.path.currentIndex = 0;
  emit();
}

export function startPathTraversal() {
  if (gameState.path.active && !gameState.path.traversing) {
    gameState.path.traversing = true;
    gameState.path.currentIndex = 0;
    emit();
  }
}

export function clearPath() {
  gameState.path.nodes = [];
  gameState.path.active = false;
  gameState.path.traversing = false;
  gameState.path.currentIndex = 0;
  emit();
}
