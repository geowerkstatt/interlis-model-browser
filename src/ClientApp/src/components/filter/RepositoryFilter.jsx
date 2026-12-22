import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { FilterOptions } from "./FilterOptions";
import { FilterSection } from "./FilterSection";
import { byRepositoryOrder, describeRepository, repositoriesByName } from "./repositories";

const shortListLength = 8;
const searchTexts = { label: "find-repository", noHits: "no-repository-found" };

/**
 * The group of the filter for the repositories: a flat list of their short names with their addresses, in the order
 * Confederation, KGK-CGC, cantons alphabetically, then the other repositories (repositories.js). It offers the
 * repositories of the result and keeps a selected one that the result lacks.
 *
 * `counts` maps repository names to the number of models under the other filters; onChange gets the selected names.
 */
export function RepositoryFilter({ models, repositoryTree, selected, counts, open, onToggle, onChange }) {
  const { t, i18n } = useTranslation("common");
  const options = useMemo(() => {
    const repositories = repositoriesByName(repositoryTree);
    return [...new Set([...models.map((model) => model.repositoryName), ...selected])]
      .map((name) => {
        const { label, address, rank } = describeRepository(name, repositories.get(name), t);
        return { value: name, label, detail: address, rank, count: counts.get(name) ?? 0 };
      })
      .sort(byRepositoryOrder(i18n.language));
  }, [models, repositoryTree, selected, counts, t, i18n.language]);

  return (
    <FilterSection
      id="filter-repositories"
      title={t("model-repositories")}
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
