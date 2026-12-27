import { ANGKOR_TEMPLES, ANGKOR_TEMPLE_COUNT, type AngkorTemple } from "../data/angkorTemples";

export interface TempleDrawerHandles {
  setOpen: (open: boolean) => void;
  isOpen: () => boolean;
}

export function mountTempleDrawer(
  root: HTMLElement,
  onSelect: (temple: AngkorTemple) => void,
): TempleDrawerHandles {
  const panel = document.createElement("aside");
  panel.className = "temple-drawer";
  panel.innerHTML = `
    <button type="button" class="temple-drawer-toggle" data-temple-toggle>
      Temples (~${ANGKOR_TEMPLE_COUNT})
    </button>
    <div class="temple-drawer-body" data-temple-body hidden>
      <label class="temple-search">
        <span>Search temples</span>
        <input type="search" data-temple-search placeholder="Bayon, Ta Prohm, Bakong…" />
      </label>
      <p class="temple-count" data-temple-count>${ANGKOR_TEMPLE_COUNT} real OSM temples</p>
      <div class="temple-list" data-temple-list></div>
    </div>
  `;
  const hud = root.querySelector(".hud");
  (hud ?? root).append(panel);

  const body = panel.querySelector<HTMLElement>("[data-temple-body]");
  const list = panel.querySelector<HTMLElement>("[data-temple-list]");
  const search = panel.querySelector<HTMLInputElement>("[data-temple-search]");
  const countEl = panel.querySelector<HTMLElement>("[data-temple-count]");
  let open = false;

  const render = (query: string) => {
    if (!list) return;
    const q = query.trim().toLowerCase();
    const matches = ANGKOR_TEMPLES.filter((temple) => {
      if (!q) return true;
      return (
        temple.name.toLowerCase().includes(q) ||
        temple.nameKm.includes(query.trim()) ||
        temple.archetype.includes(q) ||
        temple.king.toLowerCase().includes(q)
      );
    });
    if (countEl) countEl.textContent = `${matches.length} of ${ANGKOR_TEMPLE_COUNT} temples`;
    list.innerHTML = matches
      .map(
        (temple) => `
        <button type="button" class="temple-item" data-temple-id="${temple.id}">
          <strong>${temple.name}</strong>
          <span>${temple.nameKm || temple.archetype}${temple.century ? ` · ${temple.century}` : ""}</span>
        </button>
      `,
      )
      .join("");
    list.querySelectorAll<HTMLButtonElement>("[data-temple-id]").forEach((button) => {
      button.addEventListener("click", () => {
        const temple = ANGKOR_TEMPLES.find((item) => item.id === button.dataset.templeId);
        if (temple) onSelect(temple);
      });
    });
  };

  const setOpen = (next: boolean) => {
    open = next;
    if (body) body.hidden = !open;
    panel.classList.toggle("is-open", open);
  };

  panel.querySelector("[data-temple-toggle]")?.addEventListener("click", () => {
    setOpen(!open);
  });
  search?.addEventListener("input", () => render(search.value));
  render("");

  return {
    setOpen,
    isOpen: () => open,
  };
}
