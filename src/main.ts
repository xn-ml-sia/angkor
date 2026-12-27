import "./fonts.css";
import "./style.css";
import { installStaleChunkReload } from "./render";

installStaleChunkReload();

// Keep a hashed production chunk so a stale deploy can fire vite:preloadError.
void import("./bootAngkor")
  .then((mod) => {
    mod?.startAngkor();
  })
  .catch(() => {
    // The stale-chunk handler reloads once; a second failure stays on this page.
  });
