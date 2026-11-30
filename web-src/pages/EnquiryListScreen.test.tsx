import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EnquiryListScreen } from "./EnquiryListScreen";
import apiFetch from "../utils/api";

vi.mock("../AuthContext", () => ({
  useAuth: () => ({ isAdmin: true }),
}));

vi.mock("../utils/api", () => ({
  default: vi.fn(),
}));

vi.mock("../components/DateRangeFilter", () => ({
  default: () => null,
}));

describe("EnquiryListScreen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiFetch).mockResolvedValue({
      json: async () => [
        {
          id: "past-enquiry",
          eventSource: "Enquiry",
          eventDate: "2020-01-15",
          eventType: "Wedding",
          customerName: "Past Customer",
          phone: "9876543210",
          venue: "Main Hall",
          rooms: [],
        },
      ],
    } as Response);
  });

  it("shows enquiries with event dates in the past", async () => {
    render(
      <MemoryRouter initialEntries={["/enquiries"]}>
        <EnquiryListScreen />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Past Customer")).toBeInTheDocument();
  });

  it("orders enquiries by last update, falling back to creation date", async () => {
    vi.mocked(apiFetch).mockResolvedValue({
      json: async () => [
        {
          id: "created-later",
          eventSource: "Enquiry",
          eventDate: "2020-01-15",
          eventType: "Wedding",
          customerName: "Created later",
          phone: "9876543210",
          venue: "Main Hall",
          rooms: [],
          createdAt: "2026-03-20T10:00:00.000Z",
        },
        {
          id: "updated-most-recently",
          eventSource: "Enquiry",
          eventDate: "2030-01-15",
          eventType: "Wedding",
          customerName: "Updated most recently",
          phone: "9876543210",
          venue: "Main Hall",
          rooms: [],
          createdAt: "2026-03-01T10:00:00.000Z",
          updatedAt: "2026-04-01T10:00:00.000Z",
        },
        {
          id: "created-earliest",
          eventSource: "Enquiry",
          eventDate: "2040-01-15",
          eventType: "Wedding",
          customerName: "Created earliest",
          phone: "9876543210",
          venue: "Main Hall",
          rooms: [],
          createdAt: "2026-03-01T09:00:00.000Z",
        },
      ],
    } as Response);

    const { container } = render(
      <MemoryRouter initialEntries={["/enquiries"]}>
        <EnquiryListScreen />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Updated most recently")).toBeInTheDocument();
    const cards = container.querySelectorAll(".enquiry-card");
    expect(cards[0]).toHaveTextContent("Updated most recently");
    expect(cards[1]).toHaveTextContent("Created later");
    expect(cards[2]).toHaveTextContent("Created earliest");
  });
});
