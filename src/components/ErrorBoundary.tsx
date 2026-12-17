import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Last-resort crash screen. A children's app must never show a blank white
 * page: if any screen throws during render, this boundary catches it and
 * offers a friendly, one-tap way back into the app. Progress is stored in
 * IndexedDB, so a crash never loses saved work.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Hamyar crashed:', error, info.componentStack);
  }

  private resume = () => this.setState({ error: null });

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div dir="rtl" className="flex min-h-screen flex-col items-center justify-center bg-surface px-6 text-center">
        <span className="animate-float text-6xl" aria-hidden="true">
          🛠️
        </span>
        <h1 className="mt-4 text-2xl font-black text-slate-800">مشکلی پیش آمد!</h1>
        <p className="mt-2 max-w-xs text-slate-600">
          نگران نباش؛ پیشرفت تو ذخیره شده است. می‌توانی همین‌جا ادامه بدهی یا برنامه را دوباره باز کنی.
        </p>
        <button
          type="button"
          onClick={this.resume}
          className="mt-6 rounded-2xl bg-primary px-6 py-3 font-black text-white shadow-toy transition active:scale-95"
        >
          ادامه یادگیری
        </button>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-3 rounded-2xl bg-white px-6 py-3 font-black text-slate-600 shadow-card transition active:scale-95"
        >
          باز کردن دوباره برنامه
        </button>
      </div>
    );
  }
}
