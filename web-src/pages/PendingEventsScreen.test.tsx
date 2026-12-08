import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import apiFetch from "../utils/api";
import { PendingEventsScreen } from "./PendingEventsScreen";

vi.mock("../utils/api", () => ({
  default: vi.fn(),
}));

function getLocalDateKey(offsetDays: number) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function booking(id: string, customerName: string, dateOffset: number) {
  return {
    id,
    eventSource: "Booking",
    eventDate: getLocalDateKey(dateOffset),
    eventType: "Wedding",
    customerName,
    venue: "Main Hall",
    rooms: [],
    inventory: [],
    completed: false,
  };
}

describe("PendingEventsScreen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiFetch).mockResolvedValue({
      json: async () => [
        booking("grace-day", "Grace day event", -1),
        booking("pending", "Pending event", -2),
      ],
    } as Response);
  });

  it("shows overdue events starting two days after the event date", async () => {
    render(
      <MemoryRouter>
        <PendingEventsScreen />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Pending event")).toBeInTheDocument();
    expect(screen.queryByText("Grace day event")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "View event" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit event" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Check in" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Check out" })).not.toBeInTheDocument();
  });
});
