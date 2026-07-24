import { useEffect } from "react";
import type { NoteDetail } from "../types";

interface NoteDetailModalProps {
  note: NoteDetail | null;
  onClose: () => void;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString();
}

export default function NoteDetailModal({ note, onClose }: NoteDetailModalProps) {
  useEffect(() => {
    if (!note) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [note, onClose]);

  if (!note) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="Note details"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-meta">
            <span>{formatDate(note.created_at)}</span>
            {note.cluster_id !== null && note.cluster_id !== undefined && (
              <span className="modal-badge">Topic {note.cluster_id}</span>
            )}
            {note.score !== undefined && (
              <span className="modal-badge">match {note.score.toFixed(2)}</span>
            )}
          </div>
          <button type="button" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <p className="modal-text">{note.text}</p>
      </div>
    </div>
  );
}
