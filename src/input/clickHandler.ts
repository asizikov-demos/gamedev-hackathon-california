import * as THREE from 'three';
import { GameState, PathStateNode } from '../state/gameState';
import { aStarGrid, worldToGrid } from '../path/pathfinding';

export interface ClickHandlerConfig {
  cityCfg: GameState['city'];
  cityData: { originOffset: number };
  gridSpacing: number;
}

export function createClickHandler(
  renderer: THREE.WebGLRenderer,
  camera: THREE.Camera,
  config: ClickHandlerConfig,
  onPathUpdate: (nodes: PathStateNode[]) => void
) {
  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  let lastClickPosition: { x: number; z: number } | null = null;

  function onClick(e: MouseEvent, gameState: GameState) {
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const pt = new THREE.Vector3();
    raycaster.ray.intersectPlane(plane, pt);

    const gridParams = {
      size: config.cityCfg.size,
      spacing: config.gridSpacing,
      originOffset: config.cityData.originOffset
    };
    const goalGrid = worldToGrid(pt.x, pt.z, gridParams);

    // Check if clicking on same position (within tolerance)
    const tolerance = 0.5;
    const isSamePosition =
      lastClickPosition &&
      Math.abs(pt.x - lastClickPosition.x) < tolerance &&
      Math.abs(pt.z - lastClickPosition.z) < tolerance;

    if (isSamePosition && gameState.path.active && !gameState.path.traversing) {
      // Second click on same position - start driving
      gameState.path.traversing = true;
      gameState.path.currentIndex = 0;
      lastClickPosition = null; // Reset for next path
    } else {
      // First click or different position - build/rebuild path
      const startGrid = worldToGrid(
        gameState.player.position.x,
        gameState.player.position.z,
        gridParams
      );
      const nodes = aStarGrid(startGrid, goalGrid, gridParams);
      if (nodes.length) {
        gameState.path.nodes = nodes;
        gameState.path.active = nodes.length > 1;
        gameState.path.traversing = false;
        gameState.path.currentIndex = 0;
        onPathUpdate(nodes);
        lastClickPosition = { x: pt.x, z: pt.z };
      }
    }
  }

  function attach(gameState: GameState) {
    const handler = (e: MouseEvent) => onClick(e, gameState);
    renderer.domElement.addEventListener('click', handler);
    return () => renderer.domElement.removeEventListener('click', handler);
  }

  return { attach };
}
