# RoboTaxi Operator - Game Design Document (Lite)

## 1. Overview
RoboTaxi Operator is a casual top‑down (player camera) or chase‑cam (optional) 3D driving game where the player controls an autonomous taxi robot that must pick up passengers scattered around a procedurally assembled but fixed (per run / per seed) city grid and deliver them to their requested destinations efficiently and safely.

This document captures the initial core loop and rules to guide early implementation. It is intentionally concise so development can start quickly.

## 2. Core Objective
Pick up passengers and deliver them to their desired destinations across a fixed city map before time, battery, or route efficiency constraints run out.

## 3. Core Loop (High Level)
1. Spawn into a generated (but then fixed) city for the session.
2. Locate the nearest waiting passenger (visual beacon / icon / highlight).
3. Navigate the RoboTaxi to the passenger and stop inside a pickup zone.
4. Passenger boards (UI confirmation + assignment of destination waypoint).
5. Plan route (implicit auto‑routing or player navigates manually using mini‑map / arrows).
6. Drive to destination while avoiding collisions / penalties.
7. Stop in destination zone → drop off → score & rewards.
8. Repeat until session end condition.

## 4. World / City Generation
- The city is generated ONCE at the start of the game session (seeded for reproducibility if desired).
- After generation, the layout is immutable during the session.
- City Composition (early scope):
  - Grid of blocks (e.g., 6x6 to start) with roads between them.
  - Block types: Residential, Commercial, Park, Industrial (affects passenger spawn weighting & visual variety).
  - Intersections: 4‑way or T‑junction; simple right‑angle geometry early on.
  - Optional static props: street lights, benches, trees (purely aesthetic initially).
- Terrain: A single flat plane (no elevation changes in MVP).
- Performance note: Keep draw calls low; batch static meshes where possible.

## 5. Coordinate & Scale Assumptions
- 1 unit = 1 meter (guideline).
- Standard block size example: 40m x 40m (tunable).
- Lane width: ~3.5m.

## 6. Player Entity (RoboTaxi)
- 3D model (already available) drives over the flat terrain.
- Movement model (MVP): arcade driving (forward acceleration, reverse, turn with yaw, friction/drag).
- Future: optional more realistic physics, drifting, suspension visuals.
- States: Idle, NavigatingEmpty, NavigatingWithPassenger, Delivering, LowBattery (if energy system added), Disabled (collision penalty / time penalty).

## 7. Passengers
- Spawn logic: Weighted by block type (e.g., more in Commercial during day, Residential at start/end cycles if day/night added later).
- Each passenger has:
  - Spawn position (curb / sidewalk node).
  - Destination (another block or specific POI).
  - Reward value (base + distance multiplier + speed efficiency bonus).
  - Patience timer (optional stretch goal – leaves if not picked up in time).
- Visual: Placeholder capsule / billboard sprite initially.

## 8. Destinations
- Represented by a zone (circular or rectangular trigger).
- Must come to near‑stop inside zone to complete drop‑off.
- Show arrival UI and score increment.

## 9. Scoring & Progression
Base Score = DistanceFactor + PassengerBase + EfficiencyBonus − Penalties
- DistanceFactor: proportional to path length (encourages longer but riskier hauls).
- PassengerBase: flat value (e.g., 50 points).
- EfficiencyBonus: time or route optimality (optional early on).
- Penalties:
  - Collision: −X per impact (or time penalty instead).
  - Wrong-Way / Off-Road (if implemented): gradual drain.
Session End Conditions (choose one for MVP):
- Fixed time limit (e.g., 5 or 10 minutes) OR
- Fixed number of passengers delivered OR
- Energy / battery depletion (future system).

## 10. HUD / UI (MVP)
- Mini-map or simple directional arrow to next objective.
- Passenger count delivered.
- Current fare or next destination ID.
- Timer (if time-limited mode).
- Score total.

## 11. Controls (Example – Desktop)
- W / Up Arrow: Accelerate
- S / Down Arrow: Reverse / Brake
- A / D or Left / Right: Steer
- Space: Handbrake (optional later)
- R: Reset vehicle upright / to nearest road node (debug / QoL)

Gamepad (future): Left stick steer, Right trigger accelerate, Left trigger brake.

## 12. Physics & Movement Simplifications (MVP)
- No wheel colliders necessary initially; use a simplified rigidbody with forward force.
- Cap max speed.
- Basic turning interpolation; reduce steering at higher speed.
- Friction emulation via drag & linear damping.

## 13. Collision & Penalties
- Collisions with buildings/props: speed reduction + optional penalty.
- Gentle curb contact: no penalty.
- Add simple cooldown to avoid stacking penalties.

## 14. Technical Constraints / Implementation Notes
- Rendering: Single flat ground mesh; instanced buildings for performance.
- Deterministic City: Use a seed (store in session) so debugging coordinates is repeatable.
- Data Structures:
  - Graph of road nodes (intersections) + edges (road segments) for pathfinding.
  - Passenger queue manager controlling active spawn count.
- Pathfinding: A* (later). MVP can rely on player free navigation with only direction arrow.
- Modular Config: Create a `config/gameConfig.ts` to centralize tweakable constants.

## 15. Audio (Future)
- Engine hum loop
- Pickup chime
- Drop-off success jingle
- Collision thud

## 16. Stretch / Future Ideas
- Dynamic traffic (AI cars)
- Day/night cycle affecting spawn weights
- Weather (reduced traction)
- Multi-passenger chain fares
- Power-ups: speed boost, fare multiplier, auto‑route
- Leaderboards (daily seed challenge)

## 17. Definition of Done (MVP Slice)
A player can start a session, see a generated (now fixed) city, drive the RoboTaxi, pick up a passenger, deliver them to a destination, and receive an updated score before the session ends under a chosen end condition.

## 18. Open Questions
- Will we store session stats persistently?
- Do we allow mid-session re‑routing suggestions?
- Are passengers unique (names / traits) or generic?

---
This lightweight GDD can expand as mechanics mature. Next step: implement city generation module + basic pickup/drop-off triggers.
