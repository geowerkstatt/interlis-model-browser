import { Box, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useVersion } from "../queries";

/**
 * Drops the build metadata from a version: .NET appends "+" and the commit hash to the informational version, which
 * says nothing to the reader.
 */
const withoutBuildMetadata = (version) => version.split("+")[0];

/** The bar at the bottom of every page with the version of the running application. */
export function AppFooter({ ref }) {
  const { data: version } = useVersion();
  const { t } = useTranslation("common");

  return (
    <Box
      ref={ref}
      component="footer"
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "flex-end",
        minHeight: 48,
        px: { xs: 4, sm: 6 },
        bgcolor: "background.paper",
        borderTop: 1,
        borderColor: "border.default",
      }}
    >
      {version && (
        <Typography variant="monoS" sx={{ color: "text.subtle" }}>
          {t("version", { version: withoutBuildMetadata(version) })}
        </Typography>
      )}
    </Box>
  );
}
