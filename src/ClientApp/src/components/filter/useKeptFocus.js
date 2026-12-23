import { flushSync } from "react-dom";

const canTakeFocus = (control) => control.isConnected && !control.disabled;

/**
 * Keeps the keyboard focus within `container`, a ref, through changes that take the focused control away or disable it,
 * as unticking an option without models does; the next Tab would otherwise start at the top of the page. The focus goes
 * to the nearest checkbox of the same section, or else to the nearest control.
 *
 * Returns a function that makes a change, given as a callback, and then looks after the focus. Call it from event
 * handlers only.
 */
export function useKeptFocus(container) {
  return (change) => {
    const focused = document.activeElement;
    const section = focused?.closest("section");
    const controls = [...container.current.querySelectorAll("input:enabled, button:enabled")];
    const index = controls.indexOf(focused);

    flushSync(change);

    if (index === -1 || canTakeFocus(focused)) {
      return;
    }
    const isSibling = (control) => control.type === "checkbox" && section?.contains(control);
    const distanceTo = (control) =>
      Math.abs(controls.indexOf(control) - index) + (isSibling(control) ? 0 : controls.length);
    controls
      .filter(canTakeFocus)
      .sort((a, b) => distanceTo(a) - distanceTo(b))[0]
      ?.focus();
  };
}
