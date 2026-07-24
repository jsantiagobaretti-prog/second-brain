import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import SearchPanel from "./SearchPanel";
import { ApiError, searchNotes } from "../api";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");
  return { ...actual, searchNotes: vi.fn() };
});

const mockedSearchNotes = vi.mocked(searchNotes);

describe("SearchPanel", () => {
  it("renders ranked results after a successful search", async () => {
    mockedSearchNotes.mockResolvedValueOnce({
      query: "hiking",
      results: [
        {
          id: 1,
          text: "I went hiking in the mountains",
          created_at: "now",
          cluster_id: 0,
          score: 0.82,
        },
        {
          id: 2,
          text: "Trail running is fun too",
          created_at: "now",
          cluster_id: 0,
          score: 0.6,
        },
      ],
    });

    render(<SearchPanel onResultClick={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/search query/i), "hiking");
    await userEvent.click(screen.getByRole("button", { name: /^search$/i }));

    expect(await screen.findByText("I went hiking in the mountains")).toBeInTheDocument();
    expect(screen.getByText("Trail running is fun too")).toBeInTheDocument();
    expect(screen.getByText("0.82")).toBeInTheDocument();
  });

  it("shows an empty state when there are no matches", async () => {
    mockedSearchNotes.mockResolvedValueOnce({ query: "xyz", results: [] });

    render(<SearchPanel onResultClick={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/search query/i), "xyz");
    await userEvent.click(screen.getByRole("button", { name: /^search$/i }));

    expect(await screen.findByText(/no matching notes/i)).toBeInTheDocument();
  });

  it("shows an error message when the search fails", async () => {
    mockedSearchNotes.mockRejectedValueOnce(new ApiError("search failed"));

    render(<SearchPanel onResultClick={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/search query/i), "hiking");
    await userEvent.click(screen.getByRole("button", { name: /^search$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("search failed");
  });

  it("calls onResultClick with the full result when a result is clicked", async () => {
    const result = {
      id: 1,
      text: "I went hiking in the mountains",
      created_at: "now",
      cluster_id: 0,
      score: 0.82,
    };
    mockedSearchNotes.mockResolvedValueOnce({ query: "hiking", results: [result] });
    const onResultClick = vi.fn();

    render(<SearchPanel onResultClick={onResultClick} />);
    await userEvent.type(screen.getByLabelText(/search query/i), "hiking");
    await userEvent.click(screen.getByRole("button", { name: /^search$/i }));
    await userEvent.click(await screen.findByText("I went hiking in the mountains"));

    expect(onResultClick).toHaveBeenCalledWith(result);
  });
});
