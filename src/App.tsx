import React, { useRef, useEffect } from 'react';
import * as THREE from 'three';
import './App.css';
import { GameState, PathStateNode } from './state/gameState';
import { createCar } from './entities/Car';
import { generateCityData, buildCityMeshes } from './world/cityGeneration';
import { aStarGrid, worldToGrid } from './path/pathfinding';
import { HUD } from './ui/HUD';
import { debugInfo } from './state/debug';
import { initInput, inputSystem } from './systems/inputSystem';
import { movementSystem } from './systems/movementSystem';

// Create initial game state (component-scoped, not singleton)
function createInitialGameState(): GameState {
  return {
    config: { sessionDurationSec: 300, maxActivePassengers: 5 },
    city: { 
      seed: Date.now(), 
      size: 50, 
      blockWorldSize: 3, 
      roadWidth: 1.2, 
      parkProbability: 0.06, 
      zoning: ['Residential','Commercial','Industrial'] 
    },
    player: {
      position: { x: 0, y: 0, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      heading: 0,
      hasPassenger: false,
      controls: { throttle: 0, steer: 0, handbrake: false },
    },
    runtime: {
      timeElapsed: 0,
      score: 0,
      passengersDelivered: 0,
      distanceTraveled: 0,
      rating: 0,
      activeRequests: [],
    },
    path: { nodes: [], active: false, traversing: false, currentIndex: 0 },
  };
}

function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const gameStateRef = useRef<GameState>(createInitialGameState());

  useEffect(() => {
    // TODO: split further into systems (input, movement, rendering updates)
    const mount = mountRef.current!;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x101820);
    // Debug center marker placeholder variable
    let centerMarker: any = null; // fallback 'any' due to minimal three-shim typings

    const camera = new THREE.PerspectiveCamera(
      60,
      mount.clientWidth / mount.clientHeight,
      0.1,
      500
    );
    // Initial camera placement will be set after car spawn
    camera.position.set(0, 25, 0);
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

    // --- City Generation (from component-local game state) -----------------
    const localGameState = gameStateRef.current;
    const cityCfg = localGameState.city;
    if (!localGameState.cityData) {
      localGameState.cityData = generateCityData(cityCfg as any);

    }
    const cityData = localGameState.cityData!;
    const cityGroup = buildCityMeshes(cityData, cityCfg as any);
    const gridSpacing = cityCfg.blockWorldSize + cityCfg.roadWidth;
    scene.add(cityGroup);
    console.log('[DBG cityGroup children]', cityGroup.children.length);
    if (cityGroup.children[0]) {
      const bb = new THREE.Box3().setFromObject(cityGroup.children[0]);
      console.log('[DBG first child bbox]', bb.min.toArray(), bb.max.toArray());
    }
    // --- Debug visual helpers (temporary) ---
    const axes = new THREE.AxesHelper(10);
    scene.add(axes);
    const cityBounds = new THREE.Box3().setFromObject(cityGroup);
    const boxHelper = new THREE.Box3Helper(cityBounds, 0xffaa00);
    scene.add(boxHelper);
    // Record city corner bounds for debug HUD
    debugInfo.city.minX = cityData.originOffset;
    debugInfo.city.minZ = cityData.originOffset;
    debugInfo.city.maxX = cityData.originOffset + cityData.totalSpan;
    debugInfo.city.maxZ = cityData.originOffset + cityData.totalSpan;

    // --- Player spawn: place car in middle of city on a road intersection ---
    // Because an even-sized grid's geometric center may lie inside a block, choose the middle road index.
    const centerIndex = Math.floor(cityCfg.size / 2); // center road index
    let centerCoord = cityData.originOffset + centerIndex * gridSpacing;
    // Step 1.4: Add NaN guard at initialization
    if (!Number.isFinite(centerCoord)) {
      console.error('[INIT] centerCoord is NaN, using 0. originOffset=', cityData.originOffset, 'gridSpacing=', gridSpacing);
      centerCoord = 0;
    }
    localGameState.player.position.x = centerCoord;
    localGameState.player.position.z = centerCoord;
    carGroup.position.x = centerCoord;
    carGroup.position.z = centerCoord;
    carGroup.position.y = 0.6; // ensure car is at ground level
    // Set initial camera above car
    camera.position.set(centerCoord, 25, centerCoord);
    camera.lookAt(centerCoord, 5, centerCoord); // slight tilt to reveal grid
    debugInfo.camera.x = camera.position.x;
    debugInfo.camera.y = camera.position.y;
    debugInfo.camera.z = camera.position.z;
    debugInfo.camera.yaw = camera.rotation.y;
    debugInfo.camera.pitch = camera.rotation.x;
    // Center marker to guide user to city center
    centerMarker = new THREE.Mesh(
      new THREE.SphereGeometry(0.8, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xffff00 })
    ) as any;
    centerMarker.position.set(centerCoord, 0.8, centerCoord);
    scene.add(centerMarker);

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
    const disposeInput = initInput(); // use top-level import (avoid duplicate require)

    // Path visualization line with glow effect
    const pathMaterial = new THREE.LineBasicMaterial({ color: 0x00ff55, linewidth: 5 });
    let pathLine: any = null;
    let pathGlow: any = null;
    let destinationSphere: any = null;
    
    function updatePathLine() {
      if (pathLine) { scene.remove(pathLine); pathLine.geometry.dispose(); }
      if (pathGlow) { scene.remove(pathGlow); pathGlow.geometry.dispose(); }
      if (destinationSphere) { scene.remove(destinationSphere); destinationSphere.geometry.dispose(); destinationSphere.material.dispose(); }
      
      if (!localGameState.path.nodes.length) { 
        pathLine = null; 
        pathGlow = null; 
        destinationSphere = null;
        return; 
      }
      
      const geom = new THREE.BufferGeometry();
      const verts = new Float32Array(localGameState.path.nodes.length * 3);
      localGameState.path.nodes.forEach((n,i)=>{ verts[i*3]=n.x; verts[i*3+1]=0.05; verts[i*3+2]=n.z; });
      geom.setAttribute('position', new THREE.BufferAttribute(verts,3));
      
      // Main path line
      pathLine = new THREE.Line(geom, pathMaterial);
      scene.add(pathLine);
      
      // Glow effect using a thicker, semi-transparent line
      const glowGeom = geom.clone();
      const glowMaterial = new THREE.LineBasicMaterial({ 
        color: 0x00ff55, 
        linewidth: 10,
        transparent: true, 
        opacity: 0.3 
      });
      pathGlow = new THREE.Line(glowGeom, glowMaterial);
      scene.add(pathGlow);
      
      // Destination sphere at end of path
      const lastNode = localGameState.path.nodes[localGameState.path.nodes.length - 1];
      const sphereGeom = new THREE.SphereGeometry(0.5, 16, 16);
      const sphereMaterial = new THREE.MeshBasicMaterial({ 
        color: 0x00ff55,
        transparent: true,
        opacity: 0.8
      });
      destinationSphere = new THREE.Mesh(sphereGeom, sphereMaterial);
      destinationSphere.position.set(lastNode.x, 0.5, lastNode.z);
      scene.add(destinationSphere);
    }

    // Mouse click for path planning
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    let lastClickPosition: { x: number, z: number } | null = null;
    
    // Local path management functions
    const setPlannedPath = (nodes: PathStateNode[]) => {
      localGameState.path.nodes = nodes;
      localGameState.path.active = nodes.length > 1;
      localGameState.path.traversing = false;
      localGameState.path.currentIndex = 0;
    };
    
    function onClick(e: MouseEvent) {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const plane = new THREE.Plane(new THREE.Vector3(0,1,0), 0);
      const pt = new THREE.Vector3();
      raycaster.ray.intersectPlane(plane, pt);
      
      const gridParams = { size: cityCfg.size, spacing: gridSpacing, originOffset: cityData.originOffset };
      const goalGrid = worldToGrid(pt.x, pt.z, gridParams);
      
      // Check if clicking on same position (within tolerance)
      const tolerance = 0.5;
      const isSamePosition = lastClickPosition && 
        Math.abs(pt.x - lastClickPosition.x) < tolerance && 
        Math.abs(pt.z - lastClickPosition.z) < tolerance;
      
      if (isSamePosition && localGameState.path.active && !localGameState.path.traversing) {
        // Second click on same position - start driving
        localGameState.path.traversing = true;
        localGameState.path.currentIndex = 0;
        lastClickPosition = null; // Reset for next path
      } else {
        // First click or different position - build/rebuild path
        const startGrid = worldToGrid(localGameState.player.position.x, localGameState.player.position.z, gridParams);
        const nodes = aStarGrid(startGrid, goalGrid, gridParams);
        if (nodes.length) {
          setPlannedPath(nodes);
          updatePathLine();
          lastClickPosition = { x: pt.x, z: pt.z };
        }
      }
    }
    renderer.domElement.addEventListener('click', onClick);
    console.log('[DBG listeners attached]');

    // Animation loop
    let frameId: number;
    const clock = new THREE.Clock();
    const animate = () => {
      if (!renderer) return;
      const dt = clock.getDelta();
      const t = clock.elapsedTime;
      // Temporary idle animation removed; sync car with state
      carGroup.position.y = 0.6; // fixed ride height
      // TODO: orientation from heading when applied
      // carGroup.rotation.y = localGameState.player.heading;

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
        camera.lookAt(0,5,0); // tilt
      }

      // Systems
      localGameState.runtime.timeElapsed += dt; // advance time (inline tick)
      
      // Step 2.1: inputSystem is now pure - updates player controls
      localGameState.player = inputSystem(localGameState.player);
      
      if (!localGameState.path.traversing) {
        // Step 2.2: movementSystem is now pure - returns new state + distance
        const result = movementSystem(localGameState.player, dt);
        localGameState.player = result.player;
        localGameState.runtime.distanceTraveled += result.distanceTraveled;
      } else {
        // Path traversal
        const path = localGameState.path.nodes;
        const idx = localGameState.path.currentIndex;
        if (idx < path.length - 1) {
          const cur = path[idx];
            const next = path[idx+1];
            const p = localGameState.player;
            const speed = 6; // path drive speed
            const dirX = next.x - cur.x;
            const dirZ = next.z - cur.z;
            const segLen = Math.hypot(dirX, dirZ) || 1;
            const step = speed * dt;
            p.position.x += (dirX/segLen)*step;
            p.position.z += (dirZ/segLen)*step;
            p.heading = Math.atan2(dirX, dirZ);
            if (Math.hypot(p.position.x - cur.x, p.position.z - cur.z) >= segLen) {
              p.position.x = next.x; p.position.z = next.z;
              localGameState.path.currentIndex++;
            }
        } else {
          // Arrived at destination - clear path
          localGameState.path.traversing = false;
          localGameState.path.active = false;
          localGameState.path.nodes = [];
          localGameState.path.currentIndex = 0;
          updatePathLine();
        }
      }
      
      // Step 2.3: Single sync point - state → Three.js (read-only)
      carGroup.position.set(
        localGameState.player.position.x,
        0.6, // Fixed ride height (player.position.y not used for vertical)
        localGameState.player.position.z
      );
      carGroup.rotation.y = localGameState.player.heading;
      
      // Camera follow (positioned directly above the player looking straight down)
      const CAM_HEIGHT = 25;
      camera.position.set(
        localGameState.player.position.x,
        CAM_HEIGHT,
        localGameState.player.position.z
      );
      // Apply debug rotations
      const r = (window as any)._dbgCamRef; if (r) { camera.rotation.order='XYZ'; camera.rotation.x = r.rotX; camera.rotation.y = r.rotY; camera.rotation.z = r.rotZ; }
      camera.lookAt(carGroup.position.x, 5, carGroup.position.z); // tilt for visibility
      
      // Update debug info (single place per frame)
      debugInfo.camera.x = camera.position.x;
      debugInfo.camera.y = camera.position.y;
      debugInfo.camera.z = camera.position.z;
      debugInfo.camera.yaw = camera.rotation.y;
      debugInfo.camera.pitch = camera.rotation.x;
      debugInfo.player.x = carGroup.position.x;
      debugInfo.player.y = carGroup.position.y;
      debugInfo.player.z = carGroup.position.z;
      debugInfo.timestamp = Date.now();
      // Pulse center marker
      if (centerMarker) centerMarker.scale.setScalar(1 + 0.3 * Math.sin(t * 2));
      
      // Pulse destination sphere
      if (destinationSphere && !localGameState.path.traversing) {
        destinationSphere.scale.setScalar(1 + 0.2 * Math.sin(t * 3));
      }

      renderer.render(scene, camera);
      frameId = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      // Step 1.3: Clear cityData on unmount
      localGameState.cityData = undefined;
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

  const handleStartClick = () => {
    const localGameState = gameStateRef.current;
    if (localGameState.path.active && !localGameState.path.traversing) {
      localGameState.path.traversing = true;
      localGameState.path.currentIndex = 0;
    }
  };
  const camRef = (window as any)._dbgCamRef = (window as any)._dbgCamRef || { rotX:0, rotY:0, rotZ:0 };
  const rotate90X = () => { camRef.rotX = (camRef.rotX + Math.PI/2) % (Math.PI*2); };
  const rotate90Y = () => { camRef.rotY = (camRef.rotY + Math.PI/2) % (Math.PI*2); };
  const rotate90Z = () => { camRef.rotZ = (camRef.rotZ + Math.PI/2) % (Math.PI*2); };
  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', position: 'relative' }} title="RoboTaxi Operator">
      <div ref={mountRef} style={{ width: '100%', height: '100%' }} />
      <HUD />
      <div style={{ position:'absolute', right:16, bottom:16, display:'flex', gap:8 }}>
        <button onClick={handleStartClick} style={{ padding:'10px 18px', background:'#00aa55', color:'#fff', border:'none', borderRadius:6, cursor:'pointer', fontWeight:600 }}>Drive Path</button>
        <button onClick={() => rotate90X()} style={{ padding:'10px 12px', background:'#2244aa', color:'#fff', border:'none', borderRadius:6, cursor:'pointer', fontWeight:600 }}>Rot X 90°</button>
        <button onClick={() => rotate90Y()} style={{ padding:'10px 12px', background:'#aa4422', color:'#fff', border:'none', borderRadius:6, cursor:'pointer', fontWeight:600 }}>Rot Y 90°</button>
        <button onClick={() => rotate90Z()} style={{ padding:'10px 12px', background:'#22aa44', color:'#fff', border:'none', borderRadius:6, cursor:'pointer', fontWeight:600 }}>Rot Z 90°</button>
      </div>
    </div>
  );
}

export default App;
