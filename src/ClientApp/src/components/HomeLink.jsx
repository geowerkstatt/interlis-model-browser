import { createContext, useContext, useLayoutEffect, useRef } from "react";
import { useHref, useLinkClickHandler, useSearchParams } from "react-router";
import { Box } from "@mui/material";
import { startSearch } from "./SearchParams";

// A ref to the handler of the page that shows, which the home link in the app bar calls.
const PageHandlerContext = createContext(null);

/** Connects the home link in the app bar with the page below it. It wraps both. */
export function HomeLinkProvider({ children }) {
  const pageHandler = useRef(null);
  return <PageHandlerContext value={pageHandler}>{children}</PageHandlerContext>;
}

function usePageHandler() {
  const pageHandler = useContext(PageHandlerContext);
  if (!pageHandler) {
    throw new Error("HomeLink and useOnHomeLink need a HomeLinkProvider above them.");
  }
  return pageHandler;
}

/**
 * Calls `handler` when the home link is followed while the calling page shows, in the same event, so the page still
 * shows what it showed before the landing page replaces it.
 */
export function useOnHomeLink(handler) {
  const pageHandler = usePageHandler();
  useLayoutEffect(() => {
    pageHandler.current = handler;
    return () => {
      pageHandler.current = null;
    };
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
  const pageHandler = usePageHandler();

  const onClick = (event) => {
    navigate(event);
    // The navigation renders after this handler, so the page handler still sees the page as it is.
    if (event.defaultPrevented) {
      pageHandler.current?.();
    }
  };

  return (
    <Box component="a" href={href} onClick={onClick} sx={sx}>
      {children}
    </Box>
  );
}
