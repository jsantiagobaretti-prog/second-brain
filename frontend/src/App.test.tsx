import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { ApiError, getGraph, ingestNote, listNotes } from "./api";

vi.mock("./api", async () => {
  const actual = await vi.importActual<typeof import("./api")>("./api");
  return {
    ...actual,
    listNotes: vi.fn(),
    ingestNote: vi.fn(),
    getGraph: vi.fn(),
  };
});

vi.mock("react-force-graph-2d", () => ({
  default: () => <div data-testid="force-graph-stub" />,
}));

const mockedListNotes = vi.mocked(listNotes);
const mockedIngestNote = vi.mocked(ingestNote);
const mockedGetGraph = vi.mocked(getGraph);

beforeEach(() => {
  mockedGetGraph.mockResolvedValue({ nodes: [], edges: [], k: 0, silhouette_score: null });
});

describe("App", () => {
  it("loads and displays existing notes on mount", async () => {
    mockedListNotes.mockResolvedValueOnce([
      { id: 1, text: "first note", created_at: "now", cluster_id: null },
      { id: 2, text: "second note", created_at: "now", cluster_id: null },
    ]);

    render(<App />);

    expect(await screen.findByText("first note")).toBeInTheDocument();
    expect(screen.getByText("second note")).toBeInTheDocument();
    expect(screen.getByText("All notes (2)")).toBeInTheDocument();
  });

  it("shows an error state when the initial notes fetch fails", async () => {
    mockedListNotes.mockRejectedValueOnce(new ApiError("notes fetch failed"));

    render(<App />);

    expect(await screen.findByRole("alert")).toHaveTextContent("notes fetch failed");
  });

  it("adding a note through the form appends it to the notes list", async () => {
    mockedListNotes.mockResolvedValueOnce([]);
    mockedIngestNote.mockResolvedValueOnce({
      id: 5,
      text: "brand new note",
      created_at: "now",
      cluster_id: null,
    });

    render(<App />);
    await screen.findByText("All notes (0)");

    await userEvent.type(screen.getByLabelText(/note text/i), "brand new note");
    await userEvent.click(screen.getByRole("button", { name: /save note/i }));

    expect(await screen.findByText("brand new note")).toBeInTheDocument();
    expect(screen.getByText("All notes (1)")).toBeInTheDocument();
  });

  it("clicking a note in the notes list opens the full note detail", async () => {
    mockedListNotes.mockResolvedValueOnce([
      { id: 1, text: "a fairly short note", created_at: "2026-01-01T00:00:00Z", cluster_id: 2 },
    ]);

    render(<App />);
    await userEvent.click(await screen.findByText("a fairly short note"));

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("a fairly short note");
    expect(dialog).toHaveTextContent("Topic 2");
  });
});
