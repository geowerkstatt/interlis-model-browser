import { useNavigate, useParams, useSearchParams } from "react-router";
import { Box, Button, CircularProgress, Chip, Stack, TextField, Typography } from "@mui/material";
import CloudQueueIcon from "@mui/icons-material/CloudQueue";
import SellIcon from "@mui/icons-material/Sell";
import EditIcon from "@mui/icons-material/Edit";
import InfoIcon from "@mui/icons-material/Info";
import MailIcon from "@mui/icons-material/Mail";
import RestoreIcon from "@mui/icons-material/Restore";
import FlagIcon from "@mui/icons-material/Flag";
import HubIcon from "@mui/icons-material/Hub";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import ArrowBackIosIcon from "@mui/icons-material/ArrowBackIos";
import AutoStoriesIcon from "@mui/icons-material/AutoStories";
import TitleIcon from "@mui/icons-material/Title";
import { SchemaLanguages } from "./SchemaLanguages";
import { useTranslation } from "react-i18next";
import { useLoadSearchResults, useModel } from "../queries";
import { readFilters } from "./FilterValues";
import { SearchParams, startSearch } from "./SearchParams";

/**
 * The detail page of a model. Its query string is the search it was opened from (the result list puts it there), so
 * its way back is that search, with the filters, view and page it had.
 */
export function Detail() {
  const { t } = useTranslation("common");

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { md5, name } = useParams();
  const { data: model, isLoading } = useModel(md5, name);
  const loadSearchResults = useLoadSearchResults();
  const comesFromSearch = searchParams.has(SearchParams.Query);

  const toSearch = () => navigate({ pathname: "/", search: `?${searchParams}` });

  const linkToModelOrSearch = async (modelname) => {
    // Without a match, and when the search fails, the page stays as it is.
    const results = await loadSearchResults(modelname, readFilters(searchParams)).catch(() => null);
    if (results?.repositoryTree) {
      const matchingModels = results.models.filter((m) => m.name === modelname);
      // Link to model if only one matches the referenced model name.
      if (matchingModels.length === 1) {
        navigate({
          pathname: "/detail/" + matchingModels[0].mD5 + "/" + matchingModels[0].name,
          search: `?${searchParams}`,
        });
      } else {
        navigate({ pathname: "/", search: `?${startSearch(searchParams, modelname)}` });
      }
    }
  };

  return (
    <Box sx={{ mt: 10 }}>
      <Button variant="outlined" onClick={toSearch} startIcon={<ArrowBackIosIcon />}>
        {comesFromSearch ? t("back-to-search") : t("to-search")}
      </Button>
      {isLoading && (
        <Box sx={{ mt: 10 }}>
          <CircularProgress />
        </Box>
      )}
      {!model && !isLoading && (
        <Typography variant="h6" sx={{ mt: 5 }}>
          {t("invalid-model-url")}
        </Typography>
      )}
      {model && (
        <>
          <Stack direction="row" sx={{ alignItems: "flex-end", flexWrap: "wrap", color: "text.secondary" }}>
            <Typography variant="h4" sx={{ mt: 5 }}>
              {model?.name}
            </Typography>
            <Box>{model.tags && model.tags.map((tag) => <Chip key={tag} sx={{ margin: 1 }} label={tag} />)}</Box>
          </Stack>
          <Stack direction="column" sx={{ alignItems: "flex-start", color: "text.secondary" }}>
            {!!model.title && (
              <Box sx={{ ml: 1, mt: 1 }}>
                <TitleIcon sx={{ marginBottom: -0.5, marginRight: 0.5 }} />
                {t("title")}: {model.title}
              </Box>
            )}
            <Box sx={{ ml: 1, mt: 1 }}>
              <SellIcon sx={{ marginBottom: -0.5, marginRight: 0.5 }} />
              {t("schema-language")}: {SchemaLanguages[model.schemaLanguage]}
            </Box>
            <Box sx={{ ml: 1, mt: 1 }}>
              <CloudQueueIcon sx={{ marginBottom: -0.5, marginRight: 0.5 }} />
              {t("model-repository")}: {model.modelRepository.title + " [" + model.modelRepository.name + "]"}
            </Box>
            <Box sx={{ ml: 1, mt: 1 }}>
              <FlagIcon sx={{ marginBottom: -0.5, marginRight: 0.5 }} />
              {t("latest-version")}: {model.version}
            </Box>
            <Box sx={{ ml: 1, mt: 1 }}>
              <EditIcon sx={{ marginBottom: -0.5, marginRight: 0.5 }} />
              {t("issuer")}: {model.issuer}
            </Box>
            {model.publishingDate && (
              <Box sx={{ ml: 1, mt: 1 }}>
                <RestoreIcon sx={{ marginBottom: -0.5, marginRight: 0.5 }} />
                {t("last-updated")}: {new Date(model.publishingDate).toLocaleDateString()}
              </Box>
            )}
            <Box sx={{ ml: 1, mt: 1 }}>
              <InsertDriveFileIcon sx={{ marginBottom: -0.5, marginRight: 0.5 }} />
              {t("file")}:{" "}
              {model.uri ? (
                <a href={model.uri} target="_blank" rel="noreferrer">
                  {model.file}
                </a>
              ) : (
                model.file
              )}
            </Box>
            {model.dependsOnModel?.length > 0 && (
              <Box sx={{ ml: 1, mt: 1 }}>
                <HubIcon sx={{ marginBottom: -0.5, marginRight: 0.5 }} />
                {t("referenced-models")}:
                {model.dependsOnModel &&
                  model.dependsOnModel.map((m) => (
                    <Chip
                      onClick={() => linkToModelOrSearch(m)}
                      sx={{ marginLeft: 1, marginBottom: 1 }}
                      key={m}
                      label={m}
                      variant="outlined"
                    />
                  ))}
              </Box>
            )}
            {model.catalogueFiles?.length > 0 && (
              <Box sx={{ ml: 1, mt: 1 }}>
                <AutoStoriesIcon sx={{ mb: -0.5, mr: 0.5 }} />
                {t("catalogue-files")}:{" "}
                {model.catalogueFiles &&
                  model.catalogueFiles
                    .sort(
                      (a, b) =>
                        (a.match(/\//g) || []).length - (b.match(/\//g) || []).length ||
                        a.localeCompare(b, undefined, { sensitivity: "base" }),
                    )
                    .map((f) => (
                      <Box key={f} sx={{ ml: 4 }}>
                        <Typography variant="body" sx={{ mr: 1, fontSize: 14 }}>
                          <a href={f} target="_blank" rel="noreferrer">
                            {f}
                          </a>
                        </Typography>
                      </Box>
                    ))}
              </Box>
            )}
            {model.technicalContact && (
              <Box sx={{ ml: 1, mt: 1 }}>
                <MailIcon sx={{ marginBottom: -0.5, marginRight: 0.5 }} />
                <a href={model.technicalContact} target="_blank" rel="noreferrer">
                  {t("technical-contact")}
                </a>
              </Box>
            )}
            {model.furtherInformation && (
              <Box sx={{ ml: 1, mt: 1 }}>
                <InfoIcon sx={{ marginBottom: -0.5, marginRight: 0.5 }} />
                <a href={model.furtherInformation} target="_blank" rel="noreferrer">
                  {t("more-information")}
                </a>
              </Box>
            )}
            <TextField
              sx={{ bgcolor: "action.hover", marginTop: 5, marginBottom: 5 }}
              variant="outlined"
              multiline
              rows={12}
              fullWidth
              label={t("model-preview")}
              slotProps={{
                htmlInput: { style: { fontSize: 12, fontFamily: "'Courier New', monospace" } },
                inputLabel: { style: { fontSize: 22 } },
                input: { readOnly: true, style: { fontSize: 22 } },
              }}
              value={model.fileContent?.content ?? t("no-model-preview")}
              focused={false}
            />
          </Stack>
        </>
      )}
    </Box>
  );
}
