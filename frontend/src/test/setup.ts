import "@testing-library/jest-dom/vitest";

// jsdom doesn't implement ResizeObserver; GraphView uses it to size the canvas.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
(globalThis as unknown as { ResizeObserver: typeof ResizeObserverStub }).ResizeObserver =
  ResizeObserverStub;
