import { GameState } from '../state/gameState';

const PATH_DRIVE_SPEED = 6;

export function pathTraversalSystem(
  gameState: GameState,
  dt: number,
  onPathComplete: () => void
): number {
  if (!gameState.path.traversing) return 0;

  const path = gameState.path.nodes;
  const idx = gameState.path.currentIndex;

  if (idx < path.length - 1) {
    const cur = path[idx];
    const next = path[idx + 1];
    const p = gameState.player;

    const prevX = p.position.x;
    const prevZ = p.position.z;

    const dirX = next.x - cur.x;
    const dirZ = next.z - cur.z;
    const segLen = Math.hypot(dirX, dirZ) || 1;
    const step = PATH_DRIVE_SPEED * dt;

    p.position.x += (dirX / segLen) * step;
    p.position.z += (dirZ / segLen) * step;
    p.heading = Math.atan2(dirX, dirZ);

    const dx = p.position.x - prevX;
    const dz = p.position.z - prevZ;
    const distanceTraveled = Math.hypot(dx, dz);

    if (Math.hypot(p.position.x - cur.x, p.position.z - cur.z) >= segLen) {
      p.position.x = next.x;
      p.position.z = next.z;
      gameState.path.currentIndex++;
    }

    return distanceTraveled;
  } else {
    // Arrived at destination - clear path
    gameState.path.traversing = false;
    gameState.path.active = false;
    gameState.path.nodes = [];
    gameState.path.currentIndex = 0;
    onPathComplete();
    return 0;
  }
}
