import { useApp } from '../contexts/AppContext';

export function LegalPage({ type }: { type: 'privacy' | 'terms' }) {
  const { siteSettings, navigate } = useApp();
  const title = type === 'privacy' ? '개인정보 처리방침' : '이용약관';
  const content = type === 'privacy' ? siteSettings.privacyPolicy : siteSettings.termsOfService;

  return (
    <main className="min-h-[75vh] bg-[#FAF8F4] py-16 md:py-24 px-6">
      <div className="max-w-3xl mx-auto bg-white border border-[#1F1E1C]/10 p-8 md:p-12 space-y-8">
        <div className="border-b border-[#1F1E1C]/10 pb-6 space-y-2">
          <p className="text-xs tracking-[0.2em] text-[#8A6A4B] font-medium">
            {siteSettings.brandEn}
          </p>
          <h1 className="text-3xl font-serif-display font-medium text-[#1F1E1C]">{title}</h1>
        </div>

        <div className="text-sm text-[#4B4742] leading-[1.85] whitespace-pre-line">{content}</div>

        <div className="pt-6 border-t border-[#1F1E1C]/10">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="px-5 py-2.5 bg-[#1F1E1C] text-white text-xs font-medium hover:bg-[#3A3733] transition-colors"
          >
            홈페이지로 돌아가기
          </button>
        </div>
      </div>
    </main>
  );
}
