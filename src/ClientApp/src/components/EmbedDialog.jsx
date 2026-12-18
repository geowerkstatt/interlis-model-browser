import { useState } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Button,
  Dialog,
  DialogTitle,
  DialogActions,
  DialogContent,
  DialogContentText,
  FormControl,
  IconButton,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import FormGroup from "@mui/material/FormGroup";
import FormControlLabel from "@mui/material/FormControlLabel";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import { useTranslation } from "react-i18next";
import InputAdornment from "@mui/material/InputAdornment";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { FilterValues } from "./FilterValues";
import { SearchParams, withChanges } from "./SearchParams";

const PUBLIC_URL = "https://ilimodels.ch/";
const IFRAME_SANDBOX = "allow-scripts allow-same-origin allow-storage-access-by-user-activation allow-forms";

/** The values of a comma separated input, without blanks around them and without empty ones. */
const valuesOf = (text) =>
  text
    .split(",")
    .map((value) => value.trim())
    .filter((value) => value !== "");

/** The address of the public search page with the fixed filters of an embedded link. */
function embeddedSearchUrl({ hideFilter, schemaLanguages, repositoryNames, issuers, dependsOnModels }) {
  const search = withChanges(new URLSearchParams(), {
    [SearchParams.HideFilter]: hideFilter,
    [FilterValues.SchemaLanguages]: schemaLanguages,
    [FilterValues.RepositoryNames]: valuesOf(repositoryNames),
    [FilterValues.Issuers]: valuesOf(issuers),
    [FilterValues.DependsOnModels]: valuesOf(dependsOnModels),
  }).toString();
  return search ? `${PUBLIC_URL}?${search}` : PUBLIC_URL;
}

export function EmbedDialog(props) {
  const { open, setOpen } = props;
  const [width, setWidth] = useState(900);
  const [height, setHeight] = useState(750);
  const [border, setBorder] = useState(true);
  const [hideFilter, setHideFilter] = useState(false);
  const [schemaLanguages, setSchemaLanguages] = useState([]);
  // The comma separated inputs as typed.
  const [repositoryNames, setRepositoryNames] = useState("");
  const [issuers, setIssuers] = useState("");
  const [dependsOnModels, setDependsOnModels] = useState("");

  const { t } = useTranslation("common");

  const src = embeddedSearchUrl({ hideFilter, schemaLanguages, repositoryNames, issuers, dependsOnModels });
  const borderStyle = border ? "1px solid darkgrey" : "none";
  const iframeTag = `<iframe src="${src}" width="${width}" height="${height}" style="border: ${borderStyle}" sandbox="${IFRAME_SANDBOX}"></iframe>`;
  const embedTag = `<embed type="text/html" src="${src}" width="${width}" height="${height}" style="border: ${borderStyle}"></embed>`;

  const handleClose = () => {
    setOpen(false);
  };

  const handleSchemaLanguageSelect = (event) => {
    const value = event.target.value;
    // Browser autofill passes a comma separated string instead of an array.
    setSchemaLanguages(typeof value === "string" ? valuesOf(value) : value);
  };

  return (
    <Dialog open={open} onClose={handleClose} fullWidth={true} maxWidth="lg">
      <DialogTitle>{t("generate-embed-tag")}</DialogTitle>
      <DialogContent>
        <DialogContentText>{t("generate-embed-tag-instructions")}</DialogContentText>
        <Stack direction="row" sx={{ mt: 10, mb: 10, justifyContent: "flex-start", alignItems: "flex-end" }}>
          <TextField
            margin="dense"
            onChange={(e) => setWidth(e.target.value)}
            slotProps={{
              input: { endAdornment: <InputAdornment position="start">px</InputAdornment> },
            }}
            value={width}
            label={t("width")}
            sx={{ marginRight: 10 }}
            type="number"
            variant="standard"
          />
          <TextField
            margin="dense"
            onChange={(e) => setHeight(e.target.value)}
            slotProps={{
              input: { endAdornment: <InputAdornment position="start">px</InputAdornment> },
            }}
            value={height}
            label={t("height")}
            sx={{ marginRight: 10 }}
            type="number"
            variant="standard"
          />
          <FormGroup>
            <FormControlLabel
              control={<Switch checked={border} onChange={(e) => setBorder(e.target.checked)} />}
              label={t("border")}
            />
          </FormGroup>
          <FormGroup>
            <FormControlLabel
              control={<Switch checked={hideFilter} onChange={(e) => setHideFilter(e.target.checked)} />}
              label={t("hide-filter")}
            />
          </FormGroup>
        </Stack>

        <Accordion elevation={0}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography>{t("additional-optional-filter-criteria")}</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <DialogContentText>{t("additional-optional-filter-criteria-instructions")}</DialogContentText>

            <Stack direction="row" sx={{ mt: 10, alignItems: "flex-end" }}>
              <FormControl fullWidth>
                <TextField
                  select
                  label={t("chose-one-or-more-schema-languages")}
                  slotProps={{
                    select: {
                      multiple: true,
                      value: schemaLanguages,
                      onChange: handleSchemaLanguageSelect,
                    },
                  }}
                >
                  <MenuItem value={"ili1"}>ili1</MenuItem>
                  <MenuItem value={"ili2_2"}>ili2_2</MenuItem>
                  <MenuItem value={"ili2_3"}>ili2_3</MenuItem>
                  <MenuItem value={"ili2_4"}>ili2_4</MenuItem>
                  {/* </Select> */}
                </TextField>
              </FormControl>
            </Stack>
            <DialogContentText sx={{ mt: 10 }}>{t("comma-seperated-filter-criteria-instructions")}</DialogContentText>

            <TextField
              margin="dense"
              fullWidth
              onChange={(e) => setRepositoryNames(e.target.value)}
              value={repositoryNames}
              label={t("model-repositories")}
              placeholder="models.geo.admin.ch,models.so.ch, ..."
              sx={{ marginRight: 10 }}
              type="text"
              variant="standard"
            />
            <TextField
              margin="dense"
              fullWidth
              onChange={(e) => setIssuers(e.target.value)}
              value={issuers}
              label={t("issuers")}
              placeholder="http://www.interlis.ch/models,http://www.geo.admin.ch, ..."
              sx={{ marginRight: 10 }}
              type="text"
              variant="standard"
            />
            <TextField
              margin="dense"
              fullWidth
              onChange={(e) => setDependsOnModels(e.target.value)}
              value={dependsOnModels}
              placeholder="CHAdminCodes_V2.ch,Dictionaries_V2, ..."
              label={t("referenced-models")}
              sx={{ marginRight: 10 }}
              type="text"
              variant="standard"
            />
          </AccordionDetails>
        </Accordion>

        {[
          { element: "iframe", tag: iframeTag, label: t("iframe-tag") },
          { element: "embed", tag: embedTag, label: t("embed-tag") },
        ].map(({ element, tag, label }) => (
          <Stack key={element} direction="row" sx={{ alignItems: "flex-end" }}>
            <TextField
              value={tag}
              sx={{ bgcolor: "action.hover", marginTop: 10 }}
              type="text"
              fullWidth
              variant="outlined"
              slotProps={{ input: { readOnly: true }, htmlInput: { "aria-label": label } }}
            />
            <Tooltip title={t("copy-to-clipboard")}>
              <IconButton onClick={() => navigator.clipboard.writeText(tag)}>
                <ContentCopyIcon />
              </IconButton>
            </Tooltip>
          </Stack>
        ))}
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose}>{t("close")}</Button>
      </DialogActions>
    </Dialog>
  );
}
