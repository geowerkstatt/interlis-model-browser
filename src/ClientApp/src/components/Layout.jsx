import { useRef } from "react";
import { Box, Container } from "@mui/material";
import { AppHeader } from "./AppHeader";
import { AppFooter } from "./AppFooter";
import { FooterContext } from "./FooterContext";

/**
 * The frame of every page: the app bar, the page content in the 1200 px page container (1152 px of content between
 * the gutters), and the footer, which a short page pushes to the bottom of the window.
 *
 * The main landmark spans the window width and is the containing block of absolutely positioned page backgrounds, such
 * as the home page's survey grid, which reach past the page container. It isolates them, so a background placed
 * behind the content (z-index -1) stays above the page color.
 *
 * Pages reach the footer through FooterContext.
 */
export function Layout({ children }) {
  const footer = useRef(null);
  return (
    <FooterContext value={footer}>
      <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100dvh" }}>
        <AppHeader />
        <Box
          component="main"
          sx={{ flexGrow: 1, display: "flex", flexDirection: "column", position: "relative", isolation: "isolate" }}
        >
          <Container sx={{ flexGrow: 1, display: "flex", flexDirection: "column" }}>{children}</Container>
        </Box>
        <AppFooter ref={footer} />
      </Box>
    </FooterContext>
  );
}
