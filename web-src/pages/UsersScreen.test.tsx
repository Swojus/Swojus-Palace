import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { UsersScreen } from "./UsersScreen";
import apiFetch from "../utils/api";
import { PASSWORD_REQUIREMENTS_MESSAGE } from "../utils/password";

const mockIsAdmin = vi.hoisted(() => ({ value: true }));

vi.mock("../AuthContext", () => ({
  useAuth: () => ({ isAdmin: mockIsAdmin.value }),
}));

vi.mock("../utils/api", () => ({
  default: vi.fn(),
}));

describe("UsersScreen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsAdmin.value = true;
    vi.mocked(apiFetch).mockResolvedValue({
      ok: true,
      json: async () => [
        {
          _id: "manager-1",
          email: "manager@example.com",
          name: "Test Manager",
          roleId: 2,
          isApproved: true,
        },
      ],
    } as Response);
  });

  it("allows an admin to confirm deletion of a manager", async () => {
    render(<UsersScreen />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Delete Test Manager" }),
    );
    expect(await screen.findByText(/permanently delete/i)).toBeInTheDocument();

    vi.mocked(apiFetch).mockImplementation(async (input, init) => {
      if (init?.method === "DELETE") {
        return { ok: true, json: async () => ({ ok: true }) } as Response;
      }
      return {
        ok: true,
        json: async () => [
          {
            _id: "manager-1",
            email: "manager@example.com",
            name: "Test Manager",
            roleId: 2,
            isApproved: true,
          },
        ],
      } as Response;
    });

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith("/api/users/manager-1", {
        method: "DELETE",
      });
      expect(screen.queryByText("Test Manager")).not.toBeInTheDocument();
    });
  });

  it("does not show delete actions to non-admin users", async () => {
    mockIsAdmin.value = false;
    render(<UsersScreen />);

    expect(await screen.findByText("Test Manager")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Delete Test Manager" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: "Reset password for Test Manager",
      }),
    ).not.toBeInTheDocument();
  });

  it("allows an admin to reset a manager password", async () => {
    render(<UsersScreen />);

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Reset password for Test Manager",
      }),
    );
    expect(
      await screen.findByRole("heading", { name: "Reset password" }),
    ).toBeInTheDocument();

    fireEvent.change(await screen.findByLabelText(/^new password/i), {
      target: { value: "new-password-123" },
    });
    fireEvent.change(await screen.findByLabelText(/^confirm new password/i), {
      target: { value: "new-password-123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Reset password" }));

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        "/api/users/manager-1/reset-password",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: "new-password-123" }),
        },
      );
    });
    expect(await screen.findByText("Password reset successfully.")).toBeInTheDocument();
  });

  it("shows and hides each password field independently", async () => {
    render(<UsersScreen />);

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Reset password for Test Manager",
      }),
    );

    const newPasswordField = await screen.findByLabelText(/^new password/i);
    const confirmPasswordField = await screen.findByLabelText(
      /^confirm new password/i,
    );
    expect(newPasswordField).toHaveAttribute("type", "password");
    expect(confirmPasswordField).toHaveAttribute("type", "password");

    fireEvent.click(screen.getByRole("button", { name: "Show new password" }));

    expect(newPasswordField).toHaveAttribute("type", "text");
    expect(confirmPasswordField).toHaveAttribute("type", "password");

    fireEvent.click(
      screen.getByRole("button", { name: "Show confirm password" }),
    );

    expect(newPasswordField).toHaveAttribute("type", "text");
    expect(confirmPasswordField).toHaveAttribute("type", "text");
  });

  it("requires matching passwords before sending a reset", async () => {
    render(<UsersScreen />);

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Reset password for Test Manager",
      }),
    );
    fireEvent.change(await screen.findByLabelText(/^new password/i), {
      target: { value: "new-password-123" },
    });
    fireEvent.change(await screen.findByLabelText(/^confirm new password/i), {
      target: { value: "different-password-1" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Reset password" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Passwords do not match.",
    );
    expect(apiFetch).toHaveBeenCalledTimes(1);
  });

  it("requires a number and special character for a reset password", async () => {
    render(<UsersScreen />);

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Reset password for Test Manager",
      }),
    );
    fireEvent.change(await screen.findByLabelText(/^new password/i), {
      target: { value: "letters-only" },
    });
    fireEvent.change(await screen.findByLabelText(/^confirm new password/i), {
      target: { value: "letters-only" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Reset password" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      PASSWORD_REQUIREMENTS_MESSAGE,
    );
    expect(apiFetch).toHaveBeenCalledTimes(1);
  });
});
