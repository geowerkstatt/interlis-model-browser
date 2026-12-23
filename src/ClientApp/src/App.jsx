import { useMemo } from "react";
import { Routes, Route } from "react-router";
import { Layout } from "./components/Layout";
import { Home } from "./components/Home";
import { Detail } from "./components/Detail";
import { ThemeProvider } from "@mui/material/styles";
import { deDE, frFR, itIT } from "@mui/material/locale";
import { deDE as dataGridDeDE, frFR as dataGridFrFR, itIT as dataGridItIT } from "@mui/x-data-grid/locales";
import { useTranslation } from "react-i18next";
import CssBaseline from "@mui/material/CssBaseline";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import "@fontsource/ibm-plex-mono/400-italic.css";
import { createAppTheme } from "./theme/theme";

// The date pickers bring their own, as they load only when needed (DateRangeFields.jsx).
const locales = {
  de: {
    muiCore: deDE,
    dataGrid: dataGridDeDE,
  },
  fr: {
    muiCore: frFR,
    dataGrid: dataGridFrFR,
  },
  it: {
    muiCore: itIT,
    dataGrid: dataGridItIT,
  },
};

export default function App() {
  const { i18n } = useTranslation();

  const theme = useMemo(
    () => createAppTheme(locales[i18n.language].muiCore, locales[i18n.language].dataGrid),
    [i18n.language],
  );

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Layout>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/detail/:md5/:name" element={<Detail />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </Layout>
    </ThemeProvider>
  );
}
