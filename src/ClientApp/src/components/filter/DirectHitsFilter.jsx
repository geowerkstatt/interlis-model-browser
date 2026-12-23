import { useId } from "react";
import { Box, FormControlLabel, Switch, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";

const sectionLayout = { py: 3, borderTop: 1, borderColor: "border.default" };
const switchLayout = { mr: 0, alignItems: "flex-start" };
// Its first line centered on the switch, 38 px high.
const labelLayout = { display: "block", py: "9px" };
const descriptionLayout = { display: "block", color: "text.secondary" };

/**
 * The switch that hides the models found only through a model they reference. `count` is the number of these models
 * under the other filters: the switch tells how many it hides or would hide.
 */
export function DirectHitsFilter({ isOn, count, onChange }) {
  const { t } = useTranslation("common");
  const descriptionId = useId();
  return (
    <Box sx={sectionLayout}>
      <FormControlLabel
        sx={switchLayout}
        control={
          <Switch
            checked={isOn}
            onChange={(event) => onChange(event.target.checked)}
            slotProps={{ input: { "aria-label": t("direct-hits-only"), "aria-describedby": descriptionId } }}
          />
        }
        label={
          <Box component="span" sx={labelLayout}>
            <Typography component="span" sx={{ display: "block", fontWeight: "fontWeightMedium" }}>
              {t("direct-hits-only")}
            </Typography>
            <Typography id={descriptionId} component="span" sx={descriptionLayout}>
              {isOn ? t("indirect-hits-hidden", { count }) : t("indirect-hits-to-hide", { count })}
            </Typography>
          </Box>
        }
      />
    </Box>
  );
}
