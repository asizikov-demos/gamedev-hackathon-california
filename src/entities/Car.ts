import * as THREE from 'three';

export function createCar() {
  const carGroup = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xff6699, roughness: 0.6, metalness: 0.2 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 1), bodyMat);
  body.position.y = 0.275;
  carGroup.add(body);
  const cabin = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 24, 16),
    new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })
  );
  cabin.scale.set(1, 0.7, 1);
  cabin.position.set(0, 0.55, 0);
  carGroup.add(cabin);
  const wheelGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.2, 20);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x222222 });
  const wheelPositions: [number, number, number][] = [
    [-0.2, 0.14, 0.35],
    [0.2, 0.14, 0.35],
    [-0.2, 0.14, -0.35],
    [0.2, 0.14, -0.35],
  ];
  wheelPositions.forEach(([x, y, z]) => {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, y, z);
    carGroup.add(w);
  });
  const lidar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.075, 16),
    new THREE.MeshStandardMaterial({ color: 0x3333ff })
  );
  lidar.position.set(0, 0.75, 0);
  carGroup.add(lidar);
  return carGroup;
}
