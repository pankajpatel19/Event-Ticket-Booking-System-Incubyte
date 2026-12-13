import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AxiosAdapter, AxiosResponse } from "axios";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../App";
import { apiClient } from "../../lib/api-client";
import { queryClient } from "../../lib/query-client";
import type { AuthUser, LoginResponse, UserRole } from "./auth.types";

function makeUser(role: UserRole): AuthUser {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    email: "guest@example.com",
    role,
    createdAt: "2026-12-13T00:00:00.000Z",
  };
}

function renderApp(initialEntry = "/") {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function loginResponse(role: UserRole): LoginResponse {
  return {
    accessToken: "test-access-token",
    tokenType: "Bearer",
    user: makeUser(role),
  };
}

describe("frontend authentication flows", () => {
  const originalAdapter = apiClient.defaults.adapter;

  beforeEach(() => queryClient.clear());
  afterEach(() => {
    vi.restoreAllMocks();
    apiClient.defaults.adapter = originalAdapter;
    queryClient.clear();
  });

  it("redirects unauthenticated dashboard visits to login", async () => {
    renderApp("/dashboard");

    expect(
      await screen.findByRole("heading", {
        name: "Your next great night awaits.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Sign out" }),
    ).not.toBeInTheDocument();
  });

  it("validates registration and submits the backend contract before directing to login", async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(apiClient, "post").mockResolvedValue({
      data: makeUser("USER"),
    } as AxiosResponse<AuthUser>);
    renderApp("/register");

    await user.type(
      screen.getByLabelText("Email address"),
      "guest@example.com",
    );
    await user.type(screen.getByLabelText("Password"), "ticket-pass-123");
    await user.type(
      screen.getByLabelText("Confirm password"),
      "ticket-pass-123",
    );
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Your account is ready. Sign in to continue.",
    );
    expect(post).toHaveBeenCalledWith("/auth/register", {
      email: "guest@example.com",
      password: "ticket-pass-123",
    });
    expect(screen.getByLabelText("Email address")).toHaveValue(
      "guest@example.com",
    );
  });

  it("logs a USER in and shows guest navigation without admin routes", async () => {
    const user = userEvent.setup();
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({
      data: [],
    } as AxiosResponse);
    const post = vi.spyOn(apiClient, "post").mockResolvedValue({
      data: loginResponse("USER"),
    } as AxiosResponse<LoginResponse>);
    renderApp("/admin");

    await user.type(
      screen.getByLabelText("Email address"),
      "guest@example.com",
    );
    await user.type(screen.getByLabelText("Password"), "ticket-pass-123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("heading", {
        name: "Find your next favorite thing.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "My account" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Admin workspace" }),
    ).not.toBeInTheDocument();
    expect(post).toHaveBeenCalledWith("/auth/login", {
      email: "guest@example.com",
      password: "ticket-pass-123",
    });

    get.mockRestore();
    let authorizationHeader: unknown;
    const adapter: AxiosAdapter = async (config) => {
      authorizationHeader = config.headers.get("Authorization");
      return { data: {}, status: 200, statusText: "OK", headers: {}, config };
    };
    apiClient.defaults.adapter = adapter;
    await apiClient.get("/auth/protected-probe");
    expect(authorizationHeader).toBe("Bearer test-access-token");
  });

  it("restricts admin routes and navigation to ADMIN, then logs out", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: [] } as AxiosResponse);
    const post = vi.spyOn(apiClient, "post").mockResolvedValue({
      data: loginResponse("ADMIN"),
    } as AxiosResponse<LoginResponse>);
    renderApp("/login");

    await user.type(
      screen.getByLabelText("Email address"),
      "guest@example.com",
    );
    await user.type(screen.getByLabelText("Password"), "ticket-pass-123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("link", { name: "Admin workspace" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Admin workspace" }));
    expect(
      await screen.findByRole("heading", { name: "Administrator workspace" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(
      await screen.findByRole("heading", {
        name: "Your next great night awaits.",
      }),
    ).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);

    vi.mocked(post).mockResolvedValueOnce({
      data: loginResponse("USER"),
    } as AxiosResponse<LoginResponse>);
    await user.type(
      screen.getByLabelText("Email address"),
      "guest@example.com",
    );
    await user.type(screen.getByLabelText("Password"), "ticket-pass-123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("link", { name: "Admin workspace" }),
      ).not.toBeInTheDocument(),
    );
  });
});
