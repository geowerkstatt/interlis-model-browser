import { createContext, useContext, useLayoutEffect, useMemo, useRef } from "react";
import { useHref, useLinkClickHandler, useSearchParams } from "react-router";
import { Box } from "@mui/material";
import { startSearch } from "./SearchParams";

const HomeLinkContext = createContext(null);

/** Connects the home link in the app bar with the page below it. It wraps both. */
export function HomeLinkProvider({ children }) {
  const pageHandler = useRef(null);
  const homeLink = useMemo(
    () => ({
      setPageHandler: (handler) => {
        pageHandler.current = handler;
      },
      follow: () => pageHandler.current?.(),
    }),
    [],
  );
  return <HomeLinkContext value={homeLink}>{children}</HomeLinkContext>;
}

function useHomeLinkContext() {
  const homeLink = useContext(HomeLinkContext);
  if (!homeLink) {
    throw new Error("HomeLink and useOnHomeLink need a HomeLinkProvider above them.");
  }
  return homeLink;
}

/**
 * Calls `handler` when the home link is followed while the calling page shows, in the same event, so the page still
 * shows what it showed before the landing page replaces it.
 */
export function useOnHomeLink(handler) {
  const { setPageHandler } = useHomeLinkContext();
  useLayoutEffect(() => {
    setPageHandler(handler);
    return () => setPageHandler(null);
  });
}

/**
 * A link to the landing page. As a new search does, it keeps the fixed filters of an embedded link and how the results
 * are shown. A click that opens it elsewhere, such as in a new tab, leaves the page alone.
 */
export function HomeLink({ children, sx }) {
  const [searchParams] = useSearchParams();
  const to = { pathname: "/", search: `?${startSearch(searchParams, null)}` };
  const href = useHref(to);
  const navigate = useLinkClickHandler(to);
  const homeLink = useHomeLinkContext();

  const onClick = (event) => {
    navigate(event);
    // The navigation renders after this handler, so the page handler still sees the page as it is.
    if (event.defaultPrevented) {
      homeLink.follow();
    }
  };

  return (
    <Box component="a" href={href} onClick={onClick} sx={sx}>
      {children}
    </Box>
  );
}
