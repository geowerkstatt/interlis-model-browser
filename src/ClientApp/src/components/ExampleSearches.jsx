import { useId } from "react";
import { Box, Button, Chip, Divider, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";

/** Model names that show what the search finds. They are names, so every language shows the same ones. */
const examples = ["Bodenbedeckung", "NappesSouterraines", "Piani_trasporti_v1_0"];

const row = { flexWrap: "wrap", justifyContent: "center", alignItems: "center" };

// From md on, the examples and the button share one row. The divider gets 12 px more on its left, so it sits halfway
// between the last example and the button's text, which keeps its padding for the hover background. In narrower
// windows the button takes a line of its own, without the divider.
const divider = { height: 20, ml: 3, display: { xs: "none", md: "block" } };
const allModelsButton = { display: "flex", justifyContent: "center", flexBasis: { xs: "100%", md: "auto" } };

/**
 * Example searches under the search field on the home page, and a button that lists all models. A click on an example
 * searches for it; the button searches for the empty term, which finds all models.
 */
export function ExampleSearches({ onSearch, ref }) {
  const { t } = useTranslation("common");
  const labelId = useId();
  return (
    <Stack ref={ref} direction="row" spacing={2} useFlexGap sx={row}>
      <Stack role="group" aria-labelledby={labelId} direction="row" spacing={2} useFlexGap sx={row}>
        <Typography id={labelId} variant="caption" sx={{ color: "text.secondary" }}>
          {t("examples")}
        </Typography>
        {examples.map((example) => (
          <Chip key={example} variant="outlined" label={example} onClick={() => onSearch(example)} />
        ))}
      </Stack>
      <Divider orientation="vertical" sx={divider} />
      <Box sx={allModelsButton}>
        <Button onClick={() => onSearch("")}>{t("show-all-models")}</Button>
      </Box>
    </Stack>
  );
}
