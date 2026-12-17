export const getAllModels = (repositoryNode) => {
  const modelRepository = repositoryNode.title + " [" + repositoryNode.name + "]";

  return [
    ...(repositoryNode.models?.map((m) => {
      m.modelRepository = modelRepository;
      return m;
    }) ?? []),
    ...repositoryNode.subsidiarySites.flatMap((r) => getAllModels(r)),
  ];
};

export const sortRepositoryTree = (sites) => {
  sites.sort((a, b) => a.name.localeCompare(b.name));
  sites.forEach((node) => {
    if (node.subsidiarySites.length > 0) {
      sortRepositoryTree(node.subsidiarySites);
    }
  });
};
