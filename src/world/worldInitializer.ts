import * as THREE from 'three';
import { GameState } from '../state/gameState';
import { generateCityData, buildCityMeshes } from './cityGeneration';
import { debugInfo } from '../state/debug';

export interface WorldData {
  cityGroup: THREE.Group;
  cityData: any;
  gridSpacing: number;
  spawnPosition: { x: number; z: number };
}

export function initializeWorld(gameState: GameState): WorldData {
  const cityCfg = gameState.city;

  // Generate city data
  if (!gameState.cityData) {
    gameState.cityData = generateCityData(cityCfg as any);
  }
  const cityData = gameState.cityData;

  // Build city meshes
  const cityGroup = buildCityMeshes(cityData, cityCfg as any);
  const gridSpacing = cityCfg.blockWorldSize + cityCfg.roadWidth;

  console.log('[DBG cityGroup children]', cityGroup.children.length);
  if (cityGroup.children[0]) {
    const bb = new THREE.Box3().setFromObject(cityGroup.children[0]);
    console.log('[DBG first child bbox]', bb.min.toArray(), bb.max.toArray());
  }

  // Record city bounds for debug
  debugInfo.city.minX = cityData.originOffset;
  debugInfo.city.minZ = cityData.originOffset;
  debugInfo.city.maxX = cityData.originOffset + cityData.totalSpan;
  debugInfo.city.maxZ = cityData.originOffset + cityData.totalSpan;

  // Calculate spawn position (center of city on a road intersection)
  const centerIndex = Math.floor(cityCfg.size / 2);
  let centerCoord = cityData.originOffset + centerIndex * gridSpacing;

  // NaN guard
  if (!Number.isFinite(centerCoord)) {
    console.error(
      '[INIT] centerCoord is NaN, using 0. originOffset=',
      cityData.originOffset,
      'gridSpacing=',
      gridSpacing
    );
    centerCoord = 0;
  }

  const spawnPosition = { x: centerCoord, z: centerCoord };

  // Update game state
  gameState.player.position.x = spawnPosition.x;
  gameState.player.position.z = spawnPosition.z;

  return {
    cityGroup,
    cityData,
    gridSpacing,
    spawnPosition
  };
}
