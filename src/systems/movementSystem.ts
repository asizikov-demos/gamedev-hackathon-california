import { PlayerState } from '../state/gameState';

// Pure function: takes player state, returns new state + distance traveled
export function movementSystem(player: PlayerState, dt: number): { player: PlayerState; distanceTraveled: number } {
  // Debug first call
  if (dt === 0) {
    console.log('[movementSystem START]', {
      vx: player.velocity.x,
      vz: player.velocity.z,
      px: player.position.x,
      pz: player.position.z,
      velocity: player.velocity,
      position: player.position
    });
  }
  
  const { throttle, steer, handbrake } = player.controls;
  const ACCEL = 8;
  const MAX_SPEED = 15;
  const TURN_RATE = 2.2;
  const DRAG = 1.5;
  const HBRAKE = 5;

  // Work with local copies to avoid mutations
  let velocityX = player.velocity.x;
  let velocityZ = player.velocity.z;
  let heading = player.heading;

  if (dt === 0) {
    console.log('[movementSystem after copy]', { velocityX, velocityZ, heading });
    console.log('[controls]', { throttle, steer, handbrake });
  }

  const forwardAcc = throttle * ACCEL;
  if (dt === 0) console.log('[forwardAcc]', { forwardAcc, throttle, ACCEL, heading, sinHeading: Math.sin(heading), cosHeading: Math.cos(heading) });
  velocityX += Math.sin(heading) * forwardAcc * dt;
  velocityZ += Math.cos(heading) * forwardAcc * dt;
  if (dt === 0) console.log('[after forward]', { velocityX, velocityZ });

  const drag = DRAG + (handbrake ? HBRAKE : 0);
  velocityX -= velocityX * drag * dt;
  velocityZ -= velocityZ * drag * dt;
  if (dt === 0) console.log('[after drag]', { velocityX, velocityZ, drag });

  let speed = Math.hypot(velocityX, velocityZ);
  if (dt === 0) console.log('[after hypot]', { speed, velocityX, velocityZ });
  if (speed > MAX_SPEED) {
    const k = MAX_SPEED / speed;
    velocityX *= k;
    velocityZ *= k;
    speed = MAX_SPEED;
  }

  const steerFactor = Math.min(1, speed / (MAX_SPEED * 0.6));
  heading += steer * TURN_RATE * (0.3 + 0.7 * steerFactor) * dt;
  if (dt === 0) console.log('[after steer]', { heading, steerFactor, velocityX, velocityZ });

  const prevX = player.position.x;
  const prevZ = player.position.z;
  const newX = prevX + velocityX * dt;
  const newZ = prevZ + velocityZ * dt;
  
  // Debug first call
  if (!Number.isFinite(newX) || !Number.isFinite(newZ)) {
    console.error('[movementSystem NaN]', { prevX, prevZ, velocityX, velocityZ, dt, newX, newZ });
  }
  
  const dx = newX - prevX;
  const dz = newZ - prevZ;
  const distanceTraveled = Math.hypot(dx, dz);

  return {
    player: {
      ...player,
      position: { ...player.position, x: newX, z: newZ },
      velocity: { ...player.velocity, x: velocityX, z: velocityZ },
      heading,
    },
    distanceTraveled,
  };
}
