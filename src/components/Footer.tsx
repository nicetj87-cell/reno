import { useApp } from '../contexts/AppContext';

export function Footer() {
  const { navigate, siteSettings } = useApp();

  const activeSocials = [
    { label: '네이버 블로그', url: siteSettings.naverBlogUrl },
    { label: '인스타그램', url: siteSettings.instagramUrl },
    { label: '유튜브', url: siteSettings.youtubeUrl },
  ].filter((item) => item.url && /^https?:\/\//i.test(item.url));

  return (
    <footer className="bg-[#1F1E1C] text-[#FAF8F4] pt-16 pb-24 sm:pb-14 border-t border-white/10">
      <div className="max-w-[1360px] mx-auto px-6 md:px-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/10">
          <div className="md:col-span-5 space-y-4">
            <p className="font-serif-display text-2xl tracking-[0.14em] font-medium">
              {siteSettings.brandEn || 'RENO INTERIOR'}
            </p>
            <p className="text-sm text-[#C4BDB3] leading-relaxed max-w-md">
              {siteSettings.companyName}는 {siteSettings.serviceArea} 지역 아파트를 중심으로 공간의
              구조와 삶의 동선을 깊이 있게 설계하는 주거 인테리어 스튜디오입니다.
            </p>
          </div>

          <div className="md:col-span-4 space-y-2.5 text-sm text-[#C4BDB3]">
            <p className="text-xs tracking-wider text-[#8A6A4B] font-medium mb-3">STUDIO INFO</p>
            <p>상호: {siteSettings.companyName} ({siteSettings.brandEn})</p>
            <p>영업 지역: {siteSettings.serviceArea}</p>
            <p>
              대표 전화:{' '}
              {siteSettings.phone ? (
                <span className="tabular-nums text-[#FAF8F4]">{siteSettings.phone}</span>
              ) : (
                <span className="text-[#9E968B]">상담 예약 접수 후 안내 (번호 등록 예정)</span>
              )}
            </p>
            {siteSettings.email ? <p>이메일: {siteSettings.email}</p> : null}
            {siteSettings.address ? <p>위치: {siteSettings.address}</p> : null}
          </div>

          <div className="md:col-span-3 space-y-2.5 text-sm text-[#C4BDB3]">
            <p className="text-xs tracking-wider text-[#8A6A4B] font-medium mb-3">NAVIGATION</p>
            <ul className="space-y-2">
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/booking')}
                  className="hover:text-white transition-colors"
                >
                  인테리어 상담 예약
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/lookup')}
                  className="hover:text-white transition-colors"
                >
                  비회원 예약 조회
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/mypage')}
                  className="hover:text-white transition-colors"
                >
                  회원 마이페이지
                </button>
              </li>
              {activeSocials.map((s) => (
                <li key={s.label}>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white transition-colors"
                  >
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#9E968B]">
          <p>© {new Date().getFullYear()} {siteSettings.brandEn}. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => navigate('/privacy')}
              className="hover:text-white transition-colors"
            >
              개인정보 처리방침
            </button>
            <button
              type="button"
              onClick={() => navigate('/terms')}
              className="hover:text-white transition-colors"
            >
              이용약관
            </button>
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="hover:text-white transition-colors"
            >
              관리자 페이지
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
