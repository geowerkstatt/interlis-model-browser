import { flushSync } from "react-dom";

const controlsIn = (element) => [...element.querySelectorAll("input:enabled, button:enabled")];
const canTakeFocus = (control) => control.isConnected && !control.disabled;

/** Of the controls that can still take the focus, the one closest to `index`; of two at the same distance, the first. */
function nearestTo(controls, index) {
  const distanceTo = (control) => Math.abs(controls.indexOf(control) - index);
  return controls.filter(canTakeFocus).sort((a, b) => distanceTo(a) - distanceTo(b))[0];
}

/**
 * Keeps the keyboard focus within `container`, a ref, through changes that take the focused control away or disable it,
 * as unticking an option without models does. The page would otherwise lose the focus, and the next Tab would start at
 * the top. The focus goes to the nearest checkbox of the same section, or else to the nearest control.
 *
 * Returns a function that makes a change, given as a callback, and then looks after the focus. Call it from event
 * handlers only.
 */
export function useKeptFocus(container) {
  return (change) => {
    const focused = document.activeElement;
    const controls = controlsIn(container.current);
    const section = focused?.closest("section");
    const siblings = controls.filter((control) => control.type === "checkbox" && section?.contains(control));

    flushSync(change);

    if (controls.includes(focused) && !canTakeFocus(focused)) {
      (nearestTo(siblings, siblings.indexOf(focused)) ?? nearestTo(controls, controls.indexOf(focused)))?.focus();
    }
  };
}
