/*
 * SPDX-FileCopyrightText: 2026 INFO.nl
 * SPDX-License-Identifier: EUPL-1.2+
 */

import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ZaakSearch } from "./ZaakSearch";
import { useOffice } from "../../hooks/useOffice";
import { ZaakProvider } from "../../provider/ZaakProvider";
import { fromPartial } from "@total-typescript/shoehorn";

vi.mock("../../hooks/useOffice");
vi.mock("../../utils/getAccessToken", () => ({
  getToken: vi.fn().mockResolvedValue("mock-token"),
  clearToken: vi.fn(),
}));

describe("ZaakSearch", () => {
  const createWrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={new QueryClient()}>
      <ZaakProvider>{children}</ZaakProvider>
    </QueryClientProvider>
  );

  beforeEach(() => {
    vi.mocked(useOffice).mockReturnValue(fromPartial({ isOutlook: false }));
  });

  describe("search button format validation", () => {
    it("is disabled when the input is empty", async () => {
      await act(async () => {
        render(<ZaakSearch />, { wrapper: createWrapper });
      });
      expect(
        (screen.getByRole("button", { name: "Zaak zoeken" }) as HTMLButtonElement).disabled
      ).toBe(true);
    });

    it("is enabled when the input uses a prefix other than ZAAK-", async () => {
      render(<ZaakSearch />, { wrapper: createWrapper });
      fireEvent.change(screen.getByLabelText("Zaaknummer"), {
        target: { value: "OF-2026-0000000001" },
      });
      await waitFor(() => {
        expect(
          (screen.getByRole("button", { name: "Zaak zoeken" }) as HTMLButtonElement).disabled
        ).toBe(false);
      });
    });

    it("is enabled when the input has no prefix", async () => {
      render(<ZaakSearch />, { wrapper: createWrapper });
      fireEvent.change(screen.getByLabelText("Zaaknummer"), {
        target: { value: "2026-0000000001" },
      });
      await waitFor(() => {
        expect(
          (screen.getByRole("button", { name: "Zaak zoeken" }) as HTMLButtonElement).disabled
        ).toBe(false);
      });
    });

    it("is enabled when the input is 50 characters long", async () => {
      render(<ZaakSearch />, { wrapper: createWrapper });
      fireEvent.change(screen.getByLabelText("Zaaknummer"), {
        target: { value: "A".repeat(50) },
      });
      await waitFor(() => {
        expect(
          (screen.getByRole("button", { name: "Zaak zoeken" }) as HTMLButtonElement).disabled
        ).toBe(false);
      });
    });

    it.each([
      ["more than 50 characters", "A".repeat(51)],
      ["a space", "ZAAK 2026"],
      ["a slash", "ZAAK/2026"],
      ["a dot", "ZAAK.2026"],
      ["an underscore", "ZAAK_2026"],
    ])("is disabled when the input contains %s", async (_, value) => {
      render(<ZaakSearch />, { wrapper: createWrapper });
      await act(async () => {
        fireEvent.change(screen.getByLabelText("Zaaknummer"), { target: { value } });
      });
      expect(
        (screen.getByRole("button", { name: "Zaak zoeken" }) as HTMLButtonElement).disabled
      ).toBe(true);
    });

    it("is enabled when the input starts with ZAAK-", async () => {
      render(<ZaakSearch />, { wrapper: createWrapper });
      fireEvent.change(screen.getByLabelText("Zaaknummer"), {
        target: { value: "ZAAK-2026-0000000001" },
      });
      await waitFor(() => {
        expect(
          (screen.getByRole("button", { name: "Zaak zoeken" }) as HTMLButtonElement).disabled
        ).toBe(false);
      });
    });

    it("is enabled with the minimum valid format ZAAK-", async () => {
      render(<ZaakSearch />, { wrapper: createWrapper });
      fireEvent.change(screen.getByLabelText("Zaaknummer"), { target: { value: "ZAAK-" } });
      await waitFor(() => {
        expect(
          (screen.getByRole("button", { name: "Zaak zoeken" }) as HTMLButtonElement).disabled
        ).toBe(false);
      });
    });
  });
});
