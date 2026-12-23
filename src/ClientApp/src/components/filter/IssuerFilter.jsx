import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { FilterOptions } from "./FilterOptions";
import { FilterSection } from "./FilterSection";
import { issuerOptionsOf, issuersByDomain, toggleIssuer } from "./issuers";

const searchTexts = { label: "find-issuer", noHits: "no-issuer-found" };

/**
 * The group of the filter for the issuers in two levels (issuers.js): the domains, and below a selected domain its
 * offices, when it has several. None of them selected stands for the whole domain; selecting some narrows the domain to
 * them, and its box then shows as partly checked. The most frequent ones of the whole result come first, so the list
 * keeps its order while the filter changes. It keeps a selected issuer that the result lacks.
 *
 * `counts` maps domains and offices to the number of models under the other filters; onChange gets the selected values.
 */
export function IssuerFilter({ models, selected, counts, open, onToggle, onChange }) {
  const { t } = useTranslation("common");
  const domains = useMemo(() => issuersByDomain(models), [models]);
  const options = useMemo(() => issuerOptionsOf(domains, selected, counts, t), [domains, selected, counts, t]);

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
      <FilterOptions
        options={options}
        selected={selected}
        limit={5}
        searchTexts={searchTexts}
        toggle={toggleIssuer}
        onChange={onChange}
      />
    </FilterSection>
  );
}
