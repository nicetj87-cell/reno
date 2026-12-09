import { useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, Compass, Layers, Ruler, ShieldCheck } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { ProjectDetailModal } from '../components/ProjectDetailModal';
import { ResilientImage } from '../components/ResilientImage';
import { PROJECT_CATEGORIES } from '../types';
import type { InteriorProject, ProjectCategory } from '../types';

const STRENGTHS = [
  {
    index: '01',
    title: '고객 맞춤형 디자인',
    description:
      '가족 구성원의 생활 패턴과 취향, 가구 배치까지 세심하게 분석하여 획일화된 스타일이 아닌 집주인만의 고유한 무드를 설계합니다.',
    icon: Compass,
  },
  {
    index: '02',
    title: '세심한 자재 선정과 마감',
    description:
      '원목, 천연 석재, 친환경 마감재 등 시간이 지나도 깊이가 유지되는 자재를 엄선하고, 눈에 보이지 않는 디테일까지 정교하게 마감합니다.',
    icon: Layers,
  },
  {
    index: '03',
    title: '체계적인 시공 관리',
    description:
      '공정별 전문 시공팀과의 긴밀한 협업, 단계별 현장 점검 및 투명한 진행 공유로 계획된 일정과 품질 기준을 끝까지 지켜냅니다.',
    icon: ShieldCheck,
  },
  {
    index: '04',
    title: '공간과 생활을 고려한 설계',
    description:
      '수납 동선, 채광, 조명 조도, 단열과 설비까지 실제 거주 시 느끼는 안락함과 편리함을 디자인의 중심에 둡니다.',
    icon: Ruler,
  },
];

export function HomePage() {
  const { navigate, siteSettings, projects, projectsLoading } = useApp();
  const [selectedCategory, setSelectedCategory] = useState<'전체' | ProjectCategory>('전체');
  const [activeProject, setActiveProject] = useState<InteriorProject | null>(null);

  const visibleProjects = useMemo(() => {
    const list = projects.filter((p) => p.isVisible);
    if (selectedCategory === '전체') return list;
    return list.filter((p) => p.category === selectedCategory);
  }, [projects, selectedCategory]);

  const socialChannels = useMemo(
    () =>
      [
        {
          id: 'naver',
          name: '네이버 블로그',
          subtitle: '현장 시공 일지 및 자재 스토리',
          url: siteSettings.naverBlogUrl,
        },
        {
          id: 'instagram',
          name: '인스타그램',
          subtitle: '최신 완공 포트폴리오 아카이브',
          url: siteSettings.instagramUrl,
        },
        {
          id: 'youtube',
          name: '유튜브',
          subtitle: '공간 투어 및 리모델링 인사이트',
          url: siteSettings.youtubeUrl,
        },
      ].filter((item) => item.url && /^https?:\/\//i.test(item.url)),
    [siteSettings.naverBlogUrl, siteSettings.instagramUrl, siteSettings.youtubeUrl],
  );

  const handleBookSimilar = (project: InteriorProject) => {
    setActiveProject(null);
    const params = new URLSearchParams();
    if (project.category === '주방 인테리어') params.set('type', '주방 인테리어');
    else if (project.category === '욕실 인테리어') params.set('type', '욕실 인테리어');
    else if (project.category === '전체 리모델링') params.set('type', '아파트 전체 리모델링');
    else params.set('type', '부분 인테리어');
    navigate(`/booking?${params.toString()}`);
  };

  return (
    <main>
      {/* SECTION 1: Main Visual Hero */}
      <section className="relative min-h-[78vh] md:min-h-[86vh] flex items-end overflow-hidden bg-[#1F1E1C]">
        <img
          src={siteSettings.heroImageUrl}
          alt="RENO INTERIOR 메인 인테리어 공간"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#1F1E1C]/85 via-[#1F1E1C]/40 to-black/20"
          aria-hidden="true"
        />

        <div className="relative z-10 w-full max-w-[1360px] mx-auto px-6 md:px-10 py-14 md:py-24">
          <div className="max-w-2xl space-y-6 text-[#FAF8F4]">
            <p className="text-xs tracking-[0.22em] text-[#E3D8C8] font-medium">
              {siteSettings.serviceArea} · APARTMENT ARCHITECTURE &amp; INTERIOR
            </p>
            <h1 className="text-4xl sm:text-5xl md:text-[56px] font-serif-display font-medium leading-[1.16] tracking-tight">
              {siteSettings.heroTitle}
            </h1>
            <p className="text-base md:text-lg text-[#EAE4DA] leading-relaxed max-w-xl">
              {siteSettings.heroSubtitle}
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => navigate('/booking')}
                className="inline-flex items-center gap-2.5 px-7 py-4 bg-[#FAF8F4] text-[#1F1E1C] text-sm font-semibold hover:bg-[#EBE5DC] transition-colors whitespace-nowrap shrink-0"
              >
                {siteSettings.heroPrimaryCta}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('#portfolio')}
                className="inline-flex items-center gap-2 px-7 py-4 border border-white/40 text-[#FAF8F4] text-sm font-medium hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
              >
                {siteSettings.heroSecondaryCta}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: Brand Introduction */}
      <section id="brand" className="py-20 md:py-32 bg-[#FAF8F4] border-b border-[#1F1E1C]/10">
        <div className="max-w-[1360px] mx-auto px-6 md:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
              <div className="space-y-6">
                <p className="text-xs tracking-[0.2em] text-[#8A6A4B] font-medium">
                  ABOUT {siteSettings.brandEn}
                </p>
                <h2 className="text-3xl md:text-4xl font-serif-display font-medium leading-[1.28] text-[#1F1E1C]">
                  {siteSettings.aboutTitle}
                </h2>
                <div className="w-12 h-[1px] bg-[#8A6A4B]" aria-hidden="true" />
                <p className="text-base md:text-[17px] text-[#4B4742] leading-[1.85] whitespace-pre-line">
                  {siteSettings.aboutDescription}
                </p>
              </div>

              <div className="pt-6 border-t border-[#1F1E1C]/10 grid grid-cols-2 gap-6 text-sm">
                <div>
                  <p className="text-xs text-[#6B655D] mb-1">전문 분야</p>
                  <p className="font-medium text-[#1F1E1C]">아파트 인테리어 · 전체 리모델링</p>
                </div>
                <div>
                  <p className="text-xs text-[#6B655D] mb-1">영업 지역</p>
                  <p className="font-medium text-[#1F1E1C]">{siteSettings.serviceArea} 전역</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="aspect-[4/3] lg:aspect-auto lg:h-full min-h-[340px] bg-[#EBE5DC] overflow-hidden border border-[#1F1E1C]/10">
                <ResilientImage
                  src={siteSettings.aboutImageUrl}
                  alt="원목과 천연 석재가 조화를 이루는 디테일 마감"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: Portfolio Showcase */}
      <section id="portfolio" className="py-20 md:py-32 bg-[#F3EFE7] border-b border-[#1F1E1C]/10">
        <div className="max-w-[1360px] mx-auto px-6 md:px-10 space-y-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3">
              <p className="text-xs tracking-[0.2em] text-[#8A6A4B] font-medium">PORTFOLIO</p>
              <h2 className="text-3xl md:text-4xl font-serif-display font-medium text-[#1F1E1C]">
                공간으로 증명하는 레노의 디자인
              </h2>
            </div>

            {/* Category Segmented Filter */}
            <div
              role="tablist"
              aria-label="시공 사례 분류"
              className="flex flex-wrap gap-1.5"
            >
              {(['전체', ...PROJECT_CATEGORIES] as const).map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                      active
                        ? 'bg-[#1F1E1C] text-[#FAF8F4] border-[#1F1E1C]'
                        : 'bg-[#FAF8F4] text-[#6B655D] border-[#1F1E1C]/10 hover:text-[#1F1E1C] hover:border-[#1F1E1C]/30'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {projectsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="space-y-4 animate-pulse">
                  <div className="aspect-[4/3] bg-[#E3DCD2]" />
                  <div className="h-4 w-1/3 bg-[#E3DCD2]" />
                  <div className="h-6 w-3/4 bg-[#E3DCD2]" />
                </div>
              ))}
            </div>
          ) : visibleProjects.length === 0 ? (
            <div className="py-20 text-center bg-[#FAF8F4] border border-[#1F1E1C]/10 px-6">
              <p className="text-base text-[#1F1E1C] font-medium">
                선택한 분류에 등록된 시공 사례가 아직 없습니다.
              </p>
              <p className="text-sm text-[#6B655D] mt-2">
                전체 보기 또는 다른 공간 카테고리를 선택해 보세요.
              </p>
              <button
                type="button"
                onClick={() => setSelectedCategory('전체')}
                className="mt-5 px-5 py-2.5 bg-[#1F1E1C] text-white text-xs font-medium hover:bg-[#3A3733] transition-colors"
              >
                전체 시공 사례 보기
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-12">
              {visibleProjects.map((project) => (
                <article key={project.id} className="group">
                  <button
                    type="button"
                    onClick={() => setActiveProject(project)}
                    className="w-full text-left focus-visible:outline-2 focus-visible:outline-[#8A6A4B]"
                  >
                    <div className="aspect-[4/3] bg-[#EBE5DC] overflow-hidden border border-[#1F1E1C]/10 mb-4">
                      <ResilientImage
                        src={project.coverImage}
                        alt={project.title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                      />
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs text-[#6B655D]">
                        <span className="text-[#8A6A4B] font-medium">{project.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{project.region}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{project.areaSize}</span>
                      </div>
                      <h3 className="text-xl md:text-2xl font-serif-display font-medium text-[#1F1E1C] group-hover:text-[#8A6A4B] transition-colors leading-snug">
                        {project.title}
                      </h3>
                      <p className="text-sm text-[#6B655D] line-clamp-2 leading-relaxed">
                        {project.scope}
                      </p>
                    </div>
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 4: Strengths of RENO INTERIOR */}
      <section className="py-20 md:py-32 bg-[#FAF8F4] border-b border-[#1F1E1C]/10">
        <div className="max-w-[1360px] mx-auto px-6 md:px-10 space-y-14">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs tracking-[0.2em] text-[#8A6A4B] font-medium">WHY RENO INTERIOR</p>
            <h2 className="text-3xl md:text-4xl font-serif-display font-medium text-[#1F1E1C]">
              신뢰할 수 있는 주거 공간을 위한 네 가지 원칙
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 border-t border-l border-[#1F1E1C]/10">
            {STRENGTHS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.index}
                  className="p-8 border-r border-b border-[#1F1E1C]/10 bg-[#FAF8F4] flex flex-col justify-between gap-8"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-serif-display text-2xl text-[#8A6A4B] tabular-nums">
                      {item.index}
                    </span>
                    <Icon className="w-5 h-5 text-[#1F1E1C]/70" strokeWidth={1.4} />
                  </div>
                  <div className="space-y-3">
                    <h3 className="text-lg font-medium text-[#1F1E1C]">{item.title}</h3>
                    <p className="text-sm text-[#6B655D] leading-relaxed">{item.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 5: SNS & Content */}
      <section className="py-20 md:py-28 bg-[#F3EFE7] border-b border-[#1F1E1C]/10">
        <div className="max-w-[1360px] mx-auto px-6 md:px-10 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-3">
              <p className="text-xs tracking-[0.2em] text-[#8A6A4B] font-medium">CHANNELS</p>
              <h2 className="text-3xl md:text-4xl font-serif-display font-medium text-[#1F1E1C]">
                레노 인테리어의 다양한 소식을 만나보세요.
              </h2>
            </div>
          </div>

          {socialChannels.length === 0 ? (
            <div className="p-8 md:p-10 bg-[#FAF8F4] border border-[#1F1E1C]/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <p className="text-base font-medium text-[#1F1E1C]">
                  공식 SNS 채널 연동 준비 중입니다.
                </p>
                <p className="text-sm text-[#6B655D] mt-1">
                  네이버 블로그, 인스타그램, 유튜브 채널 링크가 등록되면 이곳에서 바로 확인하실 수 있습니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/booking')}
                className="px-5 py-2.5 border border-[#1F1E1C]/20 text-xs font-medium text-[#1F1E1C] hover:bg-[#1F1E1C] hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                상담 예약으로 문의하기
              </button>
            </div>
          ) : (
            <div
              className={`grid grid-cols-1 gap-6 ${
                socialChannels.length === 1
                  ? 'md:grid-cols-1 max-w-xl'
                  : socialChannels.length === 2
                    ? 'md:grid-cols-2'
                    : 'md:grid-cols-3'
              }`}
            >
              {socialChannels.map((ch) => (
                <a
                  key={ch.id}
                  href={ch.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group p-8 bg-[#FAF8F4] border border-[#1F1E1C]/10 hover:border-[#1F1E1C]/40 transition-colors flex items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <p className="text-lg font-medium text-[#1F1E1C] group-hover:text-[#8A6A4B] transition-colors">
                      {ch.name}
                    </p>
                    <p className="text-sm text-[#6B655D]">{ch.subtitle}</p>
                  </div>
                  <ArrowUpRight className="w-5 h-5 text-[#6B655D] group-hover:text-[#1F1E1C] shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </a>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 6: Consultation Call to Action */}
      <section className="py-24 md:py-36 bg-[#1F1E1C] text-[#FAF8F4]">
        <div className="max-w-[900px] mx-auto px-6 text-center space-y-8">
          <p className="text-xs tracking-[0.22em] text-[#8A6A4B] font-medium">CONSULTATION</p>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-serif-display font-medium leading-[1.22]">
            당신의 공간, 이제 레노와 함께 시작하세요.
          </h2>
          <p className="text-base md:text-lg text-[#C4BDB3] leading-relaxed max-w-xl mx-auto">
            작은 변화부터 전체 리모델링까지, 당신이 꿈꾸는 공간을 레노 인테리어가 함께 고민합니다.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => navigate('/booking')}
              className="inline-flex items-center gap-3 px-9 py-4 bg-[#8A6A4B] text-white text-sm font-medium hover:bg-[#73563B] transition-colors whitespace-nowrap"
            >
              인테리어 상담 예약하기
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      <ProjectDetailModal
        project={activeProject}
        onClose={() => setActiveProject(null)}
        onBookSimilar={handleBookSimilar}
      />
    </main>
  );
}
