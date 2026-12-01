// Ember Breaker — input state.
// Keyboard and mouse share one input object, read once per fixed step, so a
// control answers in the same frame it is pressed. Edge-triggered actions
// (launch, pause, restart) are queued and consumed exactly once per step.

// Plain state object; the browser bindings live in main.js.
export function createInput() {
  return {
    left: false,
    right: false,
    // Mouse position in canvas pixels, or null when the mouse never moved.
    mouseX: null,
    mouseActive: false,
    // One-shot actions, set by the bindings, cleared by stepWorld.
    launchQueued: false,
    pauseQueued: false,
    restartQueued: false,
    clickQueued: false,
    // Scripted play (screenshots and the determinism check): the paddle
    // follows the lowest ball instead of reading keys or mouse.
    auto: false,
  };
}

// Map a keyboard code to the action it means, or null.
export function keyAction(code) {
  switch (code) {
    case 'ArrowLeft':
    case 'KeyA':
      return 'left';
    case 'ArrowRight':
    case 'KeyD':
      return 'right';
    case 'Space':
    case 'Enter':
      return 'launch';
    case 'KeyP':
    case 'Escape':
      return 'pause';
    case 'KeyR':
      return 'restart';
    default:
      return null;
  }
}
