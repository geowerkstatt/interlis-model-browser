/**
 * The models of the repository tree, each with its repository as `modelRepository` ("title [name]", for the table)
 * and as `repositoryLabel` ("title · host", for the result cards; only the host when the repository has no title).
 */
export const getAllModels = (repositoryNode) => {
  const modelRepository = repositoryNode.title + " [" + repositoryNode.name + "]";
  const repositoryLabel = [repositoryNode.title, new URL(repositoryNode.uri).hostname].filter(Boolean).join(" · ");

  return [
    ...(repositoryNode.models?.map((m) => {
      m.modelRepository = modelRepository;
      m.repositoryLabel = repositoryLabel;
      return m;
    }) ?? []),
    ...repositoryNode.subsidiarySites.flatMap((r) => getAllModels(r)),
  ];
};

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
