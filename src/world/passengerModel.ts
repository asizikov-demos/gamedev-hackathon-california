import * as THREE from 'three';

const PASSENGER_COLORS = [0xff6b6b, 0x4ecdc4, 0xffe66d, 0x95e1d3, 0xf38181];

export function createPassengerModel(colorIndex?: number): THREE.Group {
  const passenger = new THREE.Group();
  
  const color = colorIndex !== undefined 
    ? PASSENGER_COLORS[colorIndex % PASSENGER_COLORS.length]
    : PASSENGER_COLORS[Math.floor(Math.random() * PASSENGER_COLORS.length)];
  
  console.log('[PASSENGER MODEL] Creating passenger with color:', color.toString(16));
  
  // Human-like body (cylinder) - make bigger and more visible
  // Use MeshBasicMaterial for testing (doesn't need lighting)
  const bodyMat = new THREE.MeshBasicMaterial({ color });
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.5, 1.5, 8),
    bodyMat
  );
  body.position.y = 0.75;
  passenger.add(body);
  console.log('[PASSENGER MODEL] Added body cylinder');
  
  // Pink sphere head - bigger
  const headMat = new THREE.MeshBasicMaterial({ color: 0xffb6c1 });
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 8, 8),
    headMat
  );
  head.position.y = 1.7;
  passenger.add(head);
  console.log('[PASSENGER MODEL] Added head sphere');
  
  // Sparkles effect - bigger and more visible
  const sparklesGeometry = new THREE.BufferGeometry();
  const sparklesCount = 30;
  const positions = new Float32Array(sparklesCount * 3);
  
  for (let i = 0; i < sparklesCount; i++) {
    const angle = (i / sparklesCount) * Math.PI * 2;
    const radius = 0.5 + Math.random() * 0.3;
    const height = Math.random() * 2.2;
    
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = height;
    positions[i * 3 + 2] = Math.sin(angle) * radius;
  }
  
  sparklesGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  
  const sparklesMat = new THREE.PointsMaterial({
    color: 0xffff00,
    size: 0.2,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending
  });
  
  const sparkles = new THREE.Points(sparklesGeometry, sparklesMat);
  passenger.add(sparkles);
  
  passenger.userData.sparkles = sparkles;
  passenger.userData.sparkleTime = 0;
  
  return passenger;
}

export function animatePassengerSparkles(passenger: THREE.Group, deltaTime: number) {
  const sparkles = passenger.userData.sparkles as THREE.Points;
  if (!sparkles) return;
  
  passenger.userData.sparkleTime += deltaTime;
  const time = passenger.userData.sparkleTime;
  
  sparkles.rotation.y = time * 0.5;
  
  const material = sparkles.material as THREE.PointsMaterial;
  material.opacity = 0.5 + Math.sin(time * 3) * 0.3;
}
