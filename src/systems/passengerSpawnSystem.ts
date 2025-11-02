import * as THREE from 'three';
import { GeneratedCityData } from '../world/cityGeneration';
import { gameState, PassengerRequest } from '../state/gameState';
import { createPassengerModel } from '../world/passengerModel';
import { aStarGrid, worldToGrid, GridParams } from '../path/pathfinding';

const MAX_ACTIVE_PASSENGERS = 2;
const REWARD_BASE = 50;
const REWARD_DISTANCE_MULTIPLIER = 10;

let passengerCounter = 0;

function getCrossroadPositions(cityData: GeneratedCityData, gridSpacing: number): Array<{ x: number; z: number }> {
  const positions: Array<{ x: number; z: number }> = [];
  const size = Math.floor((cityData.totalSpan - cityData.originOffset) / gridSpacing);
  
  for (let r = 0; r <= size; r++) {
    for (let c = 0; c <= size; c++) {
      const x = cityData.originOffset + c * gridSpacing;
      const z = cityData.originOffset + r * gridSpacing;
      positions.push({ x, z });
    }
  }
  
  return positions;
}

function getCameraViewportBounds(camera: THREE.Camera): { minX: number; maxX: number; minZ: number; maxZ: number } {
  // Simple viewport bounds based on camera position and view distance
  const viewDistance = 50;
  const pos = camera.position;
  
  return {
    minX: pos.x - viewDistance,
    maxX: pos.x + viewDistance,
    minZ: pos.z - viewDistance,
    maxZ: pos.z + viewDistance
  };
}

function filterVisibleCrossroads(
  crossroads: Array<{ x: number; z: number }>,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
): Array<{ x: number; z: number }> {
  return crossroads.filter(pos => 
    pos.x >= bounds.minX && pos.x <= bounds.maxX &&
    pos.z >= bounds.minZ && pos.z <= bounds.maxZ
  );
}

function createPathVisualization(
  scene: THREE.Scene,
  path: Array<{ x: number; z: number }>,
  color: number
): THREE.Line | null {
  console.log('[PATH VIZ] Creating path with', path.length, 'nodes');
  if (path.length < 2) {
    console.log('[PATH VIZ] Not enough nodes, skipping');
    return null;
  }
  
  const geom = new THREE.BufferGeometry();
  const verts = new Float32Array(path.length * 3);
  path.forEach((p, i) => {
    verts[i * 3] = p.x;
    verts[i * 3 + 1] = 0.5;
    verts[i * 3 + 2] = p.z;
  });
  geom.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  
  const material = new THREE.LineBasicMaterial({ 
    color,
    linewidth: 3,
    transparent: true,
    opacity: 0.8
  });
  
  const line = new THREE.Line(geom, material);
  scene.add(line);
  console.log('[PATH VIZ] ✅ Created RED path line, added to scene');
  console.log('[PATH VIZ] Path from', path[0], 'to', path[path.length - 1]);
  return line;
}

export function spawnPassenger(
  scene: THREE.Scene,
  cityData: GeneratedCityData,
  gridSpacing: number,
  camera: THREE.Camera,
  playerPos?: { x: number; z: number }
): PassengerRequest | null {
  const crossroads = getCrossroadPositions(cityData, gridSpacing);
  console.log('[PASSENGER] Total crossroads:', crossroads.length);
  
  // If player position provided, spawn near player
  let pickup: { x: number; z: number };
  if (playerPos) {
    // Spawn 2 blocks away (2 * gridSpacing)
    const distance = gridSpacing * 2;
    const angle = Math.random() * Math.PI * 2;
    pickup = {
      x: playerPos.x + Math.cos(angle) * distance,
      z: playerPos.z + Math.sin(angle) * distance
    };
    console.log('[PASSENGER] Spawning near player at:', pickup, 'Player at:', playerPos);
  } else {
    const bounds = getCameraViewportBounds(camera);
    console.log('[PASSENGER] Camera bounds:', bounds);
    console.log('[PASSENGER] Camera position:', camera.position);
    
    const visibleCrossroads = filterVisibleCrossroads(crossroads, bounds);
    console.log('[PASSENGER] Visible crossroads:', visibleCrossroads.length);
    
    if (visibleCrossroads.length < 2) {
      console.log('[PASSENGER] Not enough visible crossroads to spawn');
      return null;
    }
    
    const pickupIndex = Math.floor(Math.random() * visibleCrossroads.length);
    pickup = visibleCrossroads[pickupIndex];
    console.log('[PASSENGER] Pickup location:', pickup);
  }
  
  let dropoffIndex = Math.floor(Math.random() * crossroads.length);
  while (crossroads[dropoffIndex].x === pickup.x && crossroads[dropoffIndex].z === pickup.z) {
    dropoffIndex = Math.floor(Math.random() * crossroads.length);
  }
  const dropoff = crossroads[dropoffIndex];
  
  const distance = Math.sqrt(
    Math.pow(dropoff.x - pickup.x, 2) + Math.pow(dropoff.z - pickup.z, 2)
  );
  const reward = REWARD_BASE + Math.floor(distance * REWARD_DISTANCE_MULTIPLIER);
  
  const passengerMesh = createPassengerModel(passengerCounter);
  passengerMesh.position.set(pickup.x, 2, pickup.z);
  scene.add(passengerMesh);
  
  const passenger: PassengerRequest = {
    id: `passenger_${passengerCounter++}`,
    pickup,
    dropoff,
    reward,
    active: true,
    pickedUp: false,
    mesh: passengerMesh
  };
  
  // Create path from player to passenger
  if (playerPos) {
    const gridParams: GridParams = {
      size: Math.floor(cityData.totalSpan / gridSpacing),
      spacing: gridSpacing,
      originOffset: cityData.originOffset
    };
    
    const startGrid = worldToGrid(playerPos.x, playerPos.z, gridParams);
    const goalGrid = worldToGrid(pickup.x, pickup.z, gridParams);
    
    console.log('[PASSENGER] Computing path from', startGrid, 'to', goalGrid);
    const pathNodes = aStarGrid(startGrid, goalGrid, gridParams);
    console.log('[PASSENGER] Path found with', pathNodes.length, 'nodes');
    
    if (pathNodes.length > 0) {
      // Create red path visualization
      const pathLine = createPathVisualization(scene, pathNodes, 0xff0000);
      passenger.pathLine = pathLine;
    }
  }
  
  console.log('[PASSENGER] ✅ Spawned passenger:', passenger.id, 'at', pickup);
  return passenger;
}

export function updatePassengerSpawns(
  scene: THREE.Scene,
  cityData: GeneratedCityData,
  gridSpacing: number,
  camera: THREE.Camera,
  playerPos?: { x: number; z: number }
) {
  const activePassengers = gameState.runtime.activeRequests.filter(p => p.active && !p.pickedUp);
  console.log('[PASSENGER] Active passengers:', activePassengers.length, '/ MAX:', MAX_ACTIVE_PASSENGERS);
  
  while (activePassengers.length < MAX_ACTIVE_PASSENGERS) {
    console.log('[PASSENGER] Attempting to spawn passenger...');
    const newPassenger = spawnPassenger(scene, cityData, gridSpacing, camera, playerPos);
    if (newPassenger) {
      gameState.runtime.activeRequests.push(newPassenger);
      activePassengers.push(newPassenger);
      console.log('[PASSENGER] Successfully spawned and added to game state');
    } else {
      console.log('[PASSENGER] Failed to spawn, breaking loop');
      break;
    }
  }
}
