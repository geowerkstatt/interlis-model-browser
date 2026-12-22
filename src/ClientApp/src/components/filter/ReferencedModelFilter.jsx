import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { byCount, increase } from "./counts";
import { FilterOptions } from "./FilterOptions";
import { FilterSection } from "./FilterSection";
import { referencedModelsOf } from "./ResultFilter";

const shortListLength = 5;
const searchTexts = { label: "find-referenced-model", noHits: "no-referenced-model-found" };

/** The names of the models that the models of the result reference, the most frequent first. */
function referencedModelNames(models) {
  const counts = new Map();
  models.flatMap(referencedModelsOf).forEach((name) => increase(counts, name));
  return byCount(counts);
}

/**
 * The group of the filter for the referenced models: their names, the most frequent ones of the whole result first, so
 * the list keeps its order while the filter changes. It keeps a selected name that the result lacks, and is left out
 * when there is none to offer.
 *
 * `counts` maps names to the number of models under the other filters; onChange gets the selected names.
 */
export function ReferencedModelFilter({ models, selected, counts, open, onToggle, onChange }) {
  const { t } = useTranslation("common");
  const names = useMemo(() => referencedModelNames(models), [models]);
  const options = useMemo(
    () =>
      [...new Set([...names, ...selected])].map((name) => ({ value: name, label: name, count: counts.get(name) ?? 0 })),
    [names, selected, counts],
  );

  if (options.length === 0) {
    return null;
  }
  return (
    <FilterSection
      id="filter-referencedModels"
      title={t("referenced-models")}
      selectedCount={selected.length}
      open={open}
      onToggle={onToggle}
    >
      <FilterOptions
        options={options}
        selected={selected}
        limit={shortListLength}
        searchTexts={searchTexts}
        onChange={onChange}
      />
    </FilterSection>
  );
}
