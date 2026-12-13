"use client";
import React from "react";

/** One broken panel must never blank the whole page: show the error and a retry button instead. */
export default class ErrorBoundary extends React.Component<{ children: React.ReactNode; label?: string }, { err: any }> {
  state = { err: null as any };
  static getDerivedStateFromError(err: any) { return { err }; }
  componentDidCatch(err: any) { console.warn("panel error:", err); }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div className="card inner">
        <b className="bad">This panel hit an error{this.props.label ? ` (${this.props.label})` : ""}.</b>
        <div className="mu" style={{ margin: "6px 0" }}>{String(this.state.err?.message || this.state.err)}</div>
        <button onClick={() => this.setState({ err: null })}>Retry</button>
      </div>
    );
  }
}
