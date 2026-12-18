import { Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";

/** The heading and lead text of the home page. */
export function HomeIntro({ ref }) {
  const { t } = useTranslation("common");
  return (
    <Stack ref={ref} spacing={4} sx={{ alignItems: "center", textAlign: "center" }}>
      <Typography variant="h1">{t("home-title")}</Typography>
      <Typography variant="subtitle1" component="p" sx={{ maxWidth: 600, color: "text.secondary" }}>
        {t("home-lead")}
      </Typography>
    </Stack>
  );
}
