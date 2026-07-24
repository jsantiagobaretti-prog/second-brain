export interface Note {
  id: number;
  text: string;
  created_at: string;
  cluster_id: number | null;
}

export interface SearchResult {
  id: number;
  text: string;
  created_at: string;
  cluster_id: number | null;
  score: number;
}

export interface SearchResponse {
  query: string;
  results: SearchResult[];
}

export interface GraphNode {
  id: number;
  text: string;
  created_at: string;
  cluster_id: number | null;
}

export interface GraphEdge {
  source: number;
  target: number;
  weight: number;
}

export interface GraphResponse {
  nodes: GraphNode[];
  edges: GraphEdge[];
  k: number;
  silhouette_score: number | null;
}

/** Common shape for anything clickable-to-view-full-text: a Note, a
 * SearchResult, or a GraphNode. `score` is only present when opened from a
 * search result. */
export interface NoteDetail {
  id: number;
  text: string;
  created_at: string;
  cluster_id: number | null;
  score?: number;
}
