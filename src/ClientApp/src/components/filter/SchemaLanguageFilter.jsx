import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { byNewestSchemaLanguage, schemaLanguageLabel } from "../SchemaLanguages";
import { FilterOptions } from "./FilterOptions";
import { FilterSection } from "./FilterSection";
import { optionOf } from "./options";

/**
 * The group of the filter for the schema languages, the newest version first. It keeps a selected schema language
 * that the result lacks, and is left out when there is none to offer.
 *
 * `counts` maps schema languages to the number of models under the other filters; onChange gets the selected ones.
 */
export function SchemaLanguageFilter({ models, selected, counts, open, onToggle, onChange }) {
  const { t } = useTranslation("common");
  const options = useMemo(
    () =>
      [...new Set([...models.map((model) => model.schemaLanguage).filter(Boolean), ...selected])]
        .sort(byNewestSchemaLanguage)
        .map((schemaLanguage) => ({
          ...optionOf(schemaLanguage, selected, counts),
          label: schemaLanguageLabel(schemaLanguage),
        })),
    [models, selected, counts],
  );

  if (options.length === 0) {
    return null;
  }
  return (
    <FilterSection
      id="filter-schemaLanguages"
      title={t("schema-language")}
      selectedCount={selected.length}
      open={open}
      onToggle={onToggle}
    >
      <FilterOptions options={options} selected={selected} onChange={onChange} />
    </FilterSection>
  );
}
