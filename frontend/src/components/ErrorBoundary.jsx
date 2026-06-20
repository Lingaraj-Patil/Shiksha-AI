import { Component } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error("Shiksha AI crashed:", error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-board flex items-center justify-center p-6">
          <div className="bg-board-light border border-red-900/50 rounded-2xl p-8 max-w-md text-center flex flex-col items-center gap-4">
            <AlertTriangle size={40} className="text-red-400" aria-hidden="true" />
            <h1 className="text-chalk font-display font-bold text-xl">Kuch galat ho gaya</h1>
            <p className="text-green-400 font-body text-sm">
              Shiksha AI mein ek unexpected error aaya hai. Page reload karke dobara try karo.
            </p>
            <button
              onClick={this.handleReset}
              className="flex items-center gap-2 bg-saffron-500 hover:bg-saffron-600 text-white font-display font-semibold px-6 py-3 rounded-xl transition-all active:scale-95"
            >
              <RotateCcw size={16} aria-hidden="true" />
              Reload App
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
