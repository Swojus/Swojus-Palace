import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

import { CheckOutScreen } from "./CheckOutScreen";
import { MissingInventoryScreen } from "./MissingInventoryScreen";
import apiFetch from "../utils/api";
import { useAuth } from "../AuthContext";

function getLocalDateKey(offsetDays: number) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

vi.mock("../utils/api", () => ({
  default: vi.fn(),
}));

vi.mock("../AuthContext", () => ({
  useAuth: vi.fn(),
}));

function setAuthRole(roleId: number) {
  vi.mocked(useAuth).mockReturnValue({
    user: { id: "user-1", email: "test@example.com", roleId },
    token: null,
    loading: false,
    login: async () => {},
    logout: () => {},
    isAdmin: roleId === 1,
  });
}

describe("CheckOutScreen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setAuthRole(2);
    vi.mocked(apiFetch).mockResolvedValue({
      json: async () => ({
        id: "event-1",
        eventType: "Wedding",
        customerName: "Test Customer",
        venue: "Main Hall",
        eventDate: getLocalDateKey(2),
        inventory: [
          { id: "chair", name: "Chair", issuedQty: 5, returnedQty: 0 },
        ],
      }),
    } as any);
  });

  it("blocks checkout before the event date", async () => {
    render(
      <MemoryRouter initialEntries={["/events/event-1/check-out"]}>
        <Routes>
          <Route
            path="/events/:eventId/check-out"
            element={<CheckOutScreen />}
          />
        </Routes>
      </MemoryRouter>,
    );

    const completeButton = await screen.findByRole("button", {
      name: /complete check-out/i,
    });

    expect(completeButton).toBeDisabled();
    expect(
      await screen.findByText(
        /cannot complete checkout before the event date\./i,
      ),
    ).toBeInTheDocument();
  });

  it("allows checkout on the day after the event", async () => {
    vi.mocked(apiFetch).mockResolvedValue({
      json: async () => ({
        id: "event-1",
        eventType: "Wedding",
        customerName: "Test Customer",
        venue: "Main Hall",
        eventDate: getLocalDateKey(-1),
        inventory: [
          { id: "chair", name: "Chair", issuedQty: 5, returnedQty: 0 },
        ],
      }),
    } as Response);

    render(
      <MemoryRouter initialEntries={["/events/event-1/check-out"]}>
        <Routes>
          <Route
            path="/events/:eventId/check-out"
            element={<CheckOutScreen />}
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("button", { name: /complete check-out/i }),
    ).toBeEnabled();
    expect(
      screen.queryByText(
        /checkout is only available on the event date and the following day\./i,
      ),
    ).not.toBeInTheDocument();
  });

  it("blocks managers from checking out after the grace day", async () => {
    vi.mocked(apiFetch).mockResolvedValue({
      json: async () => ({
        id: "event-1",
        eventType: "Wedding",
        customerName: "Test Customer",
        venue: "Main Hall",
        eventDate: getLocalDateKey(-2),
        inventory: [
          { id: "chair", name: "Chair", issuedQty: 5, returnedQty: 0 },
        ],
      }),
    } as Response);

    render(
      <MemoryRouter initialEntries={["/events/event-1/check-out"]}>
        <Routes>
          <Route
            path="/events/:eventId/check-out"
            element={<CheckOutScreen />}
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("button", { name: /complete check-out/i }),
    ).toBeDisabled();
    expect(
      await screen.findByText(
        /admin approval is required for checkout after the day following the event\./i,
      ),
    ).toBeInTheDocument();
  });

  it("allows admins to check out overdue pending events", async () => {
    setAuthRole(1);
    vi.mocked(apiFetch).mockResolvedValue({
      json: async () => ({
        id: "event-1",
        eventType: "Wedding",
        customerName: "Test Customer",
        venue: "Main Hall",
        eventDate: getLocalDateKey(-2),
        inventory: [
          { id: "chair", name: "Chair", issuedQty: 5, returnedQty: 0 },
        ],
      }),
    } as Response);

    render(
      <MemoryRouter initialEntries={["/events/event-1/check-out"]}>
        <Routes>
          <Route
            path="/events/:eventId/check-out"
            element={<CheckOutScreen />}
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("button", { name: /complete check-out/i }),
    ).toBeEnabled();
  });

  it("shows a loading state while inventory details are still fetching", async () => {
    vi.mocked(apiFetch).mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(() => {
            resolve({
              ok: true,
              json: async () => ({
                id: "event-1",
                eventType: "Wedding",
                customerName: "Test Customer",
                venue: "Main Hall",
                eventDate: "2099-12-31",
                inventory: [
                  {
                    id: "chair",
                    name: "Chair",
                    issuedQty: 5,
                    returnedQty: 0,
                  },
                ],
              }),
            } as any);
          }, 20);
        }),
    );

    render(
      <MemoryRouter initialEntries={["/inventory/missing/event-1"]}>
        <Routes>
          <Route
            path="/inventory/missing/:eventId"
            element={<MissingInventoryScreen />}
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText(/loading inventory details/i)).toBeInTheDocument();
    expect(await screen.findByText(/missing items/i)).toBeInTheDocument();
  });
});
