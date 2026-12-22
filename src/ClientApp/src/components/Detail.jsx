import { Link as RouterLink, useNavigate, useParams, useSearchParams } from "react-router";
import { Box, Button, Card, Chip, CircularProgress, Typography } from "@mui/material";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import MailOutlineRoundedIcon from "@mui/icons-material/MailOutlineRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import { useTranslation } from "react-i18next";
import { useLoadSearchResults, useModel } from "../queries";
import { FileLink } from "./FileLink";
import { readFilters } from "./FilterValues";
import { ModelPreview } from "./ModelPreview";
import { SchemaLanguages } from "./SchemaLanguages";
import { SearchParams, startSearch } from "./SearchParams";
import { formatDate, hostnameOf, noValue } from "./Utils";

const pageLayout = { display: "flex", flexDirection: "column", gap: 6, pt: 6, pb: 16 };
const backLinkLayout = { alignSelf: "flex-start" };
// The spinner as far below the back link as the results page shows it below the search field.
const loadingLayout = { mt: 14, display: "flex", justifyContent: "center" };
// The name with its marks, and the links, which move below the name when both do not fit beside each other.
const headerLayout = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  columnGap: 2,
  rowGap: 4,
};
const titleLayout = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 3, minWidth: 0 };
const linksLayout = { display: "flex", flexWrap: "wrap", gap: 2 };
const catalogueFilesLayout = { flex: "1 1 auto", minWidth: 0, display: "grid", gap: 1, m: 0, p: 0, listStyle: "none" };

/**
 * The detail page of a model. Its query string is the search it was opened from (the result list puts it there), so
 * its way back is that search, with the filters, view and page it had.
 */
export function Detail() {
  const { t } = useTranslation("common");
  const [searchParams] = useSearchParams();
  const { md5, name } = useParams();
  const { data: model, isLoading } = useModel(md5, name);
  const comesFromSearch = searchParams.has(SearchParams.Query);

  return (
    <Box sx={pageLayout}>
      <Button
        component={RouterLink}
        to={{ pathname: "/", search: `?${searchParams}` }}
        startIcon={<ArrowBackRoundedIcon />}
        sx={backLinkLayout}
      >
        {comesFromSearch ? t("back-to-search") : t("to-search")}
      </Button>
      {isLoading && (
        <Box sx={loadingLayout}>
          <CircularProgress aria-label={t("loading-model")} />
        </Box>
      )}
      {!isLoading && !model && (
        <div>
          <Typography component="h1" variant="h4">
            {t("invalid-model-url")}
          </Typography>
          <Typography variant="body2" sx={{ mt: 2, color: "text.secondary" }}>
            {t("invalid-model-url-hint")}
          </Typography>
        </div>
      )}
      {model && (
        <>
          <ModelHeader model={model} />
          <ModelFacts model={model} />
          <ModelPreview fileName={model.file?.split("/").at(-1)} content={model.fileContent?.content} />
        </>
      )}
    </Box>
  );
}

/**
 * The model name as the page heading, with its tags and schema language, and the links to the model's technical contact
 * and further information that it states.
 */
function ModelHeader({ model }) {
  const { t } = useTranslation("common");
  const tags = model.tags?.filter((tag) => tag.length > 0) ?? [];
  const links = [
    { href: model.technicalContact, Icon: MailOutlineRoundedIcon, label: t("technical-contact") },
    { href: model.furtherInformation, Icon: OpenInNewRoundedIcon, label: t("more-information") },
  ].filter((link) => link.href);

  return (
    <Box sx={headerLayout}>
      <Box sx={titleLayout}>
        <Typography component="h1" variant="monoXL" sx={{ overflowWrap: "anywhere" }}>
          {model.name}
        </Typography>
        {tags.map((tag) => (
          <Chip key={tag} label={tag} />
        ))}
        <Chip color="primary" label={SchemaLanguages[model.schemaLanguage]} />
      </Box>
      {links.length > 0 && (
        <Box sx={linksLayout}>
          {links.map(({ href, Icon, label }) => (
            <Button key={label} variant="outlined" href={href} target="_blank" rel="noreferrer" startIcon={<Icon />}>
              {label}
            </Button>
          ))}
        </Box>
      )}
    </Box>
  );
}

/** The facts of a model as a list of terms and values; a fact the model does not state shows as noValue. */
function ModelFacts({ model }) {
  const { t, i18n } = useTranslation("common");
  const facts = [
    [t("title"), model.title],
    [t("model-repository"), model.modelRepository && <Repository repository={model.modelRepository} />],
    [t("latest-version"), model.version],
    [t("issuer"), model.issuer],
    [t("last-updated"), model.publishingDate && formatDate(model.publishingDate, i18n.language)],
    [t("file"), model.file && <FileLink path={model.file} uri={model.uri} />],
    [t("referenced-models"), model.dependsOnModel?.length > 0 && <ReferencedModels names={model.dependsOnModel} />],
    [t("catalogue-files"), model.catalogueFiles?.length > 0 && <CatalogueFiles uris={model.catalogueFiles} />],
  ];

  return (
    <Card component="dl" variant="facts">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value || noValue}</dd>
        </div>
      ))}
    </Card>
  );
}

/** A model repository by its title and host, as the result list names it; by its host alone when it has no title. */
function Repository({ repository }) {
  return (
    <>
      {repository.title && <span>{repository.title}</span>}
      <Typography variant="monoS" sx={{ color: "text.secondary" }}>
        {hostnameOf(repository.uri)}
      </Typography>
    </>
  );
}

/**
 * The models a model references, as chips. A chip opens the model of that name when the search with the page's filters
 * finds exactly one, and searches for the name otherwise.
 */
function ReferencedModels({ names }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const loadSearchResults = useLoadSearchResults();

  const openModelOrSearch = async (modelName) => {
    // Without a match, and when the search fails, the page stays as it is.
    const results = await loadSearchResults(modelName, readFilters(searchParams)).catch(() => null);
    if (!results?.repositoryTree) {
      return;
    }
    const matchingModels = results.models.filter((m) => m.name === modelName);
    if (matchingModels.length === 1) {
      navigate({
        pathname: "/detail/" + matchingModels[0].mD5 + "/" + matchingModels[0].name,
        search: `?${searchParams}`,
      });
    } else {
      navigate({ pathname: "/", search: `?${startSearch(searchParams, modelName)}` });
    }
  };

  return names.map((modelName) => (
    <Chip key={modelName} variant="outlined" label={modelName} onClick={() => openModelOrSearch(modelName)} />
  ));
}

/** The catalogue files of a model, by folder depth and then alphabetically, each a link to the file. */
function CatalogueFiles({ uris }) {
  const sortedUris = [...uris].sort(
    (a, b) =>
      (a.match(/\//g) || []).length - (b.match(/\//g) || []).length ||
      a.localeCompare(b, undefined, { sensitivity: "base" }),
  );
  return (
    <Box component="ul" sx={catalogueFilesLayout}>
      {sortedUris.map((uri) => (
        <li key={uri}>
          <FileLink path={uri} uri={uri} />
        </li>
      ))}
    </Box>
  );
}
