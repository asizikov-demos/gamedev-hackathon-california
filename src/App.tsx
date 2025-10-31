import React, { useRef, useEffect } from 'react';
import * as THREE from 'three';
import './App.css';
import { tick } from './state/gameState';
import { createCar } from './entities/Car';
import { generateCityData, buildCityMeshes } from './world/cityGeneration';
import { aStarGrid, worldToGrid } from './path/pathfinding';
import { setPlannedPath, startPathTraversal, gameState } from './state/gameState';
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

    // --- City Generation (data -> meshes) -------------------------------
    // Increased block size (1.5x) and road width (2x) for more spacious layout
    const cityParams = { size: 50, blockWorldSize: 3, roadWidth: 1.2, parkProbability: 0.06, zoning: ['Residential','Commercial','Industrial'] };
    const cityData = generateCityData(cityParams);
    const cityGroup = buildCityMeshes(cityData, cityParams);
    const gridSpacing = cityParams.blockWorldSize + cityParams.roadWidth;
    scene.add(cityGroup);

    // --- Player spawn: place car in middle of city on a road intersection ---
    // Because an even-sized grid's geometric center may lie inside a block, choose the middle road index.
    const centerIndex = Math.floor(cityParams.size / 2); // for size=50 -> 25
    const centerCoord = cityData.originOffset + centerIndex * gridSpacing;
    gameState.player.position.x = centerCoord;
    gameState.player.position.z = centerCoord;
    carGroup.position.x = centerCoord;
    carGroup.position.z = centerCoord;
    carGroup.position.y = 0.6; // ensure car is at ground level
    // Set initial camera above car
    camera.position.set(centerCoord, 25, centerCoord);
    camera.lookAt(centerCoord, 0, centerCoord);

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

    // Path visualization line
    const pathMaterial = new THREE.LineBasicMaterial({ color: 0x00ff55 });
    let pathLine: any = null;
    function updatePathLine() {
      if (pathLine) { scene.remove(pathLine); pathLine.geometry.dispose(); }
      if (!gameState.path.nodes.length) { pathLine = null; return; }
      const geom = new THREE.BufferGeometry();
      const verts = new Float32Array(gameState.path.nodes.length * 3);
      gameState.path.nodes.forEach((n,i)=>{ verts[i*3]=n.x; verts[i*3+1]=0.05; verts[i*3+2]=n.z; });
      geom.setAttribute('position', new THREE.BufferAttribute(verts,3));
      pathLine = new THREE.Line(geom, pathMaterial);
      scene.add(pathLine);
    }

    // Mouse click for path planning
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    function onClick(e: MouseEvent) {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const plane = new THREE.Plane(new THREE.Vector3(0,1,0), 0);
      const pt = new THREE.Vector3();
      raycaster.ray.intersectPlane(plane, pt);
      const gridParams = { size: cityParams.size, spacing: gridSpacing, originOffset: cityData.originOffset };
      const startGrid = worldToGrid(gameState.player.position.x, gameState.player.position.z, gridParams);
      const goalGrid = worldToGrid(pt.x, pt.z, gridParams);
      const nodes = aStarGrid(startGrid, goalGrid, gridParams);
      if (nodes.length) {
        setPlannedPath(nodes);
        updatePathLine();
      }
    }
    renderer.domElement.addEventListener('click', onClick);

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
      const { gameState, startPathTraversal } = require('./state/gameState');
      inputSystem();
      if (!gameState.path.traversing) {
        movementSystem(dt); // manual control only when not on path
      } else {
        // Path traversal
        const path = gameState.path.nodes;
        const idx = gameState.path.currentIndex;
        if (idx < path.length - 1) {
          const cur = path[idx];
            const next = path[idx+1];
            const p = gameState.player;
            const speed = 6; // path drive speed
            const dirX = next.x - cur.x;
            const dirZ = next.z - cur.z;
            const segLen = Math.hypot(dirX, dirZ) || 1;
            const step = speed * dt;
            const tMove = step / segLen;
            p.position.x += (dirX/segLen)*step;
            p.position.z += (dirZ/segLen)*step;
            p.heading = Math.atan2(dirX, dirZ);
            if (Math.hypot(p.position.x - cur.x, p.position.z - cur.z) >= segLen) {
              p.position.x = next.x; p.position.z = next.z;
              gameState.path.currentIndex++;
            }
        } else {
          gameState.path.traversing = false;
        }
      }
      carGroup.position.x = gameState.player.position.x;
      carGroup.position.z = gameState.player.position.z;
      carGroup.rotation.y = gameState.player.heading;
      // Camera follow (positioned directly above the player looking straight down)
      const CAM_HEIGHT = 25;
      camera.position.x = carGroup.position.x;
      camera.position.z = carGroup.position.z;
      camera.position.y = CAM_HEIGHT;
      // Look down at the car position
      camera.lookAt(carGroup.position.x, 0, carGroup.position.z);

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

  const handleStartClick = () => {
    startPathTraversal();
  };
  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', position: 'relative' }} title="RoboTaxi Operator">
      <div ref={mountRef} style={{ width: '100%', height: '100%' }} />
      <HUD />
      <button onClick={handleStartClick} style={{ position:'absolute', right:16, bottom:16, padding:'10px 18px', background:'#00aa55', color:'#fff', border:'none', borderRadius:6, cursor:'pointer', fontWeight:600 }}>Drive Path</button>
    </div>
  );
}

export default App;
