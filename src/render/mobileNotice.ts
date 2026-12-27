const DISMISS_KEY = "angkor-desktop-notice-dismissed";

function isPhoneLike(): boolean {
  const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  const narrow = window.matchMedia?.("(max-width: 760px)").matches ?? false;
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  return coarse || narrow || mobileUa;
}

export function mountMobileNotice(host: HTMLElement): void {
  if (!isPhoneLike()) return;
  try {
    if (window.localStorage.getItem(DISMISS_KEY) === "1") return;
  } catch {
    // Show the notice even if storage is blocked.
  }

  const notice = document.createElement("aside");
  notice.className = "mobile-desktop-notice";
  notice.setAttribute("role", "status");
  notice.innerHTML = `
    <p>Desktop is recommended for walking, flying, and the title sequence. You can keep exploring on this phone.</p>
    <button type="button" data-dismiss-mobile-notice>Dismiss</button>
  `;
  const hud = host.querySelector(".hud");
  if (hud) hud.insertBefore(notice, hud.firstChild);
  else host.appendChild(notice);

  notice.querySelector("[data-dismiss-mobile-notice]")?.addEventListener("click", () => {
    notice.remove();
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Dismissal still hides the card for this visit.
    }
  });
}
