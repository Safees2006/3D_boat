import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ViewerErrorBoundaryProps {
    children: ReactNode;
    onRetry?: () => void;
    onError?: (message: string) => void;
}

interface ViewerErrorBoundaryState {
    hasError: boolean;
    errorMessage: string;
}

export class ViewerErrorBoundary extends Component<ViewerErrorBoundaryProps, ViewerErrorBoundaryState> {
    public state: ViewerErrorBoundaryState = {
        hasError: false,
        errorMessage: '',
    };

    public static getDerivedStateFromError(error: Error): ViewerErrorBoundaryState {
        return {
            hasError: true,
            errorMessage: error.message || 'Unable to load the 3D fishing boat model.',
        };
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
        console.error('3D Boat Viewer Error:', error, errorInfo);
        this.props.onError?.(error.message || 'Unable to load the 3D fishing boat model.');
    }

    private handleRetry = (): void => {
        this.setState({ hasError: false, errorMessage: '' });
        this.props.onRetry?.();
    };

    public render(): ReactNode {
        if (this.state.hasError) {
            return (
                <div className="flex h-full min-h-0 w-full flex-col items-center justify-center gap-3 overflow-y-auto bg-slate-950/95 p-4 text-center text-slate-100 sm:gap-4 sm:p-6">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-rose-500/15 text-rose-400 sm:size-12">
                        <AlertTriangle className="size-5 sm:size-6" />
                    </div>
                    <div className="max-w-md space-y-1">
                        <h3 className="text-sm font-semibold text-white sm:text-base">3D Model Failed to Load</h3>
                        <p className="break-words text-xs text-slate-300 sm:text-sm">{this.state.errorMessage}</p>
                    </div>
                    <button
                        type="button"
                        onClick={this.handleRetry}
                        className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-medium text-white transition hover:bg-sky-400 sm:text-sm"
                    >
                        <RotateCcw className="size-4" />
                        Retry 3D Viewer
                    </button>
                </div>
            );
        }

        return this.props.children;
    }
}
