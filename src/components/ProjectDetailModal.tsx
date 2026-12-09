import { useEffect, useState } from 'react';
import { ArrowRight, X, ZoomIn } from 'lucide-react';
import { ResilientImage } from './ResilientImage';
import type { InteriorProject } from '../types';

interface ProjectDetailModalProps {
  project: InteriorProject | null;
  onClose: () => void;
  onBookSimilar: (project: InteriorProject) => void;
}

export function ProjectDetailModal({
  project,
  onClose,
  onBookSimilar,
}: ProjectDetailModalProps) {
  const [tab, setTab] = useState<'after' | 'before' | 'all'>('after');
  const [zoomSrc, setZoomSrc] = useState<string | null>(null);

  useEffect(() => {
    setTab('after');
    setZoomSrc(null);
  }, [project?.id]);

  useEffect(() => {
    if (!project) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (zoomSrc) setZoomSrc(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [project, zoomSrc, onClose]);

  if (!project) return null;

  const afterList =
    project.afterImages.length > 0 ? project.afterImages : [project.coverImage];
  const beforeList = project.beforeImages;
  const galleryList = project.galleryImages;

  const displayedImages =
    tab === 'before'
      ? beforeList
      : tab === 'after'
        ? afterList
        : Array.from(new Set([project.coverImage, ...afterList, ...beforeList, ...galleryList]));

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1F1E1C]/75 backdrop-blur-xs flex items-center justify-center p-0 md:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={project.title}
    >
      <div className="bg-[#FAF8F4] text-[#1F1E1C] w-full max-w-5xl max-h-[100dvh] md:max-h-[92vh] overflow-y-auto border border-[#1F1E1C]/15 shadow-2xl">
        {/* Top Modal Bar */}
        <div className="sticky top-0 z-10 bg-[#FAF8F4]/95 backdrop-blur-sm border-b border-[#1F1E1C]/10 px-6 md:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-[#6B655D] truncate">
            <span className="text-[#8A6A4B] font-medium">{project.category}</span>
            <span aria-hidden="true">·</span>
            <span>{project.region}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{project.areaSize}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="상세 보기 닫기"
            className="p-2 text-[#1F1E1C] hover:bg-[#EBE5DC] transition-colors min-w-[40px] min-h-[40px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Hero Cover */}
        <div className="aspect-[16/9] w-full bg-[#EBE5DC] overflow-hidden relative">
          <ResilientImage
            src={project.coverImage}
            alt={project.title}
            className="w-full h-full object-cover cursor-zoom-in"
            onClick={() => setZoomSrc(project.coverImage)}
          />
          <button
            type="button"
            onClick={() => setZoomSrc(project.coverImage)}
            className="absolute bottom-4 right-4 bg-[#1F1E1C]/80 text-white px-3 py-1.5 text-xs flex items-center gap-1.5 hover:bg-[#1F1E1C] transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" />
            크게 보기
          </button>
        </div>

        {/* Project Information */}
        <div className="p-6 md:p-10 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-8 border-b border-[#1F1E1C]/10">
            <div className="lg:col-span-7 space-y-4">
              <h2 className="text-2xl md:text-3xl font-serif-display font-medium leading-snug">
                {project.title}
              </h2>
              <p className="text-sm md:text-base text-[#4B4742] leading-relaxed whitespace-pre-line">
                {project.description}
              </p>
            </div>

            <div className="lg:col-span-5 bg-[#F3EFE7] p-6 space-y-4 border border-[#1F1E1C]/10 self-start">
              <p className="text-xs tracking-wider text-[#8A6A4B] font-medium">PROJECT SUMMARY</p>
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between gap-4 border-b border-[#1F1E1C]/10 pb-2">
                  <dt className="text-[#6B655D] shrink-0">시공 지역</dt>
                  <dd className="font-medium text-right">{project.region}</dd>
                </div>
                {project.apartmentName ? (
                  <div className="flex justify-between gap-4 border-b border-[#1F1E1C]/10 pb-2">
                    <dt className="text-[#6B655D] shrink-0">아파트명</dt>
                    <dd className="font-medium text-right">{project.apartmentName}</dd>
                  </div>
                ) : null}
                <div className="flex justify-between gap-4 border-b border-[#1F1E1C]/10 pb-2">
                  <dt className="text-[#6B655D] shrink-0">시공 평형</dt>
                  <dd className="font-medium text-right tabular-nums">{project.areaSize}</dd>
                </div>
                <div className="pt-1">
                  <dt className="text-[#6B655D] mb-1">시공 범위</dt>
                  <dd className="font-medium leading-relaxed">{project.scope}</dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Before / After / Gallery Switcher */}
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h3 className="text-xl font-serif-display font-medium">시공 전 · 후 및 상세 갤러리</h3>
              <div className="inline-flex bg-[#EBE5DC] p-1">
                <button
                  type="button"
                  onClick={() => setTab('after')}
                  className={`px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    tab === 'after'
                      ? 'bg-[#1F1E1C] text-white'
                      : 'text-[#6B655D] hover:text-[#1F1E1C]'
                  }`}
                >
                  시공 후 ({afterList.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTab('before')}
                  className={`px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    tab === 'before'
                      ? 'bg-[#1F1E1C] text-white'
                      : 'text-[#6B655D] hover:text-[#1F1E1C]'
                  }`}
                >
                  시공 전 ({beforeList.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTab('all')}
                  className={`px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    tab === 'all'
                      ? 'bg-[#1F1E1C] text-white'
                      : 'text-[#6B655D] hover:text-[#1F1E1C]'
                  }`}
                >
                  전체 갤러리
                </button>
              </div>
            </div>

            {displayedImages.length === 0 ? (
              <div className="py-12 text-center border border-[#1F1E1C]/10 bg-[#F3EFE7] text-sm text-[#6B655D]">
                등록된 시공 전 사진이 아직 없습니다.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {displayedImages.map((imgUrl, idx) => (
                  <div
                    key={`${imgUrl}-${idx}`}
                    className="aspect-[4/3] bg-[#EBE5DC] overflow-hidden border border-[#1F1E1C]/10 group relative"
                  >
                    <ResilientImage
                      src={imgUrl}
                      alt={`${project.title} 사진 ${idx + 1}`}
                      className="w-full h-full object-cover cursor-zoom-in group-hover:scale-[1.02] transition-transform duration-300"
                      onClick={() => setZoomSrc(imgUrl)}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Bottom CTA */}
          <div className="pt-6 border-t border-[#1F1E1C]/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium">우리 집 평형과 라이프스타일에 맞춘 설계가 궁금하신가요?</p>
              <p className="text-xs text-[#6B655D] mt-1">
                현장 실측 및 1:1 맞춤 디자인 상담 예약을 도와드립니다.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onBookSimilar(project)}
              className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#1F1E1C] text-white text-sm font-medium hover:bg-[#3A3733] transition-colors whitespace-nowrap shrink-0"
            >
              이 스타일로 상담 예약하기
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Lightbox Zoom */}
      {zoomSrc ? (
        <div
          className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4"
          onClick={() => setZoomSrc(null)}
        >
          <button
            type="button"
            onClick={() => setZoomSrc(null)}
            aria-label="확대 닫기"
            className="absolute top-4 right-4 p-2 text-white hover:bg-white/10"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={zoomSrc}
            alt="확대 사진"
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[90vh] object-contain"
          />
        </div>
      ) : null}
    </div>
  );
}
