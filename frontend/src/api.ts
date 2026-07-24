import type { GraphResponse, Note, SearchResponse } from "./types";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:8000";

export class ApiError extends Error {}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      headers: { "Content-Type": "application/json" },
      ...init,
    });
  } catch {
    throw new ApiError(
      "Couldn't reach the backend. Is the API server running at " + API_BASE_URL + "?",
    );
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = body?.detail;
    const message = Array.isArray(detail)
      ? detail.map((d) => d.msg).join(", ")
      : (detail ?? `Request failed with status ${response.status}`);
    throw new ApiError(message);
  }

  return response.json() as Promise<T>;
}

export function ingestNote(text: string): Promise<Note> {
  return request<Note>("/notes", {
    method: "POST",
    body: JSON.stringify({ text }),
  });
}

export function listNotes(): Promise<Note[]> {
  return request<Note[]>("/notes");
}

export function searchNotes(query: string, topK = 5): Promise<SearchResponse> {
  const params = new URLSearchParams({ q: query, top_k: String(topK) });
  return request<SearchResponse>(`/search?${params.toString()}`);
}

export function getGraph(): Promise<GraphResponse> {
  return request<GraphResponse>("/graph");
}
