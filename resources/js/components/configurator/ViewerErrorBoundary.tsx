import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ViewerErrorBoundaryProps {
    children: ReactNode;
    onRetry?: () => void;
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
    }

    private handleRetry = (): void => {
        this.setState({ hasError: false, errorMessage: '' });
        this.props.onRetry?.();
    };

    public render(): ReactNode {
        if (this.state.hasError) {
            return (
                <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-slate-950/95 p-6 text-center text-slate-100">
                    <div className="flex size-12 items-center justify-center rounded-full bg-rose-500/15 text-rose-400">
                        <AlertTriangle className="size-6" />
                    </div>
                    <div className="max-w-md space-y-1.5">
                        <h3 className="text-base font-semibold text-white">3D Model Failed to Load</h3>
                        <p className="text-sm text-slate-300">{this.state.errorMessage}</p>
                    </div>
                    <button
                        type="button"
                        onClick={this.handleRetry}
                        className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-sky-400"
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
