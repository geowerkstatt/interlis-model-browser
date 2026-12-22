import { Box, Link, Typography } from "@mui/material";
import InsertDriveFileOutlinedIcon from "@mui/icons-material/InsertDriveFileOutlined";

// A long path wraps anywhere, next to the icon on its first line. The path gives the link its baseline, so it lines up
// with the text beside it in a row aligned on baselines.
const fileLayout = { display: "flex", alignItems: "flex-start", gap: 2, flex: "1 1 auto", minWidth: 0 };
const fileIconLayout = { fontSize: 16, color: "text.subtle", flexShrink: 0 };
const filePathLayout = { minWidth: 0, overflowWrap: "anywhere", alignSelf: "baseline" };

/**
 * The path of a file with a file icon, in Mono/S. A link that opens the file in a new tab when `uri` gives its address,
 * plain text otherwise.
 */
export function FileLink({ path, uri }) {
  const content = (
    <>
      <InsertDriveFileOutlinedIcon sx={fileIconLayout} />
      <Box component="span" sx={filePathLayout}>
        {path}
      </Box>
    </>
  );
  return uri ? (
    <Link href={uri} target="_blank" rel="noreferrer" variant="monoS" underline="hover" sx={fileLayout}>
      {content}
    </Link>
  ) : (
    <Typography variant="monoS" sx={{ ...fileLayout, color: "text.secondary" }}>
      {content}
    </Typography>
  );
}
