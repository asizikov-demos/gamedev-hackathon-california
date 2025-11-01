export const debugInfo: {
  camera: { x: number; y: number; z: number; yaw: number; pitch: number };
  player: { x: number; y: number; z: number };
  city: { minX: number; maxX: number; minZ: number; maxZ: number };
  timestamp: number;
} = {
  camera: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 },
  player: { x: 0, y: 0, z: 0 },
  city: { minX: 0, maxX: 0, minZ: 0, maxZ: 0 },
  timestamp: Date.now(),
};
