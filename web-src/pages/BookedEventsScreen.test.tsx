import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import apiFetch from "../utils/api";
import { BookedEventsScreen } from "./BookedEventsScreen";

vi.mock("../AuthContext", () => ({
  useAuth: () => ({ isAdmin: true, user: { roleId: 1 } }),
}));

vi.mock("../utils/api", () => ({
  default: vi.fn(),
}));

vi.mock("../components/DateRangeFilter", () => ({
  default: () => null,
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

describe("BookedEventsScreen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiFetch).mockResolvedValue({
      json: async () => [
        booking("grace-day", "Grace day event", -1),
        booking("pending", "Pending event", -2),
        booking("upcoming", "Upcoming event", 2),
      ],
    } as Response);
  });

  it("keeps events booked through the day after and excludes older events", async () => {
    render(
      <MemoryRouter>
        <BookedEventsScreen />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Grace day event")).toBeInTheDocument();
    expect(screen.getByText("Upcoming event")).toBeInTheDocument();
    expect(screen.queryByText("Pending event")).not.toBeInTheDocument();
  });
});
