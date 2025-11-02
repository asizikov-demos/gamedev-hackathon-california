import * as THREE from 'three';
import { gameState, PassengerRequest, emit } from '../state/gameState';

const PICKUP_RADIUS = 1.5;

export function checkPickup(
  playerPos: { x: number; z: number },
  scene: THREE.Scene
): PassengerRequest | null {
  const activePassengers = gameState.runtime.activeRequests.filter(
    p => p.active && !p.pickedUp
  );
  
  for (const passenger of activePassengers) {
    const dx = playerPos.x - passenger.pickup.x;
    const dz = playerPos.z - passenger.pickup.z;
    const distance = Math.sqrt(dx * dx + dz * dz);
    
    if (distance < PICKUP_RADIUS) {
      console.log('[PICKUP] 🎉 Player picked up passenger!', passenger.id, 'distance:', distance.toFixed(2));
      handlePickup(passenger, scene);
      return passenger;
    }
  }
  
  return null;
}

function handlePickup(passenger: PassengerRequest, scene: THREE.Scene) {
  console.log('[PICKUP] Handling pickup for', passenger.id);
  passenger.pickedUp = true;
  
  if (passenger.mesh) {
    scene.remove(passenger.mesh);
    console.log('[PICKUP] Removed mesh from scene');
    passenger.mesh = null;
  }
  
  if (passenger.pathLine) {
    scene.remove(passenger.pathLine);
    passenger.pathLine.geometry.dispose();
    (passenger.pathLine.material as any).dispose();
    passenger.pathLine = null;
    console.log('[PICKUP] Removed path line');
  }
  
  gameState.runtime.passengersDelivered += 1;
  gameState.runtime.score += passenger.reward;
  console.log('[PICKUP] Updated score:', gameState.runtime.score, 'passengers:', gameState.runtime.passengersDelivered);
  
  emit();
}

export function updatePassengerAnimations(deltaTime: number) {
  const activePassengers = gameState.runtime.activeRequests.filter(
    p => p.active && !p.pickedUp && p.mesh
  );
  
  for (const passenger of activePassengers) {
    if (passenger.mesh && passenger.mesh.userData.sparkles) {
      const sparkles = passenger.mesh.userData.sparkles;
      passenger.mesh.userData.sparkleTime = (passenger.mesh.userData.sparkleTime || 0) + deltaTime;
      const time = passenger.mesh.userData.sparkleTime;
      
      sparkles.rotation.y = time * 0.5;
      
      const material = sparkles.material;
      if (material && 'opacity' in material) {
        material.opacity = 0.5 + Math.sin(time * 3) * 0.3;
      }
    }
  }
}
