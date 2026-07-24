import { useState } from "react";
import type { FormEvent } from "react";
import { ApiError, ingestNote } from "../api";
import type { Note } from "../types";

interface NoteFormProps {
  onNoteAdded: (note: Note) => void;
}

export default function NoteForm({ onNoteAdded }: NoteFormProps) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;

    setStatus("loading");
    setError(null);
    try {
      const note = await ingestNote(trimmed);
      onNoteAdded(note);
      setText("");
      setStatus("idle");
    } catch (err) {
      setStatus("error");
      setError(err instanceof ApiError ? err.message : "Failed to save note.");
    }
  }

  return (
    <form className="note-form" onSubmit={handleSubmit}>
      <h2>Add a note</h2>
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Paste or write a note..."
        rows={5}
        disabled={status === "loading"}
        aria-label="Note text"
      />
      <button type="submit" disabled={status === "loading" || !text.trim()}>
        {status === "loading" ? "Saving..." : "Save note"}
      </button>
      {status === "error" && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
    </form>
  );
}
