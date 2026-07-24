import { useState } from "react";
import type { FormEvent } from "react";
import { ApiError, searchNotes } from "../api";
import { truncate } from "../truncate";
import type { SearchResult } from "../types";

interface SearchPanelProps {
  onResultClick: (result: SearchResult) => void;
}

export default function SearchPanel({ onResultClick }: SearchPanelProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    setStatus("loading");
    setError(null);
    try {
      const response = await searchNotes(trimmed);
      setResults(response.results);
      setStatus("idle");
    } catch (err) {
      setStatus("error");
      setError(err instanceof ApiError ? err.message : "Search failed.");
    }
  }

  return (
    <section className="search-panel">
      <h2>Search</h2>
      <form onSubmit={handleSubmit}>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by meaning..."
          aria-label="Search query"
        />
        <button type="submit" disabled={status === "loading" || !query.trim()}>
          {status === "loading" ? "Searching..." : "Search"}
        </button>
      </form>

      {status === "error" && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}

      {results !== null && status !== "error" && (
        <ul className="search-results">
          {results.length === 0 && <li className="empty-state">No matching notes yet.</li>}
          {results.map((result) => (
            <li key={result.id} title={result.text} onClick={() => onResultClick(result)}>
              <span className="score">{result.score.toFixed(2)}</span>
              <p>{truncate(result.text)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
