import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import NoteForm from "./NoteForm";
import { ApiError, ingestNote } from "../api";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");
  return { ...actual, ingestNote: vi.fn() };
});

const mockedIngestNote = vi.mocked(ingestNote);

describe("NoteForm", () => {
  it("disables submit until text is entered", async () => {
    render(<NoteForm onNoteAdded={vi.fn()} />);

    expect(screen.getByRole("button", { name: /save note/i })).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/note text/i), "hello");

    expect(screen.getByRole("button", { name: /save note/i })).toBeEnabled();
  });

  it("submits the note, calls onNoteAdded, and clears the textarea", async () => {
    const newNote = { id: 1, text: "hello world", created_at: "now", cluster_id: null };
    mockedIngestNote.mockResolvedValueOnce(newNote);
    const onNoteAdded = vi.fn();

    render(<NoteForm onNoteAdded={onNoteAdded} />);
    await userEvent.type(screen.getByLabelText(/note text/i), "hello world");
    await userEvent.click(screen.getByRole("button", { name: /save note/i }));

    await waitFor(() => expect(onNoteAdded).toHaveBeenCalledWith(newNote));
    expect(screen.getByLabelText(/note text/i)).toHaveValue("");
  });

  it("shows an error message when ingestion fails", async () => {
    mockedIngestNote.mockRejectedValueOnce(new ApiError("backend unreachable"));

    render(<NoteForm onNoteAdded={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/note text/i), "hello world");
    await userEvent.click(screen.getByRole("button", { name: /save note/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("backend unreachable");
  });
});
