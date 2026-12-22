/**
 * The models of the repository tree, each with the name of its repository as `repositoryName`, which the filter selects
 * by, and the repository as `repositoryLabel` ("title · host"; only the host when the repository has no title).
 */
export const getAllModels = (repositoryNode) => {
  const repositoryLabel = [repositoryNode.title, new URL(repositoryNode.uri).hostname].filter(Boolean).join(" · ");

  return [
    ...(repositoryNode.models?.map((model) => ({ ...model, repositoryName: repositoryNode.name, repositoryLabel })) ??
      []),
    ...repositoryNode.subsidiarySites.flatMap((r) => getAllModels(r)),
  ];
};

/** Shown in the results for a fact the model does not state, as the filter shows a model without issuer. */
export const noValue = "-";

/** A date as the UI language writes it in Switzerland, with two-digit day and month as in 01.05.2019. */
export const formatDate = (date, language) =>
  new Date(date).toLocaleDateString(`${language}-CH`, { day: "2-digit", month: "2-digit", year: "numeric" });

export const sortRepositoryTree = (sites) => {
  sites.sort((a, b) => a.name.localeCompare(b.name));
  sites.forEach((node) => {
    if (node.subsidiarySites.length > 0) {
      sortRepositoryTree(node.subsidiarySites);
    }
  });
};
