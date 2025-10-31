import React, { useRef, useEffect } from 'react';
import * as THREE from 'three';
import './App.css';

function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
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

    // Cute stylized autonomous car model (composed of primitives)
    const carGroup = new THREE.Group();

    // Body
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xff6699,
      roughness: 0.6,
      metalness: 0.2,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2, 0.7, 1), bodyMat);
    body.position.y = 0.55;
    carGroup.add(body);

    // Cabin bubble
    const cabin = new THREE.Mesh(
      new THREE.SphereGeometry(0.6, 24, 16),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.85,
      })
    );
    cabin.scale.set(1, 0.7, 1);
    cabin.position.set(0, 1.1, 0);
    carGroup.add(cabin);

    // Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.4, 20);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x222222 });
    const wheelPositions: [number, number, number][] = [
      [-0.8, 0.28, 0.5],
      [0.8, 0.28, 0.5],
      [-0.8, 0.28, -0.5],
      [0.8, 0.28, -0.5],
    ];
    wheelPositions.forEach(([x, y, z]) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(x, y, z);
      carGroup.add(w);
    });

    // Lidar sensor
    const lidar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 0.15, 16),
      new THREE.MeshStandardMaterial({ color: 0x3333ff })
    );
    lidar.position.set(0, 1.5, 0);
    carGroup.add(lidar);

    scene.add(carGroup);

    // --- City Generation -------------------------------------------------
    // Parameters
    const CITY_SIZE = 50; // 50 x 50 blocks
    const BLOCK_WORLD_SIZE = 2; // each block square (adjust for scale)
    const ROAD_WIDTH = 0.6; // width of roads between blocks (widened 2x)
    const PARK_PROB = 0.06; // probability a block becomes a park
    const ZONING = ['Residential', 'Commercial', 'Industrial'];

    // Pre-generate random street names
    const STREET_SYLLABLES = ['Oak', 'Pine', 'Maple', 'Cedar', 'Elm', 'Ash', 'Birch', 'Willow', 'Lake', 'Hill', 'Sun', 'Stone', 'Clear', 'High', 'Low', 'Grand', 'River', 'Fox', 'Wolf', 'Eagle'];
    const STREET_SUFFIX = ['St', 'Ave', 'Rd', 'Blvd', 'Ln', 'Way'];
    const randItem = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];

    // Generate unique street names for rows (east-west) and columns (north-south)
    const rowNames: string[] = [];
    const colNames: string[] = [];
    for (let i = 0; i < CITY_SIZE + 1; i++) { // +1 for bordering roads
      rowNames.push(randItem(STREET_SYLLABLES) + ' ' + randItem(STREET_SUFFIX));
      colNames.push(randItem(STREET_SYLLABLES) + ' ' + randItem(STREET_SUFFIX));
    }

    // Materials
    const matRoad = new THREE.MeshStandardMaterial({ color: 0x2c2c2c });
    const matLane = new THREE.LineBasicMaterial({ color: 0xf5d142 });
    const matPark = new THREE.MeshStandardMaterial({ color: 0x2f5d31 });
    const buildingMats = [0x8899aa, 0xaabbd0, 0x889988, 0x665544].map(c => new THREE.MeshStandardMaterial({ color: c }));

    const cityGroup = new THREE.Group();

    // Draw road grid (as thin boxes / planes). We'll draw roads along grid lines.
    const totalSpan = CITY_SIZE * BLOCK_WORLD_SIZE + (CITY_SIZE + 1) * ROAD_WIDTH; // total world width
    const originOffset = -totalSpan / 2;

    // Roads horizontal
    for (let r = 0; r <= CITY_SIZE; r++) {
      const z = originOffset + r * (BLOCK_WORLD_SIZE + ROAD_WIDTH);
      const road = new THREE.Mesh(
        new THREE.PlaneGeometry(totalSpan, ROAD_WIDTH),
        matRoad
      );
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, 0.001, z);
      cityGroup.add(road);
    }
    // Roads vertical
    for (let c = 0; c <= CITY_SIZE; c++) {
      const x = originOffset + c * (BLOCK_WORLD_SIZE + ROAD_WIDTH);
      const road = new THREE.Mesh(
        new THREE.PlaneGeometry(ROAD_WIDTH, totalSpan),
        matRoad
      );
      road.rotation.x = -Math.PI / 2;
      road.position.set(x, 0.001, 0);
      cityGroup.add(road);
    }

    // Blocks (with buildings or parks)
    const buildingSeedGroup = new THREE.Group();
    let addressCounter = 1;
    for (let r = 0; r < CITY_SIZE; r++) {
      for (let c = 0; c < CITY_SIZE; c++) {
        const baseX = originOffset + ROAD_WIDTH + c * (BLOCK_WORLD_SIZE + ROAD_WIDTH);
        const baseZ = originOffset + ROAD_WIDTH + r * (BLOCK_WORLD_SIZE + ROAD_WIDTH);

        const isPark = Math.random() < PARK_PROB;
        if (isPark) {
          const park = new THREE.Mesh(
            new THREE.PlaneGeometry(BLOCK_WORLD_SIZE, BLOCK_WORLD_SIZE),
            matPark
          );
            park.rotation.x = -Math.PI / 2;
            park.position.set(baseX + BLOCK_WORLD_SIZE / 2, 0.0005, baseZ + BLOCK_WORLD_SIZE / 2);
            cityGroup.add(park);
            continue;
        }

        // Determine zone (affects building height range)
        const zone = ZONING[(r + c) % ZONING.length];
        let heightBase = 0.6;
        if (zone === 'Commercial') heightBase = 1.2;
        if (zone === 'Industrial') heightBase = 0.9;

        // Place a few random buildings inside block (simple layout)
        const buildingCount = 1 + Math.floor(Math.random() * 3);
        for (let b = 0; b < buildingCount; b++) {
          const w = 0.4 + Math.random() * 0.5;
          const d = 0.4 + Math.random() * 0.5;
          const h = heightBase + Math.random() * 2.0;
          const x = baseX + 0.1 + Math.random() * (BLOCK_WORLD_SIZE - w - 0.2);
          const z = baseZ + 0.1 + Math.random() * (BLOCK_WORLD_SIZE - d - 0.2);
          const geom = new THREE.BoxGeometry(w, h, d);
          const mat = buildingMats[Math.floor(Math.random() * buildingMats.length)];
          const mesh = new THREE.Mesh(geom, mat);
          mesh.position.set(x + w / 2, h / 2, z + d / 2);
          // Simple address label via userData
          mesh.userData.address = `${rowNames[r]} & ${colNames[c]} #${addressCounter++}`;
          buildingSeedGroup.add(mesh);
        }
      }
    }
    cityGroup.add(buildingSeedGroup);

    scene.add(cityGroup);

    // Animation loop
    let frameId: number;
    const clock = new THREE.Clock();
    const animate = () => {
      const t = clock.getElapsedTime();
      carGroup.position.y = 0.02 * Math.sin(t * 2);
      carGroup.rotation.y += 0.003;
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', handleResize);
      mount.removeChild(renderer.domElement);
      renderer.dispose();
    };
  }, []);

  return <div ref={mountRef} style={{ width: '100vw', height: '100vh', overflow: 'hidden' }} title="RoboTaxi Operator" />;
}

export default App;
