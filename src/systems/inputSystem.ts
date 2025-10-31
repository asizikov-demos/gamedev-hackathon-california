import { gameState, updatePlayer } from '../state/gameState';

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

export function inputSystem() {
  const throttle = Number(pressed['throttle']) - Number(pressed['reverse']);
  const steer = Number(pressed['right']) - Number(pressed['left']);
  const handbrake = !!pressed['handbrake'];
  const c = gameState.player.controls;
  if (c.throttle !== throttle || c.steer !== steer || c.handbrake !== handbrake) {
    updatePlayer({ controls: { throttle, steer, handbrake } });
  }
}
