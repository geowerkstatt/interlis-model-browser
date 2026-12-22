import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { FilterOptions } from "./FilterOptions";
import { FilterSection } from "./FilterSection";
import { issuerOf } from "./ResultFilter";

const withoutPrefix = (issuer) => issuer.replace(/^https?:\/\//, "").replace(/^www\./, "");

/** The number of models per issuer in the whole result, which orders the issuers. */
function frequenciesOf(models) {
  const frequencies = new Map();
  models.forEach((model) => frequencies.set(issuerOf(model), (frequencies.get(issuerOf(model)) ?? 0) + 1));
  return frequencies;
}

/**
 * The group of the filter for the issuers, as the models state them. The most frequent issuers of the whole result
 * come first, so the list keeps its order while the filter changes. It keeps a selected issuer that the result lacks.
 *
 * `counts` maps issuers to the number of models under the other filters; onChange gets the selected issuers.
 */
export function IssuerFilter({ models, selected, counts, open, onToggle, onChange }) {
  const { t } = useTranslation("common");
  const frequencies = useMemo(() => frequenciesOf(models), [models]);
  const options = useMemo(
    () =>
      [...new Set([...frequencies.keys(), ...selected])]
        .sort(
          (a, b) =>
            (frequencies.get(b) ?? 0) - (frequencies.get(a) ?? 0) || withoutPrefix(a).localeCompare(withoutPrefix(b)),
        )
        .map((issuer) => ({ value: issuer, label: issuer, count: counts.get(issuer) ?? 0 })),
    [frequencies, selected, counts],
  );

  if (options.length === 0) {
    return null;
  }
  return (
    <FilterSection
      id="filter-issuers"
      title={t("issuer")}
      selectedCount={selected.length}
      open={open}
      onToggle={onToggle}
    >
      <FilterOptions id="filter-issuers" options={options} selected={selected} onChange={onChange} />
    </FilterSection>
  );
}
