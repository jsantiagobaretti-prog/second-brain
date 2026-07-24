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
// (no 2d context). Stub it with something that exposes the data it was given so
// tests can assert on wiring instead of pixels.
vi.mock("react-force-graph-2d", () => ({
  default: (props: { graphData: { nodes: unknown[]; links: unknown[] } }) => (
    <div data-testid="force-graph-stub">
      nodes:{props.graphData.nodes.length} links:{props.graphData.links.length}
    </div>
  ),
}));

const mockedGetGraph = vi.mocked(getGraph);

describe("GraphView", () => {
  it("shows an empty state when there are no notes", async () => {
    mockedGetGraph.mockResolvedValueOnce({ nodes: [], edges: [], k: 0, silhouette_score: null });

    render(<GraphView refreshSignal={0} />);

    expect(await screen.findByText(/add at least a couple of notes/i)).toBeInTheDocument();
  });

  it("renders the graph once data loads", async () => {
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

    render(<GraphView refreshSignal={0} />);

    const stub = await screen.findByTestId("force-graph-stub");
    expect(stub).toHaveTextContent("nodes:3 links:1");
    expect(screen.getByText("Topic 0")).toBeInTheDocument();
    expect(screen.getByText("Topic 1")).toBeInTheDocument();
  });

  it("shows an error message when the graph fails to load", async () => {
    mockedGetGraph.mockRejectedValueOnce(new ApiError("graph fetch failed"));

    render(<GraphView refreshSignal={0} />);

    expect(await screen.findByRole("alert")).toHaveTextContent("graph fetch failed");
  });

  it("re-fetches when the refresh button is clicked", async () => {
    mockedGetGraph.mockResolvedValue({
      nodes: [{ id: 1, text: "a", created_at: "now", cluster_id: null }],
      edges: [],
      k: 0,
      silhouette_score: null,
    });

    render(<GraphView refreshSignal={0} />);
    await screen.findByTestId("force-graph-stub");
    expect(mockedGetGraph).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole("button", { name: /refresh/i }));

    expect(mockedGetGraph).toHaveBeenCalledTimes(2);
  });
});
