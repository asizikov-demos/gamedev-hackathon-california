# Project Structure Reference - RoboTaxi Operator

## Project Overview
A 3D top-down driving game built with React, TypeScript, and Three.js where players control an autonomous taxi picking up and delivering passengers in a procedurally generated city.

**Tech Stack:** React 19, TypeScript, Three.js 0.180, Create React App  
**Entry Point:** `src/index.tsx` → `src/App.tsx`

---

## Directory Structure

```
src/
├── core/                    # Empty directory (reserved)
├── entities/                # Game objects
│   └── Car.ts
├── input/                   # User input handlers
│   └── clickHandler.ts
├── path/                    # Pathfinding algorithms
│   └── pathfinding.ts
├── rendering/               # Three.js rendering & visualization
│   ├── debugRenderer.ts
│   ├── pathVisualizer.ts
│   └── sceneSetup.ts
├── state/                   # Game state management
│   ├── debug.ts
│   └── gameState.ts
├── systems/                 # ECS-style game systems
│   ├── cameraSystem.ts
│   ├── inputSystem.ts
│   ├── movementSystem.ts
│   └── pathTraversalSystem.ts
├── ui/                      # React UI components
│   └── HUD.tsx
├── world/                   # City generation & initialization
│   ├── cityGeneration.ts
│   └── worldInitializer.ts
├── App.tsx                  # Main app component & game loop
├── index.tsx                # React entry point
└── three-shim.d.ts         # TypeScript declarations
```

---

## Core Components Reference

### 🎮 **Main Application** (`src/App.tsx`)
- **Purpose:** Main game loop, Three.js setup, system orchestration
- **Key Functions:**
  - `createInitialGameState()` - Initial game state factory
  - Main component manages: scene, camera, renderer, game loop (requestAnimationFrame)
- **Integrations:** All systems, rendering, world initialization
- **State:** Uses `useRef` for GameState to avoid React re-renders

### 🏗️ **World Generation** (`src/world/`)

#### `cityGeneration.ts`
- **Exports:**
  - `CityParams` interface
  - `generateCityData(params)` - Generates city grid data
  - `buildCityMeshes(cityData, scene)` - Creates Three.js meshes
- **Features:**
  - Deterministic RNG with seed
  - Grid-based city layout (blocks, roads, parks)
  - Zoning system (Residential, Commercial, Industrial)

#### `worldInitializer.ts`
- **Exports:**
  - `WorldData` interface
  - `initializeWorld(gameState)` - Main world setup function
- **Returns:** City group, grid data, spawn position

### 🎯 **State Management** (`src/state/`)

#### `gameState.ts` - **CENTRAL STATE HUB**
- **Interfaces:**
  - `PlayerState` - Position, velocity, heading, controls
  - `PassengerRequest` - Pickup/dropoff locations, rewards
  - `CityConfig` - City generation parameters
  - `GameConfig` - Session settings
  - `GameRuntimeState` - Score, time, passengers delivered
  - `PathState` - Path nodes, traversal state
  - `GameState` - Root state object

- **Key Exports:**
  - `gameState` - Global singleton state
  - `subscribe(listener)` - State change subscription
  - `emit()` - Notify listeners
  - `updatePlayer(delta)` - Update player state
  - `addPassengerRequest(req)` - Add passenger
  - `completePassenger(id, reward)` - Complete delivery
  - `tick(dt)` - Update runtime timer
  - `addTravelDistance(d)` - Track distance
  - `setPlannedPath(nodes)` - Set path
  - `startPathTraversal()` - Begin auto-drive
  - `clearPath()` - Clear path

#### `debug.ts`
- **Export:** `debugInfo` - Global debug data (camera, player, city bounds)

### 🚗 **Entities** (`src/entities/`)

#### `Car.ts`
- **Export:** `createCar()` - Returns Three.js Group with car mesh
- **Structure:** Body (box), cabin (sphere), 4 wheels (cylinders)

### 🎨 **Rendering** (`src/rendering/`)

#### `sceneSetup.ts`
- **Exports:**
  - `SceneComponents` interface
  - `createScene(mount)` - Creates scene, camera, renderer
  - `setupLights(scene)` - Adds lighting (ambient + directional)
  - `setupGround(scene)` - Ground plane
  - `createResizeHandler(camera, renderer, mount)` - Window resize

#### `pathVisualizer.ts`
- **Export:** `createPathVisualizer(scene)`
- **Returns:** Object with `updatePathLine(nodes)` method
- **Visuals:** Path line, glow effect, destination sphere

#### `debugRenderer.ts`
- **Export:** `createDebugRenderer(scene)`
- **Features:** Center marker, axes helper, box helper for debugging

### 🕹️ **Input** (`src/input/`)

#### `clickHandler.ts`
- **Export:** `createClickHandler(renderer, camera, config, onPathUpdate)`
- **Purpose:** Mouse click detection for pathfinding
- **Flow:** Raycast → Grid position → A* → Update path

### 🧭 **Pathfinding** (`src/path/`)

#### `pathfinding.ts`
- **Exports:**
  - `GridParams` interface
  - `aStarGrid(start, goal, params)` - A* pathfinding algorithm
  - `worldToGrid(x, z, params)` - Converts world coordinates to grid
  - `gridToWorld(r, c, params)` - Converts grid to world coordinates
- **Algorithm:** Classic A* with Manhattan heuristic

### ⚙️ **Systems** (`src/systems/`)

#### `inputSystem.ts`
- **Exports:**
  - `initInput()` - Set up keyboard listeners
  - `inputSystem(player)` - Read controls, update player.controls
- **Keys:** WASD/Arrows for movement, Space for handbrake

#### `movementSystem.ts`
- **Export:** `movementSystem(player, dt)`
- **Returns:** Updated player state + distance traveled
- **Physics:** Acceleration, drag, turning, max speed

#### `pathTraversalSystem.ts`
- **Export:** `pathTraversalSystem(gameState, dt, onPathComplete)`
- **Returns:** Distance traveled during traversal
- **Purpose:** Auto-drive along planned path

#### `cameraSystem.ts`
- **Export:** `createCameraController()`
- **Returns:** Object with `init()` and `update(camera, target, dt)`
- **Controls:** Arrow keys for camera pan, follows target

### 🖥️ **UI** (`src/ui/`)

#### `HUD.tsx`
- **Export:** `HUD` React component
- **Displays:** Score, distance, passengers, rating, debug info
- **State:** Subscribes to gameState changes

---

## Quick Reference: Common Tasks

### Finding Path-Related Code
- **Algorithm:** `src/path/pathfinding.ts`
- **Visualization:** `src/rendering/pathVisualizer.ts`
- **State:** `src/state/gameState.ts` (PathState interface)
- **Click Handler:** `src/input/clickHandler.ts`

### Finding Movement/Physics
- **Physics:** `src/systems/movementSystem.ts`
- **Auto-drive:** `src/systems/pathTraversalSystem.ts`
- **Input:** `src/systems/inputSystem.ts`
- **Player State:** `src/state/gameState.ts` (PlayerState interface)

### Finding Rendering/Visuals
- **Scene Setup:** `src/rendering/sceneSetup.ts`
- **Car Model:** `src/entities/Car.ts`
- **City Meshes:** `src/world/cityGeneration.ts` (buildCityMeshes)
- **Debug Visuals:** `src/rendering/debugRenderer.ts`

### Finding Game State
- **Everything:** `src/state/gameState.ts`
- **Functions:** subscribe, updatePlayer, setPlannedPath, etc.
- **Types:** All interfaces defined there

### Finding City Generation
- **Data Generation:** `src/world/cityGeneration.ts`
- **Initialization:** `src/world/worldInitializer.ts`
- **Config:** `src/state/gameState.ts` (CityConfig interface)

---

## State Flow

```
User Input → inputSystem → player.controls
player.controls → movementSystem → player.position/velocity
Click → clickHandler → aStarGrid → setPlannedPath → pathState
pathState → pathVisualizer → Three.js Line
pathState + startPathTraversal → pathTraversalSystem → auto-movement
gameState changes → emit() → HUD update
```

---

## Build & Run

```bash
npm install          # Install dependencies
npm start            # Dev server on port 3000
npm run dev          # Dev server on port 3099
npm run build        # Production build
npm test             # Run tests
```

---

## Notes for AI Agents

1. **State is Centralized:** All game state lives in `src/state/gameState.ts` - always check there first
2. **Systems are Pure Functions:** Most systems take state, return new state (functional style)
3. **Three.js Integration:** Rendering components create/update Three.js objects but don't manage state
4. **No External State Library:** Using simple pub/sub pattern with listeners array
5. **Empty `core/` Directory:** Reserved for future use, currently unused
6. **Game Loop:** In App.tsx, uses requestAnimationFrame, updates all systems each frame
7. **Click-to-Path:** Click handler → raycast → grid coords → A* → visualize → optional auto-drive
