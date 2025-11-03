// Minimal shim so TypeScript recognizes the 'three' module when @types/three is unavailable.
declare module 'three' {
  export class Scene {
    background: Color;
    add(object: any): void;
    remove(object: any): void;
  }
  
  export class Color {
    constructor(color: number);
  }
  
  export class PerspectiveCamera {
    aspect: number;
    position: Vector3;
    rotation: Euler;
    constructor(fov: number, aspect: number, near: number, far: number);
    lookAt(x: number, y: number, z: number): void;
    updateProjectionMatrix(): void;
  }
  
  export class WebGLRenderer {
    domElement: HTMLCanvasElement;
    constructor(params?: { antialias?: boolean });
    setSize(width: number, height: number): void;
    render(scene: Scene, camera: PerspectiveCamera): void;
    dispose(): void;
  }
  
  export class Vector3 {
    x: number;
    y: number;
    z: number;
    constructor(x?: number, y?: number, z?: number);
    set(x: number, y: number, z: number): Vector3;
    setScalar(scalar: number): Vector3;
    add(v: Vector3): Vector3;
    normalize(): Vector3;
    multiplyScalar(scalar: number): Vector3;
    lengthSq(): number;
    toArray(): number[];
  }
  
  export class Euler {
    x: number;
    y: number;
    z: number;
    order: string;
  }
  
  export class Camera {
    position: Vector3;
    rotation: Euler;
    lookAt(x: number, y: number, z: number): void;
  }
  
  export class Group {
    position: Vector3;
    rotation: Euler;
    scale: Vector3;
    children: any[];
    userData: any;
    add(object: any): void;
  }
  
  export class Mesh {
    position: Vector3;
    rotation: Euler;
    scale: Vector3;
    geometry: BufferGeometry;
    material: Material;
    receiveShadow: boolean;
    userData: any;
    constructor(geometry: BufferGeometry, material: Material);
  }
  
  export class Line {
    geometry: BufferGeometry;
    material: LineBasicMaterial;
    constructor(geometry: BufferGeometry, material: LineBasicMaterial);
  }
  
  export class BufferGeometry {
    setAttribute(name: string, attribute: BufferAttribute): void;
    dispose(): void;
    clone(): BufferGeometry;
  }
  
  export class BufferAttribute {
    constructor(array: Float32Array, itemSize: number);
  }
  
  export class Material {
    dispose(): void;
  }
  
  export class LineBasicMaterial extends Material {
    constructor(params?: { color?: number; linewidth?: number; transparent?: boolean; opacity?: number });
  }
  
  export class MeshBasicMaterial extends Material {
    constructor(params?: { color?: number; transparent?: boolean; opacity?: number; wireframe?: boolean });
  }
  
  export class MeshStandardMaterial extends Material {
    constructor(params?: { 
      color?: number; 
      roughness?: number; 
      metalness?: number;
      transparent?: boolean;
      opacity?: number;
      emissive?: number;
      emissiveIntensity?: number;
    });
  }
  
  export class SphereGeometry extends BufferGeometry {
    constructor(radius: number, widthSegments: number, heightSegments: number);
  }
  
  export class PlaneGeometry extends BufferGeometry {
    constructor(width: number, height: number);
  }
  
  export class BoxGeometry extends BufferGeometry {
    constructor(width: number, height: number, depth: number);
  }
  
  export class CylinderGeometry extends BufferGeometry {
    constructor(radiusTop: number, radiusBottom: number, height: number, radialSegments: number);
  }
  
  export class HemisphereLight {
    constructor(skyColor: number, groundColor: number, intensity: number);
  }
  
  export class DirectionalLight {
    position: Vector3;
    constructor(color: number, intensity: number);
  }
  
  export class AxesHelper {
    constructor(size: number);
  }
  
  export class Box3 {
    min: Vector3;
    max: Vector3;
    setFromObject(object: any): Box3;
  }
  
  export class Box3Helper {
    constructor(box: Box3, color: number);
  }
  
  export class Raycaster {
    ray: Ray;
    setFromCamera(coords: Vector2, camera: Camera): void;
  }
  
  export class Ray {
    intersectPlane(plane: Plane, target: Vector3): Vector3 | null;
  }
  
  export class Plane {
    constructor(normal: Vector3, constant: number);
  }
  
  export class Vector2 {
    x: number;
    y: number;
  }
  
  export class Clock {
    getDelta(): number;
    elapsedTime: number;
  }
  
  export class Points {
    rotation: Euler;
    material: PointsMaterial;
    constructor(geometry: BufferGeometry, material: PointsMaterial);
  }
  
  export class PointsMaterial extends Material {
    opacity: number;
    constructor(params?: {
      color?: number;
      size?: number;
      transparent?: boolean;
      opacity?: number;
      blending?: any;
    });
  }
  
  export class Matrix4 {
    constructor();
    multiplyMatrices(a: Matrix4, b: Matrix4): Matrix4;
  }
  
  export const AdditiveBlending: number;
}
