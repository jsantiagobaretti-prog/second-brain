import { useEffect, useMemo, useRef, useState } from "react";
import ForceGraph2D from "react-force-graph-2d";
import type { NodeObject } from "react-force-graph-2d";
import { ApiError, getGraph } from "../api";
import { truncate } from "../truncate";
import type { GraphResponse } from "../types";

const CLUSTER_COLORS = [
  "#4f8cff",
  "#ff6b6b",
  "#4caf50",
  "#ffb347",
  "#9b59b6",
  "#1abc9c",
  "#e91e63",
  "#795548",
];
const NO_CLUSTER_COLOR = "#999999";

type GraphNodeDatum = { text: string; cluster_id: number | null };
type GraphLinkDatum = { weight: number };

interface GraphViewProps {
  refreshSignal: number;
}

export default function GraphView({ refreshSignal }: GraphViewProps) {
  const [data, setData] = useState<GraphResponse | null>(null);
  const [status, setStatus] = useState<"loading" | "idle" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 600, height: 500 });

  async function load() {
    setStatus("loading");
    setError(null);
    try {
      const graph = await getGraph();
      setData(graph);
      setStatus("idle");
    } catch (err) {
      setStatus("error");
      setError(err instanceof ApiError ? err.message : "Failed to load graph.");
    }
  }

  useEffect(() => {
    load();
    // refreshSignal changes intentionally re-trigger this fetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshSignal]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setDimensions({ width, height });
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Memoized on `data` alone (not `dimensions`) so a resize doesn't hand
  // react-force-graph a new object reference and make it re-settle the
  // physics simulation for data that hasn't actually changed.
  const graphData = useMemo(
    () => ({
      nodes: (data?.nodes ?? []).map((n) => ({
        id: n.id,
        text: n.text,
        cluster_id: n.cluster_id,
      })),
      links: (data?.edges ?? []).map((e) => ({
        source: e.source,
        target: e.target,
        weight: e.weight,
      })),
    }),
    [data],
  );

  return (
    <section className="graph-view">
      <div className="graph-header">
        <h2>Note graph</h2>
        <button onClick={load} disabled={status === "loading"}>
          {status === "loading" ? "Loading..." : "Refresh"}
        </button>
      </div>

      {status === "error" && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}

      {status !== "error" && data && data.nodes.length === 0 && (
        <p className="empty-state">Add at least a couple of notes to see the graph.</p>
      )}

      {status !== "error" && data && data.nodes.length > 0 && (
        <div className="graph-legend">
          {[...new Set(data.nodes.map((n) => n.cluster_id))]
            .sort((a, b) => (a ?? -1) - (b ?? -1))
            .map((clusterId) => (
              <span key={clusterId ?? "none"} className="legend-item">
                <span
                  className="legend-dot"
                  style={{
                    backgroundColor:
                      clusterId === null
                        ? NO_CLUSTER_COLOR
                        : CLUSTER_COLORS[clusterId % CLUSTER_COLORS.length],
                  }}
                />
                {clusterId === null ? "Unclustered" : `Topic ${clusterId}`}
              </span>
            ))}
        </div>
      )}

      {status !== "error" && data && data.nodes.length > 0 && (
        <div ref={containerRef} className="graph-canvas" data-testid="graph-canvas">
          <ForceGraph2D<GraphNodeDatum, GraphLinkDatum>
            graphData={graphData}
            width={dimensions.width}
            height={dimensions.height}
            nodeLabel={(node) => truncate(node.text, 150)}
            nodeColor={(node: NodeObject<GraphNodeDatum>) =>
              node.cluster_id === null || node.cluster_id === undefined
                ? NO_CLUSTER_COLOR
                : CLUSTER_COLORS[node.cluster_id % CLUSTER_COLORS.length]
            }
            linkWidth={(link) => Math.max(1, (link.weight ?? 0) * 4)}
            linkColor={() => "rgba(150, 150, 150, 0.5)"}
          />
        </div>
      )}
    </section>
  );
}
