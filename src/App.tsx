import React, { useRef, useEffect } from 'react';
import * as THREE from 'three';
import './App.css';
import { GameState, addTravelDistance } from './state/gameState';
import { createCar } from './entities/Car';
import { HUD } from './ui/HUD';
import { initInput, inputSystem } from './systems/inputSystem';
import { movementSystem } from './systems/movementSystem';
import { pathTraversalSystem } from './systems/pathTraversalSystem';
import { createCameraController } from './systems/cameraSystem';
import { createScene, setupLights, setupGround, createResizeHandler } from './rendering/sceneSetup';
import { createPathVisualizer } from './rendering/pathVisualizer';
import { createDebugRenderer } from './rendering/debugRenderer';
import { initializeWorld } from './world/worldInitializer';
import { createClickHandler } from './input/clickHandler';
import { updatePassengerSpawns } from './systems/passengerSpawnSystem';
import { checkPickup, updatePassengerAnimations } from './systems/pickupSystem';

function createInitialGameState(): GameState {
  return {
    config: { sessionDurationSec: 300, maxActivePassengers: 5 },
    city: {
      seed: Date.now(),
      size: 50,
      blockWorldSize: 3,
      roadWidth: 1.2,
      parkProbability: 0.06,
      zoning: ['Residential', 'Commercial', 'Industrial'],
      metersPerBlock: 500
    },
    player: {
      position: { x: 0, y: 0, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      heading: 0,
      hasPassenger: false,
      controls: { throttle: 0, steer: 0, handbrake: false }
    },
    runtime: {
      timeElapsed: 0,
      score: 0,
      passengersDelivered: 0,
      distanceTraveled: 0,
      rating: 0,
      activeRequests: []
    },
    path: { nodes: [], active: false, traversing: false, currentIndex: 0 }
  };
}

function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const gameStateRef = useRef<GameState>(createInitialGameState());

  useEffect(() => {
    const mount = mountRef.current!;
    const gameState = gameStateRef.current;

    // Scene setup
    const { scene, camera, renderer } = createScene(mount);
    setupLights(scene);
    setupGround(scene);
    const disposeResize = createResizeHandler(renderer, camera, mount);

    // World initialization
    const { cityGroup, cityData, gridSpacing, spawnPosition } = initializeWorld(gameState);
    scene.add(cityGroup);

    // Car setup
    const carGroup = createCar();
    carGroup.position.set(spawnPosition.x, 0.3, spawnPosition.z);
    scene.add(carGroup);

    // Camera setup
    camera.position.set(spawnPosition.x, 25, spawnPosition.z);
    camera.lookAt(spawnPosition.x, 5, spawnPosition.z);
    const cameraController = createCameraController();
    cameraController.init();

    // Debug visualization
    const debugRenderer = createDebugRenderer(scene);
    debugRenderer.addAxesHelper();
    debugRenderer.addCityBounds(cityGroup);
    debugRenderer.addCenterMarker(spawnPosition.x, spawnPosition.z);

    // Path visualization
    const pathVisualizer = createPathVisualizer(scene);

    // Input handling
    const disposeInput = initInput();
    const clickHandler = createClickHandler(
      renderer,
      camera,
      {
        cityCfg: gameState.city,
        cityData,
        gridSpacing
      },
      (nodes) => pathVisualizer.updatePathLine(nodes)
    );
    const disposeClick = clickHandler.attach(gameState);

    console.log('[DBG listeners attached]');

    // Game loop
    let frameId: number;
    const clock = new THREE.Clock();
    let initialized = false;
    
    const animate = () => {
      const dt = clock.getDelta();
      const time = clock.elapsedTime;

      // Update game time
      gameState.runtime.timeElapsed += dt;

      // Input system
      gameState.player = inputSystem(gameState.player);
      
      // Passenger spawn management - spawn initially and when needed
      updatePassengerSpawns(scene, cityData, gridSpacing, camera, { x: gameState.player.position.x, z: gameState.player.position.z });
      
      // Pickup detection
      checkPickup(
        { x: gameState.player.position.x, z: gameState.player.position.z },
        scene
      );
      
      // Animate passenger sparkles
      updatePassengerAnimations(dt);

      // Movement or path traversal
      // Scale distance: convert game units to real-world meters
      const metersPerUnit = gameState.city.metersPerBlock / gameState.city.blockWorldSize;
      
      if (!gameState.path.traversing) {
        const result = movementSystem(gameState.player, dt);
        gameState.player = result.player;
        addTravelDistance(result.distanceTraveled * metersPerUnit);
      } else {
        const pathDistance = pathTraversalSystem(gameState, dt, () => pathVisualizer.updatePathLine([]));
        addTravelDistance(pathDistance * metersPerUnit);
      }

      // Sync Three.js objects with game state
      carGroup.position.set(gameState.player.position.x, 0.3, gameState.player.position.z);
      carGroup.rotation.y = gameState.player.heading;

      // Camera control
      cameraController.updateCameraPan(camera, dt);
      cameraController.followPlayer(camera, carGroup.position);

      // Debug & visual updates
      debugRenderer.updateDebugInfo(camera, carGroup);
      debugRenderer.animateCenterMarker(time);
      pathVisualizer.animateDestinationSphere(time, gameState.path.traversing);

      renderer.render(scene, camera);
      frameId = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      gameState.cityData = undefined;
      cancelAnimationFrame(frameId);
      disposeResize();
      cameraController.dispose();
      disposeInput();
      disposeClick();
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
