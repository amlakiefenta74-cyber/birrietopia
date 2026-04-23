import React from 'react';
import { AlertTriangle, RotateCcw, Trash2, Home } from 'lucide-react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('[ErrorBoundary] Caught:', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleClearAndReload = () => {
    try {
      const keys = Object.keys(localStorage).filter(k => k.startsWith('birrietopia_'));
      keys.forEach(k => localStorage.removeItem(k));
    } catch { /* ignore */ }
    window.location.reload();
  };

  handleGoHome = () => {
    this.setState({ hasError: false, error: null });
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center p-6">
          <div className="max-w-md w-full text-center space-y-6">
            <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mx-auto">
              <AlertTriangle className="text-destructive" size={32} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground mb-2">Something went wrong</h1>
              <p className="text-sm text-muted-foreground mb-1">ችግር ተፈጥሯል</p>
              <p className="text-xs text-muted-foreground font-mono bg-muted p-2 rounded mt-3 break-all">
                {this.state.error?.message || 'Unknown error'}
              </p>
            </div>
            <div className="space-y-3">
              <button
                onClick={this.handleReload}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-primary text-primary-foreground rounded-xl font-medium"
              >
                <RotateCcw size={18} />
                Reload App / እንደገና ጀምር
              </button>
              <button
                onClick={this.handleGoHome}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-secondary text-secondary-foreground rounded-xl font-medium"
              >
                <Home size={18} />
                Go to Dashboard / ወደ ዋና ገጽ
              </button>
              <button
                onClick={this.handleClearAndReload}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 border border-destructive/30 text-destructive rounded-xl font-medium text-sm"
              >
                <Trash2 size={16} />
                Reset All Data / ሁሉንም ዳታ ሰርዝ
              </button>
              <p className="text-xs text-muted-foreground">
                Reset will delete all local data and start fresh.
              </p>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
