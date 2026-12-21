import { Box, Paper, Typography } from "@mui/material";
import interlisLogo from "../img/interlis-logo.svg";
import { HomeLink } from "./HomeLink";

// Below this window width "INTERLIS" no longer fits beside the app bar actions in German, their widest language.
const narrowestWindowForName = "@media (max-width: 371.95px)";

// Out of sight but still read by screen readers, so they always announce the whole name.
const visuallyHidden = {
  position: "absolute",
  width: "1px",
  height: "1px",
  margin: "-1px",
  padding: 0,
  border: 0,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
};

const homeLinkLayout = {
  display: "flex",
  alignItems: "center",
  gap: { xs: 2, sm: 3 },
  minWidth: 0,
  color: "inherit",
  textDecoration: "none",
};

/**
 * The logo and "INTERLIS Model Browser", a link to the landing page. Phones show "INTERLIS" only, and the narrowest
 * windows the logo alone, so the app bar actions keep their room.
 */
export function AppName() {
  return (
    <HomeLink sx={homeLinkLayout}>
      <Paper
        elevation={1}
        sx={{ display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, width: 32, height: 32 }}
      >
        <img src={interlisLogo} alt="" width={20} height={19} />
      </Paper>
      <Typography variant="h6" component="div" noWrap sx={{ [narrowestWindowForName]: visuallyHidden }}>
        INTERLIS
        <Box
          component="span"
          sx={(theme) => ({ fontWeight: "fontWeightRegular", [theme.breakpoints.down("sm")]: visuallyHidden })}
        >
          {" Model Browser"}
        </Box>
      </Typography>
    </HomeLink>
  );
}
