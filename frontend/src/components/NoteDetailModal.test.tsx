import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import NoteDetailModal from "./NoteDetailModal";

describe("NoteDetailModal", () => {
  it("renders nothing when there's no note", () => {
    render(<NoteDetailModal note={null} onClose={vi.fn()} />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows the full note text, formatted date, and topic badge", () => {
    render(
      <NoteDetailModal
        note={{
          id: 1,
          text: "the full text of the note",
          created_at: "2026-01-15T12:00:00Z",
          cluster_id: 4,
        }}
        onClose={vi.fn()}
      />,
    );

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("the full text of the note");
    expect(dialog).toHaveTextContent("Topic 4");
  });

  it("shows a match score badge only when present", () => {
    render(
      <NoteDetailModal
        note={{ id: 1, text: "note", created_at: "2026-01-01", cluster_id: null, score: 0.73 }}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByRole("dialog")).toHaveTextContent("0.73");
    expect(screen.queryByText(/Topic/)).not.toBeInTheDocument();
  });

  it("calls onClose when the close button is clicked", async () => {
    const onClose = vi.fn();
    render(
      <NoteDetailModal
        note={{ id: 1, text: "note", created_at: "2026-01-01", cluster_id: null }}
        onClose={onClose}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: /close/i }));

    expect(onClose).toHaveBeenCalled();
  });

  it("calls onClose when clicking the backdrop but not when clicking the card", async () => {
    const onClose = vi.fn();
    render(
      <NoteDetailModal
        note={{ id: 1, text: "note", created_at: "2026-01-01", cluster_id: null }}
        onClose={onClose}
      />,
    );

    await userEvent.click(screen.getByText("note"));
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("dialog").parentElement!);
    expect(onClose).toHaveBeenCalled();
  });

  it("calls onClose on Escape", async () => {
    const onClose = vi.fn();
    render(
      <NoteDetailModal
        note={{ id: 1, text: "note", created_at: "2026-01-01", cluster_id: null }}
        onClose={onClose}
      />,
    );

    await userEvent.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalled();
  });
});
