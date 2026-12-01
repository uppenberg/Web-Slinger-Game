function resetJoystick(state, joystickKnob, keys) {
  state.pointerId = null;
  joystickKnob.style.transform = "translate(0px,0px)";

  for (const key of ["forward", "back", "left", "right"]) {
    keys[key] = false;
  }
}

function moveJoystick(event, joystick, joystickKnob, keys, isBanned) {
  const rect = joystick.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const limit = Math.max(10, rect.width / 2 - joystickKnob.offsetWidth / 2 - 6);
  let dx = event.clientX - centerX;
  let dy = event.clientY - centerY;
  const length = Math.hypot(dx, dy);

  if (length > limit) {
    dx = (dx / length) * limit;
    dy = (dy / length) * limit;
  }

  joystickKnob.style.transform = `translate(${dx}px,${dy}px)`;
  keys.left = !isBanned() && dx < -18;
  keys.right = !isBanned() && dx > 18;
  keys.forward = !isBanned() && dy < -18;
  keys.back = !isBanned() && dy > 18;
}

function bindActionButton(button, keys, isBanned) {
  const key = button.dataset.key;
  const release = (event) => {
    keys[key] = false;
    button.classList.remove("pressed");
    event?.preventDefault();
  };

  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    if (isBanned()) return;

    button.setPointerCapture(event.pointerId);
    keys[key] = true;
    button.classList.add("pressed");
  });
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
}

export function bindGameControls({
  keys,
  keymap,
  joystick,
  joystickKnob,
  buttons,
  isBanned,
}) {
  const joystickState = { pointerId: null };

  joystick.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    if (isBanned()) return;

    joystickState.pointerId = event.pointerId;
    joystick.setPointerCapture(event.pointerId);
    moveJoystick(event, joystick, joystickKnob, keys, isBanned);
  });
  joystick.addEventListener("pointermove", (event) => {
    if (event.pointerId === joystickState.pointerId) {
      moveJoystick(event, joystick, joystickKnob, keys, isBanned);
    }
  });

  const releaseJoystick = (event) => {
    if (event.pointerId !== joystickState.pointerId) return;

    resetJoystick(joystickState, joystickKnob, keys);
    event.preventDefault();
  };
  joystick.addEventListener("pointerup", releaseJoystick);
  joystick.addEventListener("pointercancel", releaseJoystick);
  joystick.addEventListener("lostpointercapture", releaseJoystick);

  window.addEventListener("keydown", (event) => {
    if (
      event.target instanceof HTMLElement &&
      (event.target.isContentEditable ||
        /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName))
    ) {
      return;
    }

    if (!isBanned() && keymap[event.code]) {
      keys[keymap[event.code]] = true;
      event.preventDefault();
    }
  });
  window.addEventListener("keyup", (event) => {
    if (keymap[event.code]) {
      keys[keymap[event.code]] = false;
      event.preventDefault();
    }
  });
  window.addEventListener("blur", () => {
    for (const key in keys) keys[key] = false;
    resetJoystick(joystickState, joystickKnob, keys);
  });

  buttons.forEach((button) => bindActionButton(button, keys, isBanned));
}
