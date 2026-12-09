import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || '예기치 않은 오류가 발생했습니다.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = '화면을 불러오는 중 문제가 발생했습니다. 새로고침 후 다시 시도해 주세요.';
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string };
        if (parsed.error?.toLowerCase().includes('permission')) {
          friendly = '접근 권한이 없거나 인증이 만료되었습니다. 로그인 상태를 확인해 주세요.';
        }
      } catch {
        // non-JSON error message
      }

      return (
        <div className="min-h-screen bg-[#FAF8F4] text-[#1F1E1C] flex items-center justify-center p-6">
          <div className="max-w-md w-full border border-[#1F1E1C]/15 bg-white p-8">
            <p className="text-xs tracking-widest text-[#8A6A4B] mb-2">RENO INTERIOR</p>
            <h1 className="text-2xl font-serif-display font-medium mb-3">오류가 발생했습니다</h1>
            <p className="text-sm text-[#6B655D] leading-relaxed mb-6">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="w-full py-3 px-5 bg-[#1F1E1C] text-white text-sm font-medium hover:bg-[#33312E] transition-colors"
            >
              홈페이지로 돌아가기
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
