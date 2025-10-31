import React, { useRef, useEffect } from 'react';
import * as THREE from 'three';
import './App.css';
import { tick } from './state/gameState';
import { createCar } from './entities/Car';
import { generateCityData, buildCityMeshes } from './world/cityGeneration';
import { HUD } from './ui/HUD';

function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // TODO: split further into systems (input, movement, rendering updates)
    const mount = mountRef.current!;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x101820);

    const camera = new THREE.PerspectiveCamera(
      60,
      mount.clientWidth / mount.clientHeight,
      0.1,
      100
    );
    camera.position.set(15, 60, 25); // bird's-eye slightly off center
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    mount.appendChild(renderer.domElement);

    const handleResize = () => {
      renderer.setSize(mount.clientWidth, mount.clientHeight);
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', handleResize);

    // Lights
    const hemi = new THREE.HemisphereLight(0xffffff, 0x444466, 1.1);
    scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xffffff, 0.8);
    dir.position.set(5, 10, 7);
    scene.add(dir);

    // Ground (reference plane)
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 200),
      new THREE.MeshStandardMaterial({ color: 0x202830 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Player car entity (extracted)
    const carGroup = createCar();
    scene.add(carGroup);

    // --- City Generation (data -> meshes) -------------------------------
    const cityParams = { size: 50, blockWorldSize: 2, roadWidth: 0.6, parkProbability: 0.06, zoning: ['Residential','Commercial','Industrial'] };
    const cityData = generateCityData(cityParams);
    const cityGroup = buildCityMeshes(cityData, cityParams);
    scene.add(cityGroup);

    // Camera pan controls (arrow keys)
    const camVelocity = new THREE.Vector3();
    const keyState: Record<string, boolean> = {};
    const handleKey = (e: KeyboardEvent) => {
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) {
        keyState[e.key] = e.type === 'keydown';
      }
    };
    window.addEventListener('keydown', handleKey);
    window.addEventListener('keyup', handleKey);

    // Initialize input system (static import)
    const { initInput } = require('./systems/inputSystem');
    const disposeInput = initInput();

    // Animation loop
    let frameId: number;
    const clock = new THREE.Clock();
    const animate = () => {
      const dt = clock.getDelta();
      const t = clock.elapsedTime;
      // Temporary idle animation removed; sync car with state
      carGroup.position.y = 0.6; // fixed ride height
      // TODO: orientation from heading when applied
      // carGroup.rotation.y = gameState.player.heading;

      // Update camera lateral movement keeping hover (Y constant)
      camVelocity.set(0,0,0);
      const speed = 20; // units per second
      if (keyState['ArrowLeft']) camVelocity.x -= 1;
      if (keyState['ArrowRight']) camVelocity.x += 1;
      if (keyState['ArrowUp']) camVelocity.z -= 1;
      if (keyState['ArrowDown']) camVelocity.z += 1;
      if (camVelocity.lengthSq() > 0) {
        camVelocity.normalize().multiplyScalar(speed * dt);
        camera.position.add(camVelocity);
        camera.lookAt(0,0,0); // keep focus at city center for now
      }

      // Systems
      tick(dt); // advance time
      const { inputSystem } = require('./systems/inputSystem');
      const { movementSystem } = require('./systems/movementSystem');
      const { gameState } = require('./state/gameState');
      inputSystem();
      movementSystem(dt);
      carGroup.position.x = gameState.player.position.x;
      carGroup.position.z = gameState.player.position.z;
      carGroup.rotation.y = gameState.player.heading;
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('keyup', handleKey);
      // dispose input
      disposeInput();
      mount.removeChild(renderer.domElement);
      renderer.dispose();
    };
  }, []);

  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', position: 'relative' }} title="RoboTaxi Operator">
      <div ref={mountRef} style={{ width: '100%', height: '100%' }} />
      <HUD />
    </div>
  );
}

export default App;
