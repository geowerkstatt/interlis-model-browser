import { Link as RouterLink } from "react-router";
import {
  Box,
  Card,
  CardActions,
  CardContent,
  CardHeader,
  Chip,
  Link,
  Skeleton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import HubRoundedIcon from "@mui/icons-material/HubRounded";
import InsertDriveFileOutlinedIcon from "@mui/icons-material/InsertDriveFileOutlined";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import { useTranslation } from "react-i18next";
import { SchemaLanguages } from "./SchemaLanguages";
import { formatDate } from "./Utils";

// Shown for a fact the model does not state, as the filter shows a model without issuer.
const noValue = "-";

const titleRowLayout = { alignItems: "center", flexWrap: "wrap", columnGap: 3, rowGap: 1 };
// The 22 px badge centered on the 24 px first line of the name.
const badgeLayout = { mt: "1px" };
// A long path wraps anywhere, next to the icon on its first line.
const fileLayout = { display: "flex", alignItems: "flex-start", gap: 2, flex: "1 1 auto", minWidth: 0 };
const fileIconLayout = { fontSize: 16, color: "text.subtle", flexShrink: 0 };
const filePathLayout = { minWidth: 0, overflowWrap: "anywhere" };
// Above the card's link cover, so it takes hover and focus, which show its tooltip.
const markLayout = (theme) => ({
  position: "relative",
  zIndex: 1,
  fontSize: 16,
  color: "text.subtle",
  borderRadius: "2px",
  "&:focus-visible": theme.focusVisible,
});
const furtherInformationLayout = { display: "inline-flex", alignItems: "center", gap: 1, ml: "auto", flexShrink: 0 };

/**
 * A model in the result list, an item of an <ol>. The model name links to the detail page at `detailLocation`, and the
 * whole card opens it like a click on the name, also with Ctrl or the middle button. The model file and the further
 * information are links of their own.
 */
export function ResultCard({ model, detailLocation }) {
  const { t, i18n } = useTranslation("common");
  const tags = model.tags?.filter((tag) => tag.length > 0) ?? [];
  const facts = [
    [t("model-repository"), model.repositoryLabel],
    [t("latest-version"), model.version],
    [t("issuer"), model.issuer],
    [t("last-updated"), model.publishingDate && formatDate(model.publishingDate, i18n.language)],
  ];

  return (
    <Card component="li" variant="result">
      <CardHeader
        disableTypography
        title={
          <Stack direction="row" sx={titleRowLayout}>
            <Typography component="h2" variant="monoL" sx={{ overflowWrap: "anywhere" }}>
              <Link component={RouterLink} to={detailLocation} color="inherit" underline="none" data-card-link>
                {model.name}
              </Link>
            </Typography>
            {model.isDependOnModelResult && <FoundViaReferencedModel />}
            {tags.map((tag) => (
              <Chip key={tag} label={tag} />
            ))}
          </Stack>
        }
        subheader={
          model.title && (
            <Typography variant="body2" sx={{ mt: 1, color: "text.secondary" }}>
              {model.title}
            </Typography>
          )
        }
        action={<Chip color="primary" label={SchemaLanguages[model.schemaLanguage]} sx={badgeLayout} />}
      />
      <CardContent component="dl">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value || noValue}</dd>
          </div>
        ))}
      </CardContent>
      <CardActions>
        <ModelFile model={model} />
        {model.furtherInformation && (
          <Link
            href={model.furtherInformation}
            target="_blank"
            rel="noreferrer"
            variant="body2"
            underline="hover"
            sx={furtherInformationLayout}
          >
            {t("more-information")}
            <OpenInNewRoundedIcon sx={{ fontSize: 14 }} />
          </Link>
        )}
      </CardActions>
    </Card>
  );
}

/**
 * Marks a model found only because a model it references matches the search term. Its tooltip explains it on hover and
 * on keyboard focus, so the mark is a tab stop; the tooltip also names it for screen readers.
 */
function FoundViaReferencedModel() {
  const { t } = useTranslation("common");
  return (
    <Tooltip title={t("search-term-was-found-in-depends-on-model")}>
      <HubRoundedIcon role="img" aria-hidden={false} tabIndex={0} sx={markLayout} />
    </Tooltip>
  );
}

/** The path of the model's file, a link to the file when the repository gives its address. */
function ModelFile({ model }) {
  const content = (
    <>
      <InsertDriveFileOutlinedIcon sx={fileIconLayout} />
      <Box component="span" sx={filePathLayout}>
        {model.file}
      </Box>
    </>
  );
  return model.uri ? (
    <Link href={model.uri} target="_blank" rel="noreferrer" variant="monoS" underline="hover" sx={fileLayout}>
      {content}
    </Link>
  ) : (
    <Typography variant="monoS" sx={{ ...fileLayout, color: "text.secondary" }}>
      {content}
    </Typography>
  );
}

/** A result card in grey shapes, shown while the search loads. */
export function ResultCardPlaceholder() {
  return (
    <Card component="li" variant="result">
      <CardHeader
        disableTypography
        title={<Skeleton sx={{ typography: "monoL", width: "40%" }} />}
        action={<Skeleton variant="rounded" width={88} height={22} sx={badgeLayout} />}
      />
      <CardContent>
        {[60, 40, 70, 40].map((width, index) => (
          <div key={index}>
            <Skeleton sx={{ typography: "caption", width: "50%" }} />
            <Skeleton sx={{ typography: "body2", width: `${width}%` }} />
          </div>
        ))}
      </CardContent>
      <CardActions>
        <Skeleton sx={{ typography: "monoS", width: "50%" }} />
      </CardActions>
    </Card>
  );
}
