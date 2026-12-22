import { Autocomplete, TextField } from "@mui/material";
import { useTranslation } from "react-i18next";
import { FilterSection } from "./FilterSection";

const sorted = (values) => [...new Set(values)].sort((a, b) => a.localeCompare(b));

/**
 * The group of the filter for the referenced models: a field that picks model names among those the models of the
 * result reference. A selected name that the result lacks stays. onChange gets the selected names.
 */
export function ReferencedModelFilter({ models, selected, open, onToggle, onChange }) {
  const { t } = useTranslation("common");
  return (
    <FilterSection
      id="filter-referencedModels"
      title={t("referenced-models")}
      selectedCount={selected.length}
      open={open}
      onToggle={onToggle}
    >
      <Autocomplete
        multiple
        options={sorted([...models.flatMap((model) => model.dependsOnModel), ...selected])}
        noOptionsText={t("no-depends-on-model")}
        value={selected}
        onChange={(event, referencedModels) => onChange(referencedModels)}
        renderInput={(params) => <TextField {...params} type="text" placeholder={t("model-name")} />}
      />
    </FilterSection>
  );
}
