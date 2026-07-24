import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import GraphView from "./GraphView";
import { ApiError, getGraph } from "../api";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");
  return { ...actual, getGraph: vi.fn() };
});

// react-force-graph-2d renders to a real <canvas>, which jsdom doesn't implement
// (no 2d context). Stub it with something that exposes the data it was given,
// plus a button per node that fires onNodeClick, so tests can assert on wiring
// instead of pixels.
vi.mock("react-force-graph-2d", () => ({
  default: (props: {
    graphData: { nodes: { id: number; text: string; created_at: string; cluster_id: number | null }[]; links: unknown[] };
    onNodeClick?: (node: unknown) => void;
  }) => (
    <div data-testid="force-graph-stub">
      nodes:{props.graphData.nodes.length} links:{props.graphData.links.length}
      {props.graphData.nodes.map((node) => (
        <button key={node.id} onClick={() => props.onNodeClick?.(node)}>
          node-{node.id}
        </button>
      ))}
    </div>
  ),
}));

const mockedGetGraph = vi.mocked(getGraph);

describe("GraphView", () => {
  it("shows an empty state when there are no notes", async () => {
    mockedGetGraph.mockResolvedValueOnce({ nodes: [], edges: [], k: 0, silhouette_score: null });

    render(<GraphView refreshSignal={0} onNodeClick={vi.fn()} />);

    expect(await screen.findByText(/add at least a couple of notes/i)).toBeInTheDocument();
  });

  it("renders the graph once data loads, with a legend showing note counts per topic", async () => {
    mockedGetGraph.mockResolvedValueOnce({
      nodes: [
        { id: 1, text: "a", created_at: "now", cluster_id: 0 },
        { id: 2, text: "b", created_at: "now", cluster_id: 0 },
        { id: 3, text: "c", created_at: "now", cluster_id: 1 },
      ],
      edges: [{ source: 1, target: 2, weight: 0.9 }],
      k: 2,
      silhouette_score: 0.5,
    });

    render(<GraphView refreshSignal={0} onNodeClick={vi.fn()} />);

    const stub = await screen.findByTestId("force-graph-stub");
    expect(stub).toHaveTextContent("nodes:3 links:1");
    expect(screen.getByText(/Topic 0.*\(2\)/)).toBeInTheDocument();
    expect(screen.getByText(/Topic 1.*\(1\)/)).toBeInTheDocument();
  });

  it("shows an error message when the graph fails to load", async () => {
    mockedGetGraph.mockRejectedValueOnce(new ApiError("graph fetch failed"));

    render(<GraphView refreshSignal={0} onNodeClick={vi.fn()} />);

    expect(await screen.findByRole("alert")).toHaveTextContent("graph fetch failed");
  });

  it("re-fetches when the refresh button is clicked", async () => {
    mockedGetGraph.mockResolvedValue({
      nodes: [{ id: 1, text: "a", created_at: "now", cluster_id: null }],
      edges: [],
      k: 0,
      silhouette_score: null,
    });

    render(<GraphView refreshSignal={0} onNodeClick={vi.fn()} />);
    await screen.findByTestId("force-graph-stub");
    expect(mockedGetGraph).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole("button", { name: /refresh/i }));

    expect(mockedGetGraph).toHaveBeenCalledTimes(2);
  });

  it("calls onNodeClick with the full note when a node is clicked", async () => {
    mockedGetGraph.mockResolvedValueOnce({
      nodes: [{ id: 7, text: "full note text", created_at: "2026-01-01", cluster_id: 3 }],
      edges: [],
      k: 1,
      silhouette_score: 0.2,
    });
    const onNodeClick = vi.fn();

    render(<GraphView refreshSignal={0} onNodeClick={onNodeClick} />);
    await userEvent.click(await screen.findByRole("button", { name: "node-7" }));

    expect(onNodeClick).toHaveBeenCalledWith({
      id: 7,
      text: "full note text",
      created_at: "2026-01-01",
      cluster_id: 3,
    });
  });
});
