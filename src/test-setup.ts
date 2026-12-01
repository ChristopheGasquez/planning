// Browser APIs missing in jsdom, used by the grid. A spec that needs them to answer (sizes, calls)
// sets its own.
globalThis.ResizeObserver ??= class {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
};
HTMLElement.prototype.scrollTo ??= vi.fn();
