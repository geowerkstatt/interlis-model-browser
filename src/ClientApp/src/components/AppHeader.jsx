import { useState } from "react";
import CodeRoundedIcon from "@mui/icons-material/CodeRounded";
import { AppBar, Box, Button, Divider, IconButton, Toolbar, Tooltip } from "@mui/material";
import { useTranslation } from "react-i18next";
import { AppName } from "./AppName";
import { EmbedDialog } from "./EmbedDialog";
import { ImpressumDialog } from "./ImpressumDialog";
import { LanguageSelect } from "./LanguageSelect";

/** The navy bar at the top of every page: the app name on the left, Impressum, embed code and language on the right. */
export function AppHeader() {
  const [openImpressum, setOpenImpressum] = useState(false);
  const [openEmbed, setOpenEmbed] = useState(false);
  const { t } = useTranslation("common");

  return (
    <>
      <AppBar position="static">
        <Toolbar sx={{ justifyContent: "space-between", gap: 2 }}>
          <AppName />
          <Box sx={{ display: "flex", alignItems: "center", gap: { xs: 1, sm: 2 }, flexShrink: 0 }}>
            <Tooltip title={t("open-impressum")}>
              <Button color="inverse" onClick={() => setOpenImpressum(true)} sx={{ px: { xs: 2, sm: 3 } }}>
                {t("impressum")}
              </Button>
            </Tooltip>
            <Tooltip title={t("generate-embed-tag")}>
              <IconButton color="inverse" onClick={() => setOpenEmbed(true)}>
                <CodeRoundedIcon />
              </IconButton>
            </Tooltip>
            <Divider orientation="vertical" sx={{ height: 20, borderColor: "overlay.inverseDivider" }} />
            <LanguageSelect />
          </Box>
        </Toolbar>
      </AppBar>
      <EmbedDialog open={openEmbed} setOpen={setOpenEmbed} />
      <ImpressumDialog open={openImpressum} setOpen={setOpenImpressum} />
    </>
  );
}
