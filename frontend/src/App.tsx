import { useCallback, useEffect, useState } from "react";
import "./App.css";
import NoteForm from "./components/NoteForm";
import SearchPanel from "./components/SearchPanel";
import GraphView from "./components/GraphView";
import NoteDetailModal from "./components/NoteDetailModal";
import { ApiError, listNotes } from "./api";
import { truncate } from "./truncate";
import type { Note, NoteDetail } from "./types";

function App() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [status, setStatus] = useState<"loading" | "idle" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [selectedNote, setSelectedNote] = useState<NoteDetail | null>(null);

  const loadNotes = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      const fetched = await listNotes();
      setNotes(fetched);
      setStatus("idle");
    } catch (err) {
      setStatus("error");
      setError(err instanceof ApiError ? err.message : "Failed to load notes.");
    }
  }, []);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  function handleNoteAdded(note: Note) {
    setNotes((prev) => [...prev, note]);
    setRefreshSignal((n) => n + 1);
  }

  return (
    <div className="app">
      <header>
        <h1>Second Brain</h1>
        <p className="subtitle">Semantic search and topic clustering over your notes.</p>
      </header>

      <main>
        <div className="column">
          <NoteForm onNoteAdded={handleNoteAdded} />
          <SearchPanel onResultClick={setSelectedNote} />
        </div>

        <div className="column wide">
          <GraphView refreshSignal={refreshSignal} onNodeClick={setSelectedNote} />

          <section className="notes-list">
            <h2>All notes ({notes.length})</h2>
            {status === "loading" && notes.length === 0 && <p>Loading notes...</p>}
            {status === "error" && (
              <p role="alert" className="error-message">
                {error}
              </p>
            )}
            {status !== "error" && notes.length === 0 && status !== "loading" && (
              <p className="empty-state">No notes yet. Add one to get started.</p>
            )}
            <ul>
              {notes.map((note) => (
                <li key={note.id} title={note.text} onClick={() => setSelectedNote(note)}>
                  {truncate(note.text)}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>

      <NoteDetailModal note={selectedNote} onClose={() => setSelectedNote(null)} />
    </div>
  );
}

export default App;
