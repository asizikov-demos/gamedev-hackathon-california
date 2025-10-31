import { PathStateNode } from '../state/gameState';

export interface GridParams { size: number; spacing: number; originOffset: number; }

interface Node { r: number; c: number; f: number; g: number; h: number; parent?: Node; }

function heuristic(a: Node, b: Node) { return Math.abs(a.r - b.r) + Math.abs(a.c - b.c); }

export function aStarGrid(start: { r: number; c: number }, goal: { r: number; c: number }, params: GridParams): PathStateNode[] {
  if (start.r === goal.r && start.c === goal.c) return [];
  const open: Node[] = [];
  const closed = new Set<string>();
  const key = (r: number, c: number) => r + ':' + c;
  const pushOpen = (n: Node) => { open.push(n); };
  pushOpen({ r: start.r, c: start.c, f: 0, g: 0, h: 0 });
  while (open.length) {
    open.sort((a,b)=>a.f-b.f);
    const current = open.shift()!;
    if (current.r === goal.r && current.c === goal.c) {
      const path: Node[] = [];
      let cur: Node | undefined = current;
      while (cur) { path.push(cur); cur = cur.parent; }
      path.reverse();
      return path.map(n => gridToWorld(n.r, n.c, params));
    }
    closed.add(key(current.r,current.c));
    const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
    for (const [dr,dc] of dirs) {
      const nr = current.r + dr; const nc = current.c + dc;
      if (nr<0||nc<0||nr>params.size||nc>params.size) continue; // intersections boundaries
      const k = key(nr,nc);
      if (closed.has(k)) continue;
      const g = current.g + 1;
      let node = open.find(o=>o.r===nr&&o.c===nc);
      if (!node) {
        node = { r: nr, c: nc, g, h: heuristic({r:nr,c:nc,f:0,g:0,h:0}, {r:goal.r,c:goal.c,f:0,g:0,h:0}), f:0, parent: current };
        node.f = node.g + node.h;
        open.push(node);
      } else if (g < node.g) {
        node.g = g; node.parent = current; node.f = node.g + node.h;
      }
    }
  }
  return [];
}

export function worldToGrid(x: number, z: number, params: GridParams) {
  const relX = x - params.originOffset;
  const relZ = z - params.originOffset;
  const step = params.spacing;
  return { c: Math.round(relX / step), r: Math.round(relZ / step) };
}

export function gridToWorld(r: number, c: number, params: GridParams): PathStateNode {
  const step = params.spacing;
  return { x: params.originOffset + c * step, z: params.originOffset + r * step };
}
