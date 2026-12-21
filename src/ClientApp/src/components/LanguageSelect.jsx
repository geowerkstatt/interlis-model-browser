import KeyboardArrowDownRoundedIcon from "@mui/icons-material/KeyboardArrowDownRounded";
import { MenuItem, Select } from "@mui/material";
import { useTranslation } from "react-i18next";

const languages = ["de", "fr", "it"];

/** The UI language pill on the app bar. */
export function LanguageSelect() {
  const { t, i18n } = useTranslation("common");

  return (
    <Select
      variant="standard"
      color="inverse"
      disableUnderline
      value={i18n.language}
      onChange={(event) => i18n.changeLanguage(event.target.value)}
      IconComponent={KeyboardArrowDownRoundedIcon}
      inputProps={{ "aria-label": t("language") }}
    >
      {languages.map((language) => (
        <MenuItem key={language} value={language}>
          {language.toUpperCase()}
        </MenuItem>
      ))}
    </Select>
  );
}
