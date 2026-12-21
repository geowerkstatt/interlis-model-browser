import { useEffect, useRef, useState } from "react";
import { Box } from "@mui/material";

// On the results page the field rests 32 px below the app bar and 24 px above the results, as designed. The band's gap
// around the field is part of that space, so the field stays where it is when the band starts to stick.
const restSpaceAbove = 32;
const restSpaceBelow = 24;

const bandLayout = { display: "flex", flexDirection: "column", alignSelf: "stretch" };

const restMarkerLayout = ({ stickySearch: { gap } }) => ({
  height: { xs: `${restSpaceAbove - gap.xs}px`, sm: `${restSpaceAbove - gap.sm}px` },
});

const stickyBandLayout = (theme) => {
  const { gap, media } = theme.stickySearch;
  return {
    py: { xs: `${gap.xs}px`, sm: `${gap.sm}px` },
    mb: { xs: `${restSpaceBelow - gap.xs}px`, sm: `${restSpaceBelow - gap.sm}px` },
    [media]: {
      position: "sticky",
      top: 0,
      zIndex: theme.zIndex.appBar,
      // The page color across the whole window and a line along the lower edge. A border image may reach outside the
      // band without widening the page or clipping the field and its shadow.
      "&[data-stuck]": {
        borderImage: `linear-gradient(to top, ${theme.palette.border.default} 1px, ${theme.palette.background.default} 1px) fill 0 / 0 / 0 100vmax 1px`,
      },
    },
  };
};

/**
 * The band around the search field. With `sticky`, on the results page, it sticks to the top of windows tall enough
 * for it (theme.stickySearch) while the results scroll on under it, and covers them as long as they are under it.
 * Without `sticky` it only lays out the field. It stays mounted on both pages, so React keeps the same field inside it.
 */
export function SearchBand({ sticky, children }) {
  const restMarker = useRef(null);
  const isStuck = useIsAboveWindow(restMarker, sticky);

  return (
    <>
      {/* The space above the band. Once it has left the window, the band is stuck and results are under it. */}
      <Box ref={restMarker} sx={sticky ? restMarkerLayout : undefined} />
      <Box
        data-sticky-search={sticky || undefined}
        data-stuck={isStuck || undefined}
        sx={[bandLayout, sticky && stickyBandLayout]}
      >
        {children}
      </Box>
    </>
  );
}

/**
 * Whether the element has scrolled out of the window over its top edge, as long as `watch` is true. The window is the
 * document's own viewport, which in an embedded page is the iframe rather than the page around it.
 */
function useIsAboveWindow(ref, watch) {
  const [isAbove, setIsAbove] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!watch || !element) {
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setIsAbove(!entry.isIntersecting && entry.boundingClientRect.bottom <= (entry.rootBounds?.top ?? 0)),
      { root: document },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      // Watching again starts from the element's place at that time, never from where it was when watching stopped.
      setIsAbove(false);
    };
  }, [ref, watch]);

  return watch && isAbove;
}
