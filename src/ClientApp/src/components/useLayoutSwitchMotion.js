import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTheme } from "@mui/material/styles";

const reducedMotion = "(prefers-reduced-motion: reduce)";

/**
 * Animates the switch between the two layouts of a page that keeps one element, the field, on screen in both: the
 * content that leaves fades out where it was, the field moves and resizes from where it is to its new place, and the
 * content that comes fades in where it lands. theme.motion holds the timing (fadeOut, move, fadeIn).
 *
 * `layout` names the layout shown now. `elements` holds refs: `field` is the element that moves; `parts` names the
 * elements only the shown layout has. Everything else, such as the app bar and the footer, stays as it is.
 *
 * The field moves with a transform but resizes through its width and max-width, so its contents are laid out at every
 * width instead of being stretched. Its width must therefore be 100%, limited by its max-width, and it must keep its
 * center when its width changes.
 *
 * Returns `prepare` for the event handler that switches the layout, to be called before the switch in the same event:
 * it notes where everything is. A switch without it, such as the first render or the back button, shows the new layout
 * at once, as does every switch for readers who ask for reduced motion. A switch during a running one starts from where
 * things are.
 */
export function useLayoutSwitchMotion(layout, elements) {
  const { motion } = useTheme();
  const [animator] = useState(createLayoutSwitch);
  const shownLayout = useRef(layout);

  useLayoutEffect(() => {
    if (shownLayout.current !== layout) {
      shownLayout.current = layout;
      animator.switchTo(currentElements(elements), motion);
    }
  });
  useEffect(() => () => animator.stop(), [animator]);

  return () => animator.prepare(currentElements(elements));
}

function currentElements({ field, parts }) {
  return {
    field: field.current,
    parts: Object.entries(parts)
      .filter(([, part]) => part.current)
      .map(([name, part]) => ({ name, element: part.current })),
  };
}

/**
 * The switch itself, outside React. Leaving content is gone from the page as soon as React shows the new layout, so it
 * fades out as a picture: a copy in a layer behind the page, fixed where the original was on screen, hidden from
 * assistive technology and out of reach of pointer and keyboard.
 */
function createLayoutSwitch() {
  let noted = null;
  let layer = null;
  const pictures = new Set();
  const animations = new Set();

  // React shows the new layout before the event that called prepare ends. A note that no switch took by then goes, so
  // a later switch the user did not start, such as the back button, never animates.
  function prepare({ field, parts }) {
    if (!field || matchMedia(reducedMotion).matches) {
      noted = null;
      return;
    }
    const note = { field: field.getBoundingClientRect(), pictures: parts.map(picture) };
    noted = note;
    setTimeout(() => {
      if (noted === note) {
        noted = null;
      }
    });
  }

  function switchTo({ field, parts }, motion) {
    const start = noted;
    noted = null;
    animations.forEach((animation) => animation.cancel());
    if (!start || !field) {
      stop();
      return;
    }
    move(field, start.field, motion.move);
    parts.forEach(({ name, element }) => fadeIn(element, takeOverOpacity(name), motion.fadeIn));
    start.pictures.forEach((leaving) => fadeOut(leaving, motion.fadeOut));
  }

  function stop() {
    noted = null;
    animations.forEach((animation) => animation.cancel());
    pictures.forEach(discard);
  }

  // The center offset and the top offset move the field; width and max-width resize it around its center. Both start
  // at the old width, so the field starts as wide as it was even where the new layout narrows its container, such as
  // the results page, which keeps room for a scrollbar.
  function move(field, from, timing) {
    const to = field.getBoundingClientRect();
    const offsetX = from.left + from.width / 2 - (to.left + to.width / 2);
    const offsetY = from.top - to.top;
    const keyframes = [
      { transform: `translate(${offsetX}px, ${offsetY}px)`, width: `${from.width}px`, maxWidth: `${from.width}px` },
      { transform: "none", width: "100%", maxWidth: finalMaxWidth(field, to) },
    ];
    track(field.animate(keyframes, timing));
  }

  function fadeIn(element, fromOpacity, timing) {
    track(element.animate([{ opacity: fromOpacity }, { opacity: 1 }], { ...timing, fill: "backwards" }));
  }

  function fadeOut(leaving, timing) {
    pictureLayer().append(leaving.element);
    leaving.animation = leaving.element.animate([{ opacity: leaving.opacity }, { opacity: 0 }], {
      ...timing,
      fill: "forwards",
    });
    leaving.animation.onfinish = () => discard(leaving);
    pictures.add(leaving);
  }

  // A part that comes back while its picture still fades out continues from the picture's opacity.
  function takeOverOpacity(name) {
    const leaving = [...pictures].find((candidate) => candidate.name === name);
    if (!leaving) {
      return 0;
    }
    const opacity = Number(getComputedStyle(leaving.element).opacity);
    discard(leaving);
    return opacity;
  }

  function discard(leaving) {
    leaving.animation?.cancel();
    leaving.element.remove();
    pictures.delete(leaving);
    if (pictures.size === 0 && layer) {
      layer.remove();
      layer = null;
    }
  }

  function track(animation) {
    animations.add(animation);
    const forget = () => animations.delete(animation);
    animation.onfinish = forget;
    animation.oncancel = forget;
  }

  function pictureLayer() {
    if (!layer) {
      layer = document.createElement("div");
      layer.inert = true;
      layer.setAttribute("aria-hidden", "true");
      // Behind the page, which shows it wherever its own background is transparent; it never makes the page scroll.
      Object.assign(layer.style, {
        position: "fixed",
        inset: "0",
        zIndex: "-1",
        overflow: "hidden",
        pointerEvents: "none",
      });
      document.body.append(layer);
    }
    return layer;
  }

  return { prepare, switchTo, stop };
}

/**
 * The max-width the field's motion ends at. A percentage stays one, since the container may still change while the
 * field moves, for example when arriving results add a scrollbar. A length can exceed what a narrow container allows,
 * so the motion ends at the width the field takes, and spreads the change over its whole time.
 */
function finalMaxWidth(field, rect) {
  const maxWidth = getComputedStyle(field).maxWidth;
  return maxWidth.endsWith("%") ? maxWidth : `${rect.width}px`;
}

/** A copy of the element fixed where the element is on screen, at its current opacity, without ids to duplicate. */
function picture({ name, element }) {
  const rect = element.getBoundingClientRect();
  const opacity = getComputedStyle(element).opacity;
  const copy = element.cloneNode(true);
  [copy, ...copy.querySelectorAll("[id]")].forEach((node) => node.removeAttribute("id"));
  Object.assign(copy.style, {
    position: "absolute",
    inset: "auto",
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    margin: "0",
    opacity,
  });
  return { name, element: copy, opacity: Number(opacity) };
}
