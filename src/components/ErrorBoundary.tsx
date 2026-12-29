import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : String(error),
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            maxWidth: '640px',
            margin: '4rem auto',
            padding: '2rem',
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '14px',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.25rem' }}>
            EnLearn 页面渲染出现异常
          </h2>
          <p style={{ margin: '0 0 1rem', color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            你的本地生词本与收藏数据依然安全保存在浏览器中，未受影响。请尝试刷新页面恢复。
          </p>
          {this.state.errorMessage && (
            <pre
              style={{
                margin: '0 0 1.25rem',
                padding: '0.75rem',
                borderRadius: '6px',
                backgroundColor: 'var(--danger-soft)',
                color: 'var(--danger-accent)',
                fontSize: '0.82rem',
                whiteSpace: 'pre-wrap',
                overflowX: 'auto',
              }}
            >
              {this.state.errorMessage}
            </pre>
          )}
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => window.location.reload()}
          >
            重新加载工作台
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
