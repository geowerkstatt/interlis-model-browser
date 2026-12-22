import { Link as RouterLink } from "react-router";
import { Card, CardActions, CardContent, CardHeader, Chip, Link, Stack, Tooltip, Typography } from "@mui/material";
import HubRoundedIcon from "@mui/icons-material/HubRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import { useTranslation } from "react-i18next";
import { FileLink } from "./FileLink";
import { SchemaLanguages } from "./SchemaLanguages";
import { formatDate, noValue } from "./Utils";

const titleRowLayout = { alignItems: "center", flexWrap: "wrap", columnGap: 3, rowGap: 1 };
// The 22 px badge centered on the 24 px first line of the name.
const badgeLayout = { mt: "1px" };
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
        <FileLink path={model.file} uri={model.uri} />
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
