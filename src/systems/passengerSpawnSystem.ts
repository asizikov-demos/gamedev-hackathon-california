import * as THREE from 'three';
import { GeneratedCityData } from '../world/cityGeneration';
import { gameState, PassengerRequest } from '../state/gameState';
import { createPassengerModel } from '../world/passengerModel';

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

function filterCrossroadsInRange(
  crossroads: Array<{ x: number; z: number }>,
  playerPos: { x: number; z: number },
  minBlocks: number,
  maxBlocks: number,
  gridSpacing: number
): Array<{ x: number; z: number }> {
  const minDistance = minBlocks * gridSpacing;
  const maxDistance = maxBlocks * gridSpacing;
  
  return crossroads.filter(pos => {
    const dx = pos.x - playerPos.x;
    const dz = pos.z - playerPos.z;
    const distance = Math.sqrt(dx * dx + dz * dz);
    return distance >= minDistance && distance <= maxDistance;
  });
}

export function spawnPassenger(
  scene: THREE.Scene,
  cityData: GeneratedCityData,
  gridSpacing: number,
  camera: THREE.Camera,
  playerPos?: { x: number; z: number }
): PassengerRequest | null {
  const crossroads = getCrossroadPositions(cityData, gridSpacing);
  
  // Always spawn at crossroads, randomly within 3-5 blocks from player
  let pickup: { x: number; z: number };
  if (playerPos) {
    // Filter crossroads within 3-5 blocks from player
    const candidateCrossroads = filterCrossroadsInRange(crossroads, playerPos, 3, 5, gridSpacing);
    
    if (candidateCrossroads.length === 0) {
      // Fallback: use any crossroad within viewport
      const bounds = getCameraViewportBounds(camera);
      const visibleCrossroads = filterVisibleCrossroads(crossroads, bounds);
      
      if (visibleCrossroads.length < 2) {
        return null;
      }
      
      const pickupIndex = Math.floor(Math.random() * visibleCrossroads.length);
      pickup = visibleCrossroads[pickupIndex];
    } else {
      // Pick a random crossroad from candidates
      const pickupIndex = Math.floor(Math.random() * candidateCrossroads.length);
      pickup = candidateCrossroads[pickupIndex];
    }
  } else {
    const bounds = getCameraViewportBounds(camera);
    const visibleCrossroads = filterVisibleCrossroads(crossroads, bounds);
    
    if (visibleCrossroads.length < 2) {
      return null;
    }
    
    const pickupIndex = Math.floor(Math.random() * visibleCrossroads.length);
    pickup = visibleCrossroads[pickupIndex];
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
  passengerMesh.position.set(pickup.x, 0, pickup.z);
  passengerMesh.scale.setScalar(0.5);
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
  
  while (activePassengers.length < MAX_ACTIVE_PASSENGERS) {
    const newPassenger = spawnPassenger(scene, cityData, gridSpacing, camera, playerPos);
    if (newPassenger) {
      gameState.runtime.activeRequests.push(newPassenger);
      activePassengers.push(newPassenger);
    } else {
      break;
    }
  }
}
