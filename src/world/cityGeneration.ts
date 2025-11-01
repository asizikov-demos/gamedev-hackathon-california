import * as THREE from 'three';

export interface CityParams {
  size: number; // grid size
  blockWorldSize: number;
  roadWidth: number;
  parkProbability: number;
  zoning: string[];
  seed?: number;
}

// Deterministic RNG (LCG) based on seed (optional)
function makeRng(seed = Date.now()) {
  let s = seed % 2147483647;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface GeneratedCityData {
  rowNames: string[];
  colNames: string[];
  blocks: BlockData[]; // layout metadata (no meshes)
  totalSpan: number;
  originOffset: number;
} // spacing between intersections = blockWorldSize + roadWidth

export interface BlockData {
  r: number;
  c: number;
  isPark: boolean;
  zone: string;
  buildings: { w: number; d: number; h: number; x: number; z: number }[]; // local coords
}

const STREET_SYLLABLES = ['Oak','Pine','Maple','Cedar','Elm','Ash','Birch','Willow','Lake','Hill','Sun','Stone','Clear','High','Low','Grand','River','Fox','Wolf','Eagle'];
const STREET_SUFFIX = ['St','Ave','Rd','Blvd','Ln','Way'];

export function generateCityData(p: CityParams): GeneratedCityData {
  const rng = makeRng(p.seed);
  const rowNames: string[] = [];
  const colNames: string[] = [];
  for (let i = 0; i < p.size + 1; i++) { // +1 for bordering roads
    const rn = STREET_SYLLABLES[Math.floor(rng() * STREET_SYLLABLES.length)] + ' ' + STREET_SUFFIX[Math.floor(rng() * STREET_SUFFIX.length)];
    const cn = STREET_SYLLABLES[Math.floor(rng() * STREET_SYLLABLES.length)] + ' ' + STREET_SUFFIX[Math.floor(rng() * STREET_SUFFIX.length)];
    rowNames.push(rn);
    colNames.push(cn);
  }

  const blocks: BlockData[] = [];
  const totalSpan = p.size * p.blockWorldSize + (p.size + 1) * p.roadWidth;
  const originOffset = -totalSpan / 2;

  for (let r = 0; r < p.size; r++) {
    for (let c = 0; c < p.size; c++) {
      const isPark = rng() < p.parkProbability;
      const zone = p.zoning[(r + c) % p.zoning.length];
      let heightBase = 0.6;
      if (zone === 'Commercial') heightBase = 1.2;
      if (zone === 'Industrial') heightBase = 0.9;
      const buildings = [] as BlockData['buildings'];
      if (!isPark) {
        const buildingCount = 1 + Math.floor(rng() * 3);
        for (let b = 0; b < buildingCount; b++) {
          const w = 0.4 + rng() * 0.5;
          const d = 0.4 + rng() * 0.5;
          const h = heightBase + rng() * 2.0;
          const x = 0.1 + rng() * (p.blockWorldSize - w - 0.2);
          const z = 0.1 + rng() * (p.blockWorldSize - d - 0.2);
          buildings.push({ w, d, h, x, z });
        }
      }
      blocks.push({ r, c, isPark, zone, buildings });
    }
  }

  return { rowNames, colNames, blocks, totalSpan, originOffset };
}

// Create a tree model with brown trunk and green sphere leaves
function createTree(scale: number = 1.0): THREE.Group {
  const tree = new THREE.Group();
  
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423 });
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05 * scale, 0.08 * scale, 0.4 * scale, 8),
    trunkMat
  );
  trunk.position.y = 0.2 * scale;
  tree.add(trunk);
  
  const leavesMat = new THREE.MeshStandardMaterial({ color: 0x228b22 });
  const leaves = new THREE.Mesh(
    new THREE.SphereGeometry(0.2 * scale, 8, 8),
    leavesMat
  );
  leaves.position.y = 0.45 * scale;
  tree.add(leaves);
  
  return tree;
}

// Build Three.js meshes from data (kept separate from data creation)
export function buildCityMeshes(data: GeneratedCityData, p: CityParams) {
  const { totalSpan, originOffset } = data;
  const cityGroup = new THREE.Group();
  const rng = makeRng(p.seed);

  const matRoad = new THREE.MeshStandardMaterial({ color: 0xb0b0b0 });
  const matPark = new THREE.MeshStandardMaterial({ color: 0x2f5d31 });
  const buildingMats = [0x8899aa, 0xaabbd0, 0x889988, 0x665544].map(c => new THREE.MeshStandardMaterial({ color: c }));

  // Roads horizontal
  for (let r = 0; r <= p.size; r++) {
    const z = originOffset + r * (p.blockWorldSize + p.roadWidth);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(totalSpan, p.roadWidth), matRoad);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.001, z);
    cityGroup.add(road);
  }
  // Roads vertical
  for (let c = 0; c <= p.size; c++) {
    const x = originOffset + c * (p.blockWorldSize + p.roadWidth);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(p.roadWidth, totalSpan), matRoad);
    road.rotation.x = -Math.PI / 2;
    road.position.set(x, 0.001, 0);
    cityGroup.add(road);
  }

  // Blocks
  const blockHeight = 0.05;
  const blockElevation = 0.025;
  let addressCounter = 1;
  for (const block of data.blocks) {
    const baseX = originOffset + p.roadWidth / 2 + block.c * (p.blockWorldSize + p.roadWidth);
    const baseZ = originOffset + p.roadWidth / 2 + block.r * (p.blockWorldSize + p.roadWidth);
    
    // Create block base as a parallelepiped (box) elevated above road
    const blockBase = new THREE.Mesh(
      new THREE.BoxGeometry(p.blockWorldSize, blockHeight, p.blockWorldSize),
      block.isPark ? matPark : new THREE.MeshStandardMaterial({ color: 0x666666 })
    );
    blockBase.position.set(baseX + p.blockWorldSize / 2, blockElevation, baseZ + p.blockWorldSize / 2);
    cityGroup.add(blockBase);
    
    if (block.isPark) {
      const treeCount = 5 + Math.floor(rng() * 6); // 5-10 trees
      for (let t = 0; t < treeCount; t++) {
        const scale = 0.8 + rng() * 0.6; // scale between 0.8 and 1.4
        const tree = createTree(scale);
        const treeX = baseX + 0.2 + rng() * (p.blockWorldSize - 0.4);
        const treeZ = baseZ + 0.2 + rng() * (p.blockWorldSize - 0.4);
        tree.position.set(treeX, blockHeight, treeZ);
        cityGroup.add(tree);
      }
      continue;
    }
    for (const b of block.buildings) {
      const geom = new THREE.BoxGeometry(b.w, b.h, b.d);
      const mat = buildingMats[Math.floor(Math.random() * buildingMats.length)]; // visual variance (non deterministic coloring)
      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.set(baseX + b.x + b.w / 2, blockHeight + b.h / 2, baseZ + b.z + b.d / 2);
      mesh.userData.address = `${data.rowNames[block.r]} & ${data.colNames[block.c]} #${addressCounter++}`;
      cityGroup.add(mesh);
    }
  }

  return cityGroup;
}
