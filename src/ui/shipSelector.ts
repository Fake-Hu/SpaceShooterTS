import { STORAGE_KEYS, getString, setString } from "../core/storage";
import { SHIP_MODELS } from "../data/ships";
import { drawShipShape } from "../game/shipShape";
import type { ShipId, ShipModel } from "../types";
import { getOptionalElement } from "./dom";

export class ShipSelector {
  private readonly shipGroup = getOptionalElement<HTMLElement>("shipGroup");
  private selectedShipId: ShipId;
  private readonly onChange: () => void;

  constructor(onChange: () => void) {
    this.onChange = onChange;
    this.selectedShipId = this.loadSavedShip();
    this.build();
  }

  private loadSavedShip(): ShipId {
    const id = getString(STORAGE_KEYS.SHIP) as ShipId | null;
    return id && SHIP_MODELS[id] ? id : "phantom";
  }

  getSelectedShip(): ShipModel {
    return SHIP_MODELS[this.selectedShipId] || SHIP_MODELS.phantom;
  }

  private build(): void {
    if (!this.shipGroup) return;
    for (const ship of Object.values(SHIP_MODELS)) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "ship-card";
      card.dataset.ship = ship.id;

      const preview = document.createElement("canvas");
      preview.width = 52;
      preview.height = 64;
      const pctx = preview.getContext("2d");
      if (pctx) {
        drawShipShape(pctx, ship, 4, 4, 44, 48, { flameLen: 9 });
      }

      const name = document.createElement("span");
      name.className = "ship-name";
      name.textContent = ship.name;
      const desc = document.createElement("span");
      desc.className = "ship-desc";
      desc.textContent = ship.desc;

      card.append(preview, name, desc);
      card.addEventListener("click", () => {
        this.selectedShipId = ship.id;
        setString(STORAGE_KEYS.SHIP, ship.id);
        this.refreshSelection();
        this.onChange();
        card.blur();
      });
      this.shipGroup.appendChild(card);
    }
    this.refreshSelection();
  }

  private refreshSelection(): void {
    if (!this.shipGroup) return;
    for (const card of this.shipGroup.querySelectorAll<HTMLElement>(".ship-card")) {
      card.classList.toggle("active", card.dataset.ship === this.selectedShipId);
    }
  }
}
