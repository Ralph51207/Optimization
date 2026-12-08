import { Component, type ReactNode } from 'react';

/** Last line of defence: never show a white screen. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="page crash">
          <h1>Something went wrong on this page.</h1>
          <p>The other pages still work. Try a different input, or reload this page.</p>
          <button type="button" className="btn btn-primary" onClick={() => this.setState({ error: null })}>
            Reload this page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
