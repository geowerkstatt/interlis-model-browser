import { Box, Container } from "@mui/material";
import { AppHeader } from "./AppHeader";
import { AppFooter } from "./AppFooter";

/**
 * The frame of every page: the app bar, the page content in the 1200 px page container (1152 px of content between
 * the gutters), and the footer, which a short page pushes to the bottom of the window.
 */
export function Layout({ children }) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100dvh" }}>
      <AppHeader />
      <Container component="main" sx={{ flexGrow: 1 }}>
        {children}
      </Container>
      <AppFooter />
    </Box>
  );
}
