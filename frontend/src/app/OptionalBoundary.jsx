import { Component } from 'react';

/**
 * Around a part of a page the page can do without (a share menu, an account menu):
 * if it fails to load or draw, `fallback` (by default nothing) shows instead and the
 * rest of the page stays.
 */
export class OptionalBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children;
  }
}
