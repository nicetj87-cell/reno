import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export function Header() {
  const { route, navigate, siteSettings, user, isAdmin } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (to: string) => {
    setMobileOpen(false);
    navigate(to);
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#FAF8F4]/95 backdrop-blur-md border-b border-[#1F1E1C]/10">
        <div className="max-w-[1360px] mx-auto px-5 md:px-10 h-16 md:h-[72px] flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleNav('/')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#8A6A4B]"
          >
            {siteSettings.logoUrl ? (
              <img
                src={siteSettings.logoUrl}
                alt={siteSettings.brandEn}
                referrerPolicy="no-referrer"
                className="h-7 w-auto object-contain"
              />
            ) : null}
            <span className="font-serif-display text-lg md:text-xl font-semibold tracking-[0.14em] text-[#1F1E1C] whitespace-nowrap shrink-0">
              {siteSettings.brandEn || 'RENO INTERIOR'}
            </span>
          </button>

          {/* Zone 2: Concise Single-Line Navigation Links */}
          <nav
            aria-label="주 메뉴"
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#6B655D]"
          >
            <button
              type="button"
              onClick={() => handleNav('#brand')}
              className="hover:text-[#1F1E1C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              브랜드 소개
            </button>
            <button
              type="button"
              onClick={() => handleNav('#portfolio')}
              className={`hover:text-[#1F1E1C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
                route === '/portfolio' ? 'text-[#1F1E1C] underline' : ''
              }`}
            >
              시공 사례
            </button>
            <button
              type="button"
              onClick={() => handleNav('/lookup')}
              className={`hover:text-[#1F1E1C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
                route === '/lookup' ? 'text-[#1F1E1C] underline' : ''
              }`}
            >
              예약 조회
            </button>
            <button
              type="button"
              onClick={() => handleNav('/mypage')}
              className={`hover:text-[#1F1E1C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
                route === '/mypage' ? 'text-[#1F1E1C] underline' : ''
              }`}
            >
              {user ? '마이페이지' : '로그인 / 회원'}
            </button>
            {isAdmin ? (
              <button
                type="button"
                onClick={() => handleNav('/admin')}
                className={`hover:text-[#1F1E1C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
                  route === '/admin' ? 'text-[#8A6A4B] underline' : 'text-[#8A6A4B]'
                }`}
              >
                관리자
              </button>
            ) : null}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleNav('/booking')}
              className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-xs md:text-sm font-medium bg-[#1F1E1C] text-[#FAF8F4] hover:bg-[#3A3733] transition-colors whitespace-nowrap shrink-0"
            >
              상담 예약
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? '메뉴 닫기' : '메뉴 열기'}
              className="lg:hidden p-2 text-[#1F1E1C] hover:bg-[#EBE5DC]/60 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileOpen ? (
          <div className="lg:hidden border-t border-[#1F1E1C]/10 bg-[#FAF8F4] px-6 py-5 space-y-1">
            <button
              type="button"
              onClick={() => handleNav('#brand')}
              className="block w-full text-left py-3 text-base text-[#1F1E1C] border-b border-[#1F1E1C]/5"
            >
              브랜드 소개
            </button>
            <button
              type="button"
              onClick={() => handleNav('#portfolio')}
              className="block w-full text-left py-3 text-base text-[#1F1E1C] border-b border-[#1F1E1C]/5"
            >
              시공 사례
            </button>
            <button
              type="button"
              onClick={() => handleNav('/booking')}
              className="block w-full text-left py-3 text-base font-medium text-[#8A6A4B] border-b border-[#1F1E1C]/5"
            >
              무료 상담 예약
            </button>
            <button
              type="button"
              onClick={() => handleNav('/lookup')}
              className="block w-full text-left py-3 text-base text-[#1F1E1C] border-b border-[#1F1E1C]/5"
            >
              비회원 예약 조회
            </button>
            <button
              type="button"
              onClick={() => handleNav('/mypage')}
              className="block w-full text-left py-3 text-base text-[#1F1E1C] border-b border-[#1F1E1C]/5"
            >
              {user ? '마이페이지' : '회원 로그인 / 가입'}
            </button>
            <button
              type="button"
              onClick={() => handleNav('/admin')}
              className="block w-full text-left py-3 text-sm text-[#6B655D]"
            >
              관리자 콘솔
            </button>
          </div>
        ) : null}
      </header>

      {/* Mobile Sticky Bottom Consultation Bar (<= 56px, under 15% mobile viewport cap) */}
      {route !== '/booking' && route !== '/admin' ? (
        <div className="sm:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-[#1F1E1C] text-[#FAF8F4] border-t border-white/10 px-4 flex items-center justify-between">
          <span className="text-xs tracking-wide text-[#D7CFC4] whitespace-nowrap">
            {siteSettings.serviceArea} 아파트 인테리어
          </span>
          <button
            type="button"
            onClick={() => handleNav('/booking')}
            className="px-4 py-2 bg-[#8A6A4B] text-white text-xs font-medium whitespace-nowrap shrink-0"
          >
            무료 상담 예약
          </button>
        </div>
      ) : null}
    </>
  );
}
