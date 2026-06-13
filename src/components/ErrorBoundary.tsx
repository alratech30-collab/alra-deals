import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  message: string
}

/**
 * Top-level boundary so a runtime error in any route degrades to a readable
 * message instead of a blank white screen. Styles are inline and self-contained
 * so the fallback renders even if CSS or tokens fail to load.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Alra Deals caught a render error:', error, info)
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '' })
    window.location.assign('/')
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <div
        style={{
          minHeight: '100dvh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '16px',
          padding: '24px',
          background: '#050505',
          color: '#f3f3f1',
          fontFamily: 'ui-sans-serif, system-ui, sans-serif',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            display: 'flex',
            height: '40px',
            width: '40px',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '10px',
            background: '#00e599',
            color: '#000',
            fontWeight: 600,
          }}
        >
          A
        </div>
        <h1 style={{ fontSize: '24px', margin: 0 }}>Something went wrong</h1>
        <p style={{ maxWidth: '480px', color: '#a2a2a0', margin: 0, lineHeight: 1.6 }}>
          The page hit an unexpected error and could not render. The details are in the
          browser console.
        </p>
        {this.state.message && (
          <code
            style={{
              maxWidth: '560px',
              overflowWrap: 'anywhere',
              fontSize: '12px',
              color: '#ff5c5c',
              fontFamily: 'ui-monospace, monospace',
            }}
          >
            {this.state.message}
          </code>
        )}
        <button
          type="button"
          onClick={this.handleReload}
          style={{
            marginTop: '8px',
            borderRadius: '9999px',
            border: 'none',
            background: '#00e599',
            color: '#000',
            padding: '10px 20px',
            fontSize: '14px',
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          Back to home
        </button>
      </div>
    )
  }
}
