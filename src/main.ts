import "./fonts.css";
import "./style.css";
import { installStaleChunkReload } from "./render";

installStaleChunkReload();

const params = new URLSearchParams(window.location.search);
if (params.get("mode") === "write") {
  // Keep the default exploration bundle free of the writing-mode code.
  void import("./warm/mode")
    .then((mod) => {
      mod?.startWarmMode();
    })
    .catch(() => {
      // The stale-chunk handler reloads once; a second failure stays on this page.
    });
} else {
  // Keep a hashed production chunk so a stale deploy can fire vite:preloadError.
  void import("./bootAngkor")
    .then((mod) => {
      mod?.startAngkor();
    })
    .catch(() => {
      // The stale-chunk handler reloads once; a second failure stays on this page.
    });
}
