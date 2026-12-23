import { Fragment, useMemo, useRef } from "react";
import { FormGroup } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useStableCallback } from "../useStableCallback";
import { FilterOption } from "./FilterOption";
import { FilterSection } from "./FilterSection";
import {
  describeOffice,
  domainLabel,
  domainOf,
  issuersByDomain,
  issuerTreeOf,
  toggleDomain,
  toggleOffice,
} from "./issuers";

// Without wrapping, a long address cannot widen the list beyond the sidebar.
const listLayout = { flexWrap: "nowrap" };
// The offices of a domain hang on a line below the middle of its box, their boxes in line with its label.
const officesLayout = { ml: 2, pl: 4.5, mb: 2, borderLeft: 2, borderColor: "border.default" };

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
  const list = useRef(null);
  const domains = useMemo(() => issuersByDomain(models), [models]);
  const tree = useMemo(() => issuerTreeOf(domains, selected), [domains, selected]);
  const changeDomain = useStableCallback((domain, isChecked) => onChange(toggleDomain(selected, domain, isChecked)));

  const changeOffice = useStableCallback((office, isChecked) => {
    const changed = toggleOffice(selected, office, isChecked);
    const domain = domainOf(office);
    const staysShown = issuerTreeOf(domains, changed).some(({ shownOffices }) => shownOffices.includes(office));
    // The box of an office that goes away with its tick hands the focus to its domain, or the page would lose it.
    if (!staysShown) {
      [...list.current.querySelectorAll("input")].find((input) => input.value === domain)?.focus();
    }
    onChange(changed);
  });

  if (tree.length === 0) {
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
      <FormGroup ref={list} sx={listLayout}>
        {tree.map(({ domain, isWhole, isPartial, shownOffices }, domainIndex) => {
          const label = domainLabel(domain, t);
          return (
            <Fragment key={domain}>
              <FilterOption
                value={domain}
                label={label}
                count={counts.get(domain) ?? 0}
                isSelected={isWhole}
                isPartial={isPartial}
                onToggle={changeDomain}
              />
              {shownOffices.length > 0 && (
                <FormGroup role="group" aria-label={label} sx={officesLayout}>
                  {shownOffices.map((office, officeIndex) => {
                    const { label: officeLabel, addresses } = describeOffice(office, domains);
                    return (
                      <FilterOption
                        key={office}
                        value={office}
                        label={officeLabel}
                        detail={addresses.join("\n")}
                        detailId={`filter-issuers-${domainIndex}-${officeIndex}-detail`}
                        count={counts.get(office) ?? 0}
                        isSelected={selected.includes(office)}
                        onToggle={changeOffice}
                      />
                    );
                  })}
                </FormGroup>
              )}
            </Fragment>
          );
        })}
      </FormGroup>
    </FilterSection>
  );
}
