import React from 'react';
import { FiAlertTriangle, FiRefreshCw, FiHome } from 'react-icons/fi';

export class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    componentDidCatch(error, errorInfo) {
        console.error('UI ErrorBoundary caught:', error, errorInfo);
    }

    handleReset = () => {
        this.setState({ hasError: false, error: null });
        if (this.props.onReset) {
            this.props.onReset();
        }
    };

    render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-[60vh] flex items-center justify-center p-6 bg-gray-50">
                    <div className="max-w-md w-full bg-white rounded-xl border border-red-200 shadow-sm p-6 text-center">
                        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
                            <FiAlertTriangle className="h-6 w-6" />
                        </div>
                        <h2 className="text-lg font-semibold text-gray-900 mb-2">
                            Something went wrong
                        </h2>
                        <p className="text-sm text-gray-600 mb-5">
                            {this.state.error?.message || 'An unexpected rendering error occurred.'}
                        </p>
                        <div className="flex items-center justify-center gap-3">
                            <button
                                onClick={this.handleReset}
                                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition"
                            >
                                <FiRefreshCw className="h-4 w-4" />
                                Try again
                            </button>
                            <a
                                href="/dashboard"
                                className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
                            >
                                <FiHome className="h-4 w-4" />
                                Home
                            </a>
                        </div>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}

export function ErrorState({ title = 'Unable to load content', message, onRetry }) {
    return (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
            <FiAlertTriangle className="mx-auto h-8 w-8 text-red-500 mb-2" />
            <h3 className="text-base font-semibold text-red-900">{title}</h3>
            {message && <p className="mt-1 text-sm text-red-700">{message}</p>}
            {onRetry && (
                <button
                    onClick={onRetry}
                    className="mt-4 inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 transition"
                >
                    <FiRefreshCw className="h-4 w-4" />
                    Retry
                </button>
            )}
        </div>
    );
}

export function CourseGridSkeleton({ count = 6 }) {
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: count }).map((_, idx) => (
                <div key={idx} className="bg-white rounded-xl border border-gray-200 overflow-hidden animate-pulse">
                    <div className="h-28 bg-gray-200" />
                    <div className="p-4 space-y-3">
                        <div className="h-4 bg-gray-200 rounded w-3/4" />
                        <div className="h-3 bg-gray-200 rounded w-1/2" />
                        <div className="flex gap-2 pt-2">
                            <div className="h-6 w-20 bg-gray-200 rounded-full" />
                            <div className="h-6 w-16 bg-gray-200 rounded-full" />
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}

export function ListSkeleton({ rows = 4 }) {
    return (
        <div className="space-y-3 animate-pulse">
            {Array.from({ length: rows }).map((_, idx) => (
                <div key={idx} className="bg-white rounded-xl border border-gray-200 p-4 space-y-2">
                    <div className="h-4 bg-gray-200 rounded w-2/5" />
                    <div className="h-3 bg-gray-200 rounded w-4/5" />
                    <div className="h-3 bg-gray-200 rounded w-1/4" />
                </div>
            ))}
        </div>
    );
}
