import { Fragment, useMemo } from "react";
import { Box } from "@mui/material";
import { useTranslation } from "react-i18next";
import { FilterOption } from "./FilterOption";
import { FilterSection } from "./FilterSection";
import { issuerOptionsOf, issuersByDomain, searchIssuers, toggleDomain, toggleOffice } from "./issuers";
import { isHit } from "./options";
import { OptionSearch, useOptionSearch } from "./OptionSearch";
import { ShortList } from "./ShortList";

const shortListLength = 5;
const searchTexts = { label: "find-issuer", noHits: "no-issuer-found" };

// The offices of a domain hang on a line below the middle of its box, their boxes in line with its label.
const officesLayout = {
  display: "flex",
  flexDirection: "column",
  ml: 2,
  pl: 4.5,
  mb: 2,
  borderLeft: 2,
  borderColor: "border.default",
};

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
      <IssuerOptions options={options} selected={selected} onChange={onChange} />
    </FilterSection>
  );
}

/**
 * The domains with their offices. Both levels show a short list first (ShortList), and one field above them searches
 * the domains and all their offices, selected or not, as soon as one of the lists is longer than that.
 */
function IssuerOptions({ options, selected, onChange }) {
  const search = useOptionSearch();
  const { term } = search;
  const isSearching = term !== "";
  const hits = useMemo(() => (term === "" ? options : searchIssuers(options, term)), [options, term]);
  const isLong = [options, ...options.map(({ offices }) => offices)].some((list) => list.length > shortListLength);
  const changeDomain = (domain, isChecked) => onChange(toggleDomain(selected, domain, isChecked));
  const changeOffice = (office, isChecked) => onChange(toggleOffice(selected, office, isChecked));

  const optionOf = ({ value, label, detail, count, isSelected, isPartial }, onToggle) => (
    <FilterOption
      key={value}
      value={value}
      label={label}
      detail={detail}
      count={count}
      term={term}
      isSelected={isSelected}
      isPartial={isPartial}
      onToggle={onToggle}
    />
  );

  return (
    <>
      {/* A field that holds text stays, also when unticking an issuer leaves only short lists. */}
      {(isLong || search.text !== "") && (
        <OptionSearch search={search} texts={searchTexts} hitCount={isSearching ? hitCountOf(hits, term) : 0} />
      )}
      <ShortList options={hits} limit={shortListLength} showsAll={isSearching} onToggle={changeDomain}>
        {(domain, onToggle) => (
          <Fragment key={domain.value}>
            {optionOf(domain, onToggle)}
            {domain.showsOffices && (
              <Box role="group" aria-label={domain.label} sx={officesLayout}>
                <ShortList
                  options={domain.offices}
                  limit={shortListLength}
                  showsAll={isSearching}
                  onToggle={changeOffice}
                >
                  {optionOf}
                </ShortList>
              </Box>
            )}
          </Fragment>
        )}
      </ShortList>
    </>
  );
}

/** The number of shown domains and offices that the term finds, without the domains that only head their offices. */
const hitCountOf = (domains, term) =>
  domains
    .flatMap((domain) => (domain.showsOffices ? [domain, ...domain.offices] : [domain]))
    .filter((option) => isHit(option, term)).length;
