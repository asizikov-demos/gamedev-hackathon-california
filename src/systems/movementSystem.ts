import { PlayerState } from '../state/gameState';

// Pure function: takes player state, returns new state + distance traveled
export function movementSystem(player: PlayerState, dt: number): { player: PlayerState; distanceTraveled: number } {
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

  const forwardAcc = throttle * ACCEL;
  velocityX += Math.sin(heading) * forwardAcc * dt;
  velocityZ += Math.cos(heading) * forwardAcc * dt;

  const drag = DRAG + (handbrake ? HBRAKE : 0);
  velocityX -= velocityX * drag * dt;
  velocityZ -= velocityZ * drag * dt;

  let speed = Math.hypot(velocityX, velocityZ);
  if (speed > MAX_SPEED) {
    const k = MAX_SPEED / speed;
    velocityX *= k;
    velocityZ *= k;
    speed = MAX_SPEED;
  }

  const steerFactor = Math.min(1, speed / (MAX_SPEED * 0.6));
  heading += steer * TURN_RATE * (0.3 + 0.7 * steerFactor) * dt;

  const prevX = player.position.x;
  const prevZ = player.position.z;
  const newX = prevX + velocityX * dt;
  const newZ = prevZ + velocityZ * dt;
  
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
