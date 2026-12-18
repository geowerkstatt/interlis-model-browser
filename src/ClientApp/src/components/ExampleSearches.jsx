import { useId } from "react";
import { Chip, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";

/** Model names that show what the search finds. They are names, so every language shows the same ones. */
const examples = ["Bodenbedeckung", "GeometryCHLV95_V2", "NappesSouterraines", "Piani_trasporti_v1_0"];

/** Example searches under the search field on the home page; a click searches for the example. */
export function ExampleSearches({ onSearch, ref }) {
  const { t } = useTranslation("common");
  const labelId = useId();
  return (
    <Stack
      ref={ref}
      role="group"
      aria-labelledby={labelId}
      direction="row"
      spacing={2}
      useFlexGap
      sx={{ flexWrap: "wrap", justifyContent: "center", alignItems: "center" }}
    >
      <Typography id={labelId} variant="caption" sx={{ color: "text.secondary" }}>
        {t("examples")}
      </Typography>
      {examples.map((example) => (
        <Chip key={example} variant="outlined" label={example} onClick={() => onSearch(example)} />
      ))}
    </Stack>
  );
}
