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
    console.log('[DBG mount effect run]');
    console.log('[DBG init] scene created at', new Date().toISOString());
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
      console.log('[DBG] Generated new cityData, originOffset=', localGameState.cityData.originOffset);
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
    const gridHelper = new THREE.GridHelper(cityData.totalSpan + 10, cityCfg.size + 1, 0x00ff88, 0x008844);
    (gridHelper as any).renderOrder = 1;
    gridHelper.position.y = 0.1; // raised to avoid z-fighting
    (gridHelper as any).material.depthWrite = false;
    scene.add(gridHelper);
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
    console.log('[DBG after setting player pos]', localGameState.player.position);
    carGroup.position.x = centerCoord;
    carGroup.position.z = centerCoord;
    carGroup.position.y = 0.6; // ensure car is at ground level
    // Set initial camera above car
    camera.position.set(centerCoord, 25, centerCoord);
    console.log('[DBG camera initial pos]', camera.position);
    console.log('[DBG spawn] camera set', camera.position.toArray(), 'centerCoord', centerCoord);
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

    // Path visualization line
    const pathMaterial = new THREE.LineBasicMaterial({ color: 0x00ff55 });
    let pathLine: any = null;
    function updatePathLine() {
      if (pathLine) { scene.remove(pathLine); pathLine.geometry.dispose(); }
      if (!localGameState.path.nodes.length) { pathLine = null; return; }
      const geom = new THREE.BufferGeometry();
      const verts = new Float32Array(localGameState.path.nodes.length * 3);
      localGameState.path.nodes.forEach((n,i)=>{ verts[i*3]=n.x; verts[i*3+1]=0.05; verts[i*3+2]=n.z; });
      geom.setAttribute('position', new THREE.BufferAttribute(verts,3));
      pathLine = new THREE.Line(geom, pathMaterial);
      scene.add(pathLine);
    }

    // Mouse click for path planning
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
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
      const startGrid = worldToGrid(localGameState.player.position.x, localGameState.player.position.z, gridParams);
      const goalGrid = worldToGrid(pt.x, pt.z, gridParams);
      const nodes = aStarGrid(startGrid, goalGrid, gridParams);
      if (nodes.length) {
        setPlannedPath(nodes);
        updatePathLine();
      }
    }
    renderer.domElement.addEventListener('click', onClick);
    console.log('[DBG listeners attached]');

    // Animation loop
    let frameId: number;
    const clock = new THREE.Clock();
    const animate = () => {
      if (!renderer) { console.log('[DBG animate skipped: renderer missing]'); return; }
      if ((clock.elapsedTime % 5) < 0.016) console.log('[DBG animate tick]', clock.elapsedTime.toFixed(2));
      if (clock.elapsedTime < 0.1) {
        console.log('[DBG early frame player]', {
          x: localGameState.player.position.x,
          z: localGameState.player.position.z,
          t: clock.elapsedTime
        });
      }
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
        console.log('[DBG cam pan]', camVelocity.toArray());
        camVelocity.normalize().multiplyScalar(speed * dt);
        camera.position.add(camVelocity);
        // Update debug info after panning
        debugInfo.camera.x = camera.position.x;
        debugInfo.camera.y = camera.position.y;
        debugInfo.camera.z = camera.position.z;
        debugInfo.camera.yaw = camera.rotation.y;
        debugInfo.camera.pitch = camera.rotation.x;
        camera.lookAt(0,5,0); // tilt
      }

      // Systems
      localGameState.runtime.timeElapsed += dt; // advance time (inline tick)
      
      // Step 2.1: inputSystem is now pure - updates player controls
      if (clock.elapsedTime < 0.01) {
        console.log('[DBG before inputSystem]', {
          x: localGameState.player.position.x,
          z: localGameState.player.position.z
        });
      }
      localGameState.player = inputSystem(localGameState.player);
      if (clock.elapsedTime < 0.01) {
        console.log('[DBG after inputSystem]', {
          x: localGameState.player.position.x,
          z: localGameState.player.position.z
        });
      }
      
      if (!localGameState.path.traversing) {
        // Step 2.2: movementSystem is now pure - returns new state + distance
        if (clock.elapsedTime < 0.01) {
          console.log('[DBG before movementSystem]', {
            x: localGameState.player.position.x,
            z: localGameState.player.position.z,
            vx: localGameState.player.velocity.x,
            vz: localGameState.player.velocity.z,
            heading: localGameState.player.heading,
            dt: dt
          });
        }
        if (clock.elapsedTime < 0.01) {
          console.log('[DBG dt value]', dt);
        }
        const result = movementSystem(localGameState.player, dt);
        if (clock.elapsedTime < 0.01) {
          console.log('[DBG after movementSystem]', {
            x: result.player.position.x,
            z: result.player.position.z,
            vx: result.player.velocity.x,
            vz: result.player.velocity.z
          });
        }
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
          localGameState.path.traversing = false;
        }
      }
      
      if (clock.elapsedTime < 0.1) {
        console.log('[DBG after systems]', {
          x: localGameState.player.position.x,
          z: localGameState.player.position.z,
          traversing: localGameState.path.traversing
        });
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
      // Update debug info before lookAt
      debugInfo.camera.x = camera.position.x;
      debugInfo.camera.y = camera.position.y;
      debugInfo.camera.z = camera.position.z;
      debugInfo.camera.yaw = camera.rotation.y;
      debugInfo.camera.pitch = camera.rotation.x;
      debugInfo.player.x = carGroup.position.x;
      debugInfo.player.y = carGroup.position.y;
      debugInfo.player.z = carGroup.position.z;
      debugInfo.timestamp = Date.now();
      // Update debug info
      debugInfo.camera.x = camera.position.x;
      debugInfo.camera.y = camera.position.y;
      debugInfo.camera.z = camera.position.z;
      debugInfo.camera.yaw = camera.rotation.y;
      debugInfo.camera.pitch = camera.rotation.x;
      debugInfo.player.x = carGroup.position.x;
      debugInfo.player.y = carGroup.position.y;
      debugInfo.player.z = carGroup.position.z;
      debugInfo.timestamp = Date.now();
      // Update debug info
      debugInfo.camera.x = camera.position.x;
      debugInfo.camera.y = camera.position.y;
      debugInfo.camera.z = camera.position.z;
      debugInfo.camera.yaw = camera.rotation.y;
      debugInfo.camera.pitch = camera.rotation.x;
      debugInfo.player.x = carGroup.position.x;
      debugInfo.player.y = carGroup.position.y;
      debugInfo.player.z = carGroup.position.z;
      debugInfo.timestamp = Date.now();
      camera.lookAt(carGroup.position.x, 5, carGroup.position.z); // tilt for visibility
      // Pulse center marker
      if (centerMarker) centerMarker.scale.setScalar(1 + 0.3 * Math.sin(t * 2));

      renderer.render(scene, camera);
      if ((frameId % 240)===0) {
        console.log('[DBG render] cam', camera.position.toArray(), 'rot', [camera.rotation.x,camera.rotation.y,camera.rotation.z], 'sceneChildren', scene.children.length);
        if (isNaN(camera.position.x) || isNaN(camera.position.z)) console.warn('[WARN cam NaN]', camera.position);
        if (isNaN(carGroup.position.x) || isNaN(carGroup.position.z)) console.warn('[WARN car NaN]', carGroup.position);
        if (!scene.__loggedOnce) {
          scene.__loggedOnce = true;
          scene.children.forEach((c: any, i: number)=>{
            if (c.position && c.position.x!==undefined)
              console.log('[DBG child]', i, c.type, 'pos', c.position.x.toFixed(2), c.position.y.toFixed(2), c.position.z.toFixed(2));
          });
        }
      }
      frameId = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      // Step 1.3: Clear cityData on unmount
      localGameState.cityData = undefined;
      console.log('[DBG cleanup] Cleared cityData');
      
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
  const rotate90X = () => { camRef.rotX = (camRef.rotX + Math.PI/2) % (Math.PI*2); console.log('[DBG rotate X]', camRef, 'camera?', debugInfo.camera); };
  const rotate90Y = () => { camRef.rotY = (camRef.rotY + Math.PI/2) % (Math.PI*2); console.log('[DBG rotate Y]', camRef, 'camera?', debugInfo.camera); };
  const rotate90Z = () => { camRef.rotZ = (camRef.rotZ + Math.PI/2) % (Math.PI*2); console.log('[DBG rotate Z]', camRef, 'camera?', debugInfo.camera); };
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
