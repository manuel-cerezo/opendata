import { Component, lazy, type ComponentProps, type ComponentType, type ReactNode } from "react";
import { trackError } from "@/lib/analytics";
import { importWithReload } from "@/lib/lazyWithReload";

/**
 * Like `React.lazy`, for a chart (or any other part) loaded later inside a
 * page. After a new deploy its old chunk is gone: it reloads the page once, as
 * the routes do, and if that already happened it shows a notice with a button
 * to reload in place of the chart, so the rest of the page keeps working.
 * Wrap it in `Suspense` as usual.
 */
// Any props, as in React.lazy.
export function lazyChart<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
): ComponentType<ComponentProps<T>> {
  type P = ComponentProps<T>;
  const Lazy = lazy(() => importWithReload(factory)) as unknown as ComponentType<P>;

  function LazyChart(props: P) {
    return (
      <ChartBoundary>
        <Lazy {...props} />
      </ChartBoundary>
    );
  }

  return LazyChart;
}

class ChartBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    trackError(error);
  }

  render() {
    return this.state.failed ? <ChartUnavailable /> : this.props.children;
  }
}

function ChartUnavailable() {
  return (
    <div className="sv-empty sv-empty--error sv-empty--center" role="alert">
      <p className="sv-empty__title">No se ha podido cargar el gráfico</p>
      <p className="sv-empty__text">Puede que haya una versión nueva de la web. Recarga la página para verlo.</p>
      <div className="sv-empty__actions">
        <button type="button" onClick={() => window.location.reload()} className="sv-btn sv-btn--secondary sv-btn--sm">
          Recargar
        </button>
      </div>
    </div>
  );
}
