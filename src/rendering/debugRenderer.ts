import * as THREE from 'three';
import { debugInfo } from '../state/debug';

export interface DebugVisuals {
  centerMarker: THREE.Mesh | null;
  axes: THREE.AxesHelper | null;
  boxHelper: THREE.Box3Helper | null;
}

export function createDebugRenderer(scene: THREE.Scene) {
  const visuals: DebugVisuals = {
    centerMarker: null,
    axes: null,
    boxHelper: null
  };

  function addCenterMarker(x: number, z: number) {
    visuals.centerMarker = new THREE.Mesh(
      new THREE.SphereGeometry(0.8, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xffff00 })
    );
    visuals.centerMarker.position.set(x, 0.8, z);
    scene.add(visuals.centerMarker);
  }

  function addAxesHelper() {
    visuals.axes = new THREE.AxesHelper(10);
    scene.add(visuals.axes);
  }

  function addCityBounds(cityGroup: THREE.Group) {
    const cityBounds = new THREE.Box3().setFromObject(cityGroup);
    visuals.boxHelper = new THREE.Box3Helper(cityBounds, 0xffaa00);
    scene.add(visuals.boxHelper);
  }

  function animateCenterMarker(time: number) {
    if (visuals.centerMarker) {
      visuals.centerMarker.scale.setScalar(1 + 0.3 * Math.sin(time * 2));
    }
  }

  function updateDebugInfo(camera: THREE.PerspectiveCamera, carGroup: THREE.Group) {
    debugInfo.camera.x = camera.position.x;
    debugInfo.camera.y = camera.position.y;
    debugInfo.camera.z = camera.position.z;
    debugInfo.camera.yaw = camera.rotation.y;
    debugInfo.camera.pitch = camera.rotation.x;
    debugInfo.player.x = carGroup.position.x;
    debugInfo.player.y = carGroup.position.y;
    debugInfo.player.z = carGroup.position.z;
    debugInfo.timestamp = Date.now();
  }

  return {
    addCenterMarker,
    addAxesHelper,
    addCityBounds,
    animateCenterMarker,
    updateDebugInfo,
    getVisuals: () => visuals
  };
}
