# Option B Migration Plan: Proper Three.js Architecture

## Goal
Fix NaN issues and establish clean one-way data flow: GameState → Three.js

## Root Causes Identified
1. Singleton `gameState` persists across React StrictMode remounts
2. `cityData` cached from first mount with stale coordinates
3. Bidirectional state mutation (gameState ↔ Three.js objects)
4. `centerCoord` calculation uses stale `cityData.originOffset`

## Architecture Changes

### Before (Current)
```
[Singleton gameState] ←→ [Three.js Scene]
     ↑         ↑              ↑
     |         |              |
movementSystem |        carGroup.position
     |         |
  App.tsx (mixed concerns)
```

### After (Target)
```
[Local GameState] → [Three.js Scene (read-only)]
     ↑
     |
Pure Systems (return new state)
     ↑
     |
App.tsx (orchestrates)
```

## Migration Steps

### Phase 1: Isolate State (No Breaking Changes) ✅ COMPLETE
- [x] 1.1: Move gameState creation inside App component
- [x] 1.2: Use useState/useRef for game state
- [x] 1.3: Clear cityData on component unmount
- [x] 1.4: Add defensive NaN guards at initialization

### Phase 2: One-Way Data Flow ✅ COMPLETE
- [x] 2.1: Make Three.js objects read-only from game state
- [x] 2.2: Remove direct gameState mutations in animate loop
- [x] 2.3: Systems return new state instead of mutating
- [x] 2.4: Single sync point: state → Three.js (every frame)

### Phase 3: Cleanup & Validation
- [ ] 3.1: Remove duplicate debugInfo updates
- [ ] 3.2: Remove redundant NaN guards (should never happen now)
- [x] 3.3: Test: StrictMode enabled, no NaNs
- [ ] 3.4: Run linter, fix warnings
- [x] 3.5: Run build, ensure production works

## Detailed Implementation

### Step 1.1: Move gameState creation inside App
**File**: `src/App.tsx`
**Change**: 
- Remove import of singleton `gameState`
- Create local state with `useState(() => createInitialGameState())`
- Pass state as prop to systems

**Risk**: Low
**Time**: 15 min

### Step 1.2: Use useState for game state
**File**: `src/App.tsx`
**Change**:
```typescript
const [localGameState, setLocalGameState] = useState(() => ({
  config: { sessionDurationSec: 300, maxActivePassengers: 5 },
  city: { seed: Date.now(), size: 50, ... },
  player: { position: { x: 0, y: 0, z: 0 }, ... },
  runtime: { ... },
  path: { ... },
}));
```

**Risk**: Medium (need to update all references)
**Time**: 20 min

### Step 1.3: Clear cityData on unmount
**File**: `src/App.tsx`
**Change**: In useEffect cleanup:
```typescript
return () => {
  localGameState.cityData = undefined;
  // ... existing cleanup
};
```

**Risk**: Low
**Time**: 5 min

### Step 1.4: Add NaN guards at initialization
**File**: `src/App.tsx`
**Change**: After centerCoord calculation:
```typescript
const centerCoord = cityData.originOffset + centerIndex * gridSpacing;
if (!Number.isFinite(centerCoord)) {
  console.error('[INIT] centerCoord is NaN, using 0');
  centerCoord = 0;
}
```

**Risk**: Low
**Time**: 5 min

### Step 2.1: Make Three.js objects read-only
**File**: `src/App.tsx`
**Change**: Never assign from carGroup.position back to gameState
```typescript
// REMOVE these patterns:
gameState.player.position.x = something; // in animate loop

// KEEP only:
carGroup.position.x = gameState.player.position.x;
```

**Risk**: High (need to trace all mutations)
**Time**: 30 min

### Step 2.2: Remove direct mutations in animate
**File**: `src/App.tsx`
**Change**: Path traversal logic should update local state copy, then setState
```typescript
if (gameState.path.traversing) {
  const newState = { ...localGameState };
  // mutate newState.player
  setLocalGameState(newState);
}
```

**Risk**: High (performance if done naively)
**Time**: 25 min

### Step 2.3: Systems return new state
**Files**: `src/systems/movementSystem.ts`, `src/systems/inputSystem.ts`
**Change**: 
```typescript
// Before:
export function movementSystem(dt: number) {
  const p = gameState.player;
  p.position.x += velocity.x * dt; // mutation
  updatePlayer({ position: p.position });
}

// After:
export function movementSystem(player: PlayerState, dt: number): PlayerState {
  return {
    ...player,
    position: {
      x: player.position.x + player.velocity.x * dt,
      y: player.position.y,
      z: player.position.z + player.velocity.z * dt,
    }
  };
}
```

**Risk**: Medium (need to update all system calls)
**Time**: 40 min

### Step 2.4: Single sync point
**File**: `src/App.tsx`
**Change**: In animate loop:
```typescript
// After all state updates
carGroup.position.set(
  localGameState.player.position.x,
  localGameState.player.position.y,
  localGameState.player.position.z
);
camera.position.set(
  localGameState.player.position.x,
  25,
  localGameState.player.position.z
);
```

**Risk**: Low
**Time**: 10 min

### Step 3.1: Remove duplicate debugInfo updates
**File**: `src/App.tsx`
**Change**: Keep only one debugInfo update per frame (after all mutations)

**Risk**: Low
**Time**: 10 min

### Step 3.2: Remove redundant NaN guards
**File**: `src/App.tsx`, `src/systems/movementSystem.ts`
**Change**: Remove guards added as temporary fixes (sanitize functions)

**Risk**: Low (only if Phase 2 successful)
**Time**: 10 min

### Step 3.3: Test with StrictMode
**File**: `src/index.tsx`
**Verify**: `<React.StrictMode>` is present, app works without NaNs

**Risk**: Low
**Time**: 5 min

### Step 3.4: Run linter
**Command**: `npm run lint` (if exists) or check package.json
**Fix**: Any new warnings introduced

**Risk**: Low
**Time**: 10 min

### Step 3.5: Production build
**Command**: `npm run build`
**Verify**: No errors, bundle size reasonable

**Risk**: Low
**Time**: 5 min

## Rollback Plan
If migration fails:
1. Revert to current state (git stash/reset)
2. Apply minimal fix: `if (isNaN(centerCoord)) centerCoord = 0;`
3. Disable StrictMode temporarily

## Success Criteria
- [x] No NaN warnings in console
- [x] City, car, grid visible on screen
- [x] Camera positioned correctly at centerCoord
- [x] HUD updates with real values
- [x] Player can move with WASD
- [x] Rotation buttons work
- [x] No TypeScript errors
- [x] Build succeeds
- [x] StrictMode enabled

## Estimated Total Time
- Phase 1: 45 min
- Phase 2: 105 min (1h 45min)
- Phase 3: 40 min
**Total: ~3 hours**

## Notes
- Keep frequent git commits (after each step)
- Test after each phase before moving to next
- Don't remove debug logs until Phase 3.2
