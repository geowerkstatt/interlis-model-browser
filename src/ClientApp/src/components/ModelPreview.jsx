import { useEffect, useId, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, IconButton, Tooltip, Typography } from "@mui/material";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import { useTranslation } from "react-i18next";
import { tokenizeInterlis } from "./interlisSyntax";

// How long the confirmation of a copy stays visible.
const COPY_MESSAGE_MS = 4000;

/**
 * The content of a model file, `content`, with line numbers and its INTERLIS syntax in color, below a header with the
 * file name and a button that copies the whole file. Says so when there is no content.
 */
export function ModelPreview({ fileName, content }) {
  const { t } = useTranslation("common");
  const headingId = useId();

  return (
    <Card variant="preview">
      <CardHeader
        title={t("model-preview")}
        subheader={fileName}
        slotProps={{ title: { component: "h2", id: headingId }, subheader: { variant: "monoS" } }}
        action={content && <CopyButton text={content} />}
      />
      {content ? (
        <Code content={content} labelledBy={headingId} />
      ) : (
        <Typography variant="body2" sx={{ px: 5, py: 4, color: "text.secondary" }}>
          {t("no-model-preview")}
        </Typography>
      )}
    </Card>
  );
}

/**
 * The code in a scroller that keyboard users reach with Tab and scroll with the arrow keys. The line numbers are left
 * out of what screen readers read and of what a selection copies.
 */
function Code({ content, labelledBy }) {
  const lineNumbers = useMemo(() => lineNumbersOf(content), [content]);
  return (
    <CardContent role="region" aria-labelledby={labelledBy} tabIndex={0}>
      <div data-code>
        <div data-line-numbers aria-hidden>
          {lineNumbers}
        </div>
        <pre>
          <InterlisCode source={content} />
        </pre>
      </div>
    </CardContent>
  );
}

/** `source` with each token the theme colors in a span marked data-token with its kind. */
function InterlisCode({ source }) {
  const tokens = useMemo(() => tokenizeInterlis(source), [source]);
  return (
    <code>
      {tokens.map((token, index) =>
        token.kind ? (
          <span key={index} data-token={token.kind}>
            {token.text}
          </span>
        ) : (
          token.text
        ),
      )}
    </code>
  );
}

/** The numbers of the lines of `text`, one per line. A line break at the end starts no line of its own. */
function lineNumbersOf(text) {
  const lines = text.split(/\r?\n/);
  const count = lines.at(-1) === "" ? lines.length - 1 : lines.length;
  return Array.from({ length: count }, (_, index) => index + 1).join("\n");
}

/**
 * Copies `text` to the clipboard and says beside the button, also to screen readers, whether that worked. Each attempt
 * puts a new message element into the status region, so screen readers announce a repeated message again.
 */
function CopyButton({ text }) {
  const { t } = useTranslation("common");
  const [copy, setCopy] = useState({ attempt: 0, message: null });

  useEffect(() => {
    if (!copy.message) {
      return undefined;
    }
    const timeout = setTimeout(() => setCopy((current) => ({ ...current, message: null })), COPY_MESSAGE_MS);
    return () => clearTimeout(timeout);
  }, [copy]);

  const copyText = async () => {
    const message = await copyToClipboard(text);
    setCopy(({ attempt }) => ({ attempt: attempt + 1, message }));
  };

  return (
    <>
      <Typography
        role="status"
        variant="caption"
        sx={{ color: copy.message === "copy-failed" ? "error.main" : "text.secondary" }}
      >
        {copy.message && <span key={copy.attempt}>{t(copy.message)}</span>}
      </Typography>
      <Tooltip title={t("copy-to-clipboard")}>
        <IconButton onClick={copyText}>
          <ContentCopyRoundedIcon />
        </IconButton>
      </Tooltip>
    </>
  );
}

/**
 * Writes `text` to the clipboard and resolves to the translation key of the outcome. The browser refuses without the
 * user's permission or in a frame that was not allowed to write to the clipboard, and has no clipboard API on pages
 * served without HTTPS.
 */
async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "copy-failed";
  }
}
