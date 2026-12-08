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
        <div className="screen">
          <div className="panel crash">
            <h1>Something went wrong on this screen.</h1>
            <p className="muted">The rest of the app still works. Try another input, or reset this screen.</p>
            <button type="button" className="btn btn-accent" onClick={() => this.setState({ error: null })}>
              Reset screen
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
