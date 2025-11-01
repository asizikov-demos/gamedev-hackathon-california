import * as THREE from 'three';

const CAM_HEIGHT = 25;
const CAM_PAN_SPEED = 20;

export function createCameraController() {
  const camVelocity = new THREE.Vector3();
  const keyState: Record<string, boolean> = {};

  const handleKey = (e: KeyboardEvent) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      keyState[e.key] = e.type === 'keydown';
    }
  };

  function init() {
    window.addEventListener('keydown', handleKey);
    window.addEventListener('keyup', handleKey);
  }

  function dispose() {
    window.removeEventListener('keydown', handleKey);
    window.removeEventListener('keyup', handleKey);
  }

  function updateCameraPan(camera: THREE.PerspectiveCamera, dt: number) {
    camVelocity.set(0, 0, 0);
    if (keyState['ArrowLeft']) camVelocity.x -= 1;
    if (keyState['ArrowRight']) camVelocity.x += 1;
    if (keyState['ArrowUp']) camVelocity.z -= 1;
    if (keyState['ArrowDown']) camVelocity.z += 1;
    
    if (camVelocity.lengthSq() > 0) {
      camVelocity.normalize().multiplyScalar(CAM_PAN_SPEED * dt);
      camera.position.add(camVelocity);
      camera.lookAt(0, 5, 0);
    }
  }

  function followPlayer(camera: THREE.PerspectiveCamera, carPosition: THREE.Vector3) {
    camera.position.set(
      carPosition.x,
      CAM_HEIGHT,
      carPosition.z
    );
    camera.lookAt(carPosition.x, 5, carPosition.z);
  }

  return {
    init,
    dispose,
    updateCameraPan,
    followPlayer
  };
}
