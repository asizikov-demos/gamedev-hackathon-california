import { gameState, updatePlayer, addTravelDistance } from '../state/gameState';

export function movementSystem(dt: number) {
  const p = gameState.player;
  const { throttle, steer, handbrake } = p.controls;
  const ACCEL = 8;
  const MAX_SPEED = 15;
  const TURN_RATE = 2.2;
  const DRAG = 1.5;
  const HBRAKE = 5;

  const forwardAcc = throttle * ACCEL;
  p.velocity.x += Math.sin(p.heading) * forwardAcc * dt;
  p.velocity.z += Math.cos(p.heading) * forwardAcc * dt;

  const drag = DRAG + (handbrake ? HBRAKE : 0);
  p.velocity.x -= p.velocity.x * drag * dt;
  p.velocity.z -= p.velocity.z * drag * dt;

  let speed = Math.hypot(p.velocity.x, p.velocity.z);
  if (speed > MAX_SPEED) {
    const k = MAX_SPEED / speed;
    p.velocity.x *= k; p.velocity.z *= k; speed = MAX_SPEED;
  }

  const steerFactor = Math.min(1, speed / (MAX_SPEED * 0.6));
  p.heading += steer * TURN_RATE * (0.3 + 0.7 * steerFactor) * dt;

  const prevX = p.position.x;
  const prevZ = p.position.z;
  p.position.x += p.velocity.x * dt;
  p.position.z += p.velocity.z * dt;
  const dx = p.position.x - prevX;
  const dz = p.position.z - prevZ;
  const dist = Math.hypot(dx, dz);
  if (dist > 0) addTravelDistance(dist);

  updatePlayer({ position: { ...p.position }, velocity: { ...p.velocity }, heading: p.heading });
}
