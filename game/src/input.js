// Keyboard + mouse input for Emberkeeper's Vale. One object, read fresh each
// tick by the fixed-step loop; the autopilot in shots.js writes the same shape.
export function createInput() {
  const keys = new Set();
  const input = {
    mx: 0, my: 0,
    interact: false, attack: false, craft: null,
    enterPressed: false,
    keys,
  };

  function recompute() {
    let mx = 0;
    let my = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
    input.mx = mx;
    input.my = my;
  }

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    recompute();
    if (e.code === 'KeyE') input.interact = true;
    if (e.code === 'Space') input.attack = true;
    if (e.code === 'Enter') input.enterPressed = true;
    if (['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].includes(e.code)) {
      input.craft = e.code.slice(-1);
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
    recompute();
  }

  function onMouseDown(e) {
    if (e.button === 0) input.attack = true;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousedown', onMouseDown);

  /** Edge-triggered flags are consumed after each tick. */
  input.consumeEdges = () => {
    const out = { interact: input.interact, attack: input.attack, craft: input.craft, enterPressed: input.enterPressed };
    input.interact = false;
    input.attack = false;
    input.craft = null;
    input.enterPressed = false;
    return out;
  };

  return input;
}
