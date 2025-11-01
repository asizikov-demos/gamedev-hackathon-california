import { PlayerState } from '../state/gameState';

const keyMap: Record<string, 'throttle' | 'reverse' | 'left' | 'right' | 'handbrake'> = {
  w: 'throttle', ArrowUp: 'throttle',
  s: 'reverse', ArrowDown: 'reverse',
  a: 'left', ArrowLeft: 'left',
  d: 'right', ArrowRight: 'right',
  ' ': 'handbrake'
};

const pressed: Record<string, boolean> = {};

export function initInput() {
  const handler = (e: KeyboardEvent) => {
    const action = keyMap[e.key];
    if (action) {
      pressed[action] = e.type === 'keydown';
      e.preventDefault();
    }
  };
  window.addEventListener('keydown', handler);
  window.addEventListener('keyup', handler);
  return () => {
    window.removeEventListener('keydown', handler);
    window.removeEventListener('keyup', handler);
  };
}

// Pure function: reads input state, returns updated player (or same if no change)
export function inputSystem(player: PlayerState): PlayerState {
  const throttle = (pressed['throttle'] ? 1 : 0) - (pressed['reverse'] ? 1 : 0);
  const steer = (pressed['right'] ? 1 : 0) - (pressed['left'] ? 1 : 0);
  const handbrake = !!pressed['handbrake'];
  const c = player.controls;
  if (c.throttle !== throttle || c.steer !== steer || c.handbrake !== handbrake) {
    return {
      ...player,
      controls: { throttle, steer, handbrake }
    };
  }
  return player;
}
