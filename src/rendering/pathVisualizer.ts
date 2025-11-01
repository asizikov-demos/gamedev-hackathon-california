import * as THREE from 'three';
import { PathStateNode } from '../state/gameState';

export interface PathVisualization {
  pathLine: THREE.Line | null;
  pathGlow: THREE.Line | null;
  destinationSphere: THREE.Mesh | null;
}

export function createPathVisualizer(scene: THREE.Scene) {
  let visualization: PathVisualization = {
    pathLine: null,
    pathGlow: null,
    destinationSphere: null
  };

  const pathMaterial = new THREE.LineBasicMaterial({ color: 0x00ff55, linewidth: 5 });

  function updatePathLine(nodes: PathStateNode[]) {
    // Clean up existing visualization
    if (visualization.pathLine) {
      scene.remove(visualization.pathLine);
      visualization.pathLine.geometry.dispose();
    }
    if (visualization.pathGlow) {
      scene.remove(visualization.pathGlow);
      visualization.pathGlow.geometry.dispose();
    }
    if (visualization.destinationSphere) {
      scene.remove(visualization.destinationSphere);
      visualization.destinationSphere.geometry.dispose();
      (visualization.destinationSphere.material as THREE.Material).dispose();
    }

    if (!nodes.length) {
      visualization.pathLine = null;
      visualization.pathGlow = null;
      visualization.destinationSphere = null;
      return;
    }

    // Create geometry from path nodes
    const geom = new THREE.BufferGeometry();
    const verts = new Float32Array(nodes.length * 3);
    nodes.forEach((n, i) => {
      verts[i * 3] = n.x;
      verts[i * 3 + 1] = 0.05;
      verts[i * 3 + 2] = n.z;
    });
    geom.setAttribute('position', new THREE.BufferAttribute(verts, 3));

    // Main path line
    visualization.pathLine = new THREE.Line(geom, pathMaterial);
    scene.add(visualization.pathLine);

    // Glow effect using a thicker, semi-transparent line
    const glowGeom = geom.clone();
    const glowMaterial = new THREE.LineBasicMaterial({
      color: 0x00ff55,
      linewidth: 10,
      transparent: true,
      opacity: 0.3
    });
    visualization.pathGlow = new THREE.Line(glowGeom, glowMaterial);
    scene.add(visualization.pathGlow);

    // Destination sphere at end of path
    const lastNode = nodes[nodes.length - 1];
    const sphereGeom = new THREE.SphereGeometry(0.5, 16, 16);
    const sphereMaterial = new THREE.MeshBasicMaterial({
      color: 0x00ff55,
      transparent: true,
      opacity: 0.8
    });
    visualization.destinationSphere = new THREE.Mesh(sphereGeom, sphereMaterial);
    visualization.destinationSphere.position.set(lastNode.x, 0.5, lastNode.z);
    scene.add(visualization.destinationSphere);
  }

  function animateDestinationSphere(time: number, isTraversing: boolean) {
    if (visualization.destinationSphere && !isTraversing) {
      visualization.destinationSphere.scale.setScalar(1 + 0.2 * Math.sin(time * 3));
    }
  }

  return {
    updatePathLine,
    animateDestinationSphere,
    getVisualization: () => visualization
  };
}
