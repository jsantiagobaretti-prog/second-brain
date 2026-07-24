import { useEffect, useMemo, useRef, useState } from "react";
import ForceGraph2D from "react-force-graph-2d";
import type { ForceGraphMethods, NodeObject } from "react-force-graph-2d";
import { ApiError, getGraph } from "../api";
import { truncate } from "../truncate";
import type { GraphResponse, NoteDetail } from "../types";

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
const DIMMED_COLOR = "#d5d5d5";

type GraphNodeDatum = { text: string; created_at: string; cluster_id: number | null };
type GraphLinkDatum = { weight: number };

interface GraphViewProps {
  refreshSignal: number;
  onNodeClick: (note: NoteDetail) => void;
}

function clusterColor(clusterId: number | null | undefined): string {
  return clusterId === null || clusterId === undefined
    ? NO_CLUSTER_COLOR
    : CLUSTER_COLORS[clusterId % CLUSTER_COLORS.length];
}

export default function GraphView({ refreshSignal, onNodeClick }: GraphViewProps) {
  const [data, setData] = useState<GraphResponse | null>(null);
  const [status, setStatus] = useState<"loading" | "idle" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<ForceGraphMethods<NodeObject<GraphNodeDatum>> | undefined>(undefined);
  const hasAutoZoomed = useRef(false);
  const [dimensions, setDimensions] = useState({ width: 600, height: 500 });

  async function load() {
    setStatus("loading");
    setError(null);
    hasAutoZoomed.current = false;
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
        created_at: n.created_at,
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

  // Which node ids are direct neighbors of the hovered node, so hovering can
  // highlight a note's connections and dim the rest of the graph instead of
  // leaving every note and edge visually competing for attention at once.
  const neighborIds = useMemo(() => {
    if (hoveredId === null) return null;
    const neighbors = new Set<number>([hoveredId]);
    for (const link of graphData.links) {
      if (link.source === hoveredId) neighbors.add(link.target);
      if (link.target === hoveredId) neighbors.add(link.source);
    }
    return neighbors;
  }, [hoveredId, graphData.links]);

  const clusterCounts = useMemo(() => {
    const counts = new Map<number | null, number>();
    for (const node of data?.nodes ?? []) {
      counts.set(node.cluster_id, (counts.get(node.cluster_id) ?? 0) + 1);
    }
    return counts;
  }, [data]);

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
        <>
          <div className="graph-legend">
            {[...clusterCounts.keys()]
              .sort((a, b) => (a ?? -1) - (b ?? -1))
              .map((clusterId) => (
                <span key={clusterId ?? "none"} className="legend-item">
                  <span
                    className="legend-dot"
                    style={{ backgroundColor: clusterColor(clusterId) }}
                  />
                  {clusterId === null ? "Unclustered" : `Topic ${clusterId}`} (
                  {clusterCounts.get(clusterId)})
                </span>
              ))}
          </div>
          <p className="graph-hint">
            Hover a note to highlight its connections. Click a note to read it in full.
          </p>
        </>
      )}

      {status !== "error" && data && data.nodes.length > 0 && (
        <div ref={containerRef} className="graph-canvas" data-testid="graph-canvas">
          <ForceGraph2D<GraphNodeDatum, GraphLinkDatum>
            ref={fgRef}
            graphData={graphData}
            width={dimensions.width}
            height={dimensions.height}
            nodeLabel={(node) => truncate(node.text, 150)}
            nodeColor={(node: NodeObject<GraphNodeDatum>) =>
              neighborIds && !neighborIds.has(node.id as number)
                ? DIMMED_COLOR
                : clusterColor(node.cluster_id)
            }
            cooldownTime={2000}
            linkWidth={(link) => Math.max(1, (link.weight ?? 0) * 4)}
            linkColor={(link) => {
              if (!neighborIds) return "rgba(150, 150, 150, 0.5)";
              const { source, target } = link;
              const sourceId = typeof source === "object" ? source.id : source;
              const targetId = typeof target === "object" ? target.id : target;
              const isHighlighted = sourceId === hoveredId || targetId === hoveredId;
              return isHighlighted ? "rgba(79, 140, 255, 0.9)" : "rgba(150, 150, 150, 0.15)";
            }}
            onNodeHover={(node) => setHoveredId((node?.id as number) ?? null)}
            onNodeClick={(node) =>
              onNodeClick({
                id: node.id as number,
                text: node.text,
                created_at: node.created_at,
                cluster_id: node.cluster_id,
              })
            }
            onEngineStop={() => {
              if (!hasAutoZoomed.current) {
                fgRef.current?.zoomToFit(400, 40);
                hasAutoZoomed.current = true;
              }
            }}
          />
        </div>
      )}
    </section>
  );
}
