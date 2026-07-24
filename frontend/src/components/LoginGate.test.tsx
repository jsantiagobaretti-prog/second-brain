import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import LoginGate from "./LoginGate";
import { AuthError, ApiError, listNotes } from "../api";
import { clearStoredCredentials } from "../auth";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");
  return { ...actual, listNotes: vi.fn() };
});

const mockedListNotes = vi.mocked(listNotes);

afterEach(() => {
  clearStoredCredentials();
});

describe("LoginGate", () => {
  it("renders children directly when the backend doesn't require auth", async () => {
    mockedListNotes.mockResolvedValueOnce([]);

    render(
      <LoginGate>
        <p>protected content</p>
      </LoginGate>,
    );

    expect(await screen.findByText("protected content")).toBeInTheDocument();
  });

  it("shows a login form when the backend responds with 401", async () => {
    mockedListNotes.mockRejectedValueOnce(new AuthError("Invalid or missing credentials"));

    render(
      <LoginGate>
        <p>protected content</p>
      </LoginGate>,
    );

    expect(await screen.findByLabelText(/username/i)).toBeInTheDocument();
    expect(screen.queryByText("protected content")).not.toBeInTheDocument();
  });

  it("shows an unreachable error with a retry button on a non-auth failure", async () => {
    mockedListNotes.mockRejectedValueOnce(new ApiError("Couldn't reach the backend."));
    mockedListNotes.mockResolvedValueOnce([]);

    render(
      <LoginGate>
        <p>protected content</p>
      </LoginGate>,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't reach the backend.");
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));

    expect(await screen.findByText("protected content")).toBeInTheDocument();
  });

  it("logs in successfully with correct credentials", async () => {
    mockedListNotes.mockRejectedValueOnce(new AuthError("Invalid or missing credentials"));
    mockedListNotes.mockResolvedValueOnce([]);

    render(
      <LoginGate>
        <p>protected content</p>
      </LoginGate>,
    );

    await userEvent.type(await screen.findByLabelText(/username/i), "alice");
    await userEvent.type(screen.getByLabelText(/password/i), "s3cret");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByText("protected content")).toBeInTheDocument();
  });

  it("shows an error and stays on the form after incorrect credentials", async () => {
    mockedListNotes.mockRejectedValueOnce(new AuthError("Invalid or missing credentials"));
    mockedListNotes.mockRejectedValueOnce(new AuthError("Invalid or missing credentials"));

    render(
      <LoginGate>
        <p>protected content</p>
      </LoginGate>,
    );

    await userEvent.type(await screen.findByLabelText(/username/i), "alice");
    await userEvent.type(screen.getByLabelText(/password/i), "wrong");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/incorrect username or password/i);
    expect(screen.queryByText("protected content")).not.toBeInTheDocument();
  });
});
