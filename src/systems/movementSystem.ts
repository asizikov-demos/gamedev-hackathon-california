import { gameState, updatePlayer, addTravelDistance } from '../state/gameState';

export function movementSystem(dt: number) {
  const sanitize = (v: number) => (Number.isFinite(v) ? v : 0);
  const p = gameState.player;
  p.position.x = sanitize(p.position.x);
  p.position.y = sanitize(p.position.y);
  p.position.z = sanitize(p.position.z);
  p.velocity.x = sanitize(p.velocity.x);
  p.velocity.y = sanitize(p.velocity.y);
  p.velocity.z = sanitize(p.velocity.z);
  p.heading = sanitize(p.heading);
  if (!Number.isFinite(p.heading)) { console.error('[ERR heading NaN reset]'); p.heading = 0; }
  if (!Number.isFinite(p.velocity.x) || !Number.isFinite(p.velocity.z)) { console.error('[ERR velocity NaN reset]', p.velocity); p.velocity.x = 0; p.velocity.z = 0; }
  const { throttle, steer, handbrake } = p.controls;
  const ACCEL = 8;
  const MAX_SPEED = 15;
  const TURN_RATE = 2.2;
  const DRAG = 1.5;
  const HBRAKE = 5;

  const forwardAcc = throttle * ACCEL;
  if ((Math.random()<0.0005)) console.log('[DBG move pre]', {heading:p.heading, vel:{...p.velocity}, throttle, steer});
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

  if (!Number.isFinite(p.position.x) || !Number.isFinite(p.position.z)) { console.error('[ERR position NaN after integration]', p.position); p.position.x=0; p.position.z=0; }
  updatePlayer({ position: { ...p.position }, velocity: { ...p.velocity }, heading: p.heading });
}
