import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { HomePage } from "./HomePage";
import { STORAGE_KEYS } from "../shared/storage";

describe("HomePage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renders all 7 game cards and reads localStorage best scores", () => {
    window.localStorage.setItem(
      STORAGE_KEYS.smackTheGrinch,
      JSON.stringify({ bestHit: 245.3, bestTotal: 500, topHits: [{ dist: 245.3, date: "Dec 19" }] })
    );

    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );

    expect(screen.getByText("Smack the Grinch")).toBeInTheDocument();
    expect(screen.getByText("Elf Sling")).toBeInTheDocument();
    expect(screen.getByText("Reindeer Dash")).toBeInTheDocument();
    expect(screen.getByText("Jingle Sleigh")).toBeInTheDocument();
    expect(screen.getByText("Nutcracker")).toBeInTheDocument();
    expect(screen.getByText("Elf Jump")).toBeInTheDocument();
    expect(screen.getByText("Rudolph Run")).toBeInTheDocument();

    expect(screen.getByText("Best: 245.3m")).toBeInTheDocument();
  });
});
