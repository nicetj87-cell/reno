import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Star, Trash2, Upload, X } from 'lucide-react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { uploadImageFiles } from '../../lib/upload';
import { CURATED_ARCHIVE_PROJECTS, PROJECT_CATEGORIES } from '../../types';
import type { InteriorProject, ProjectCategory } from '../../types';
import { ResilientImage } from '../ResilientImage';

interface AdminProjectsTabProps {
  projects: InteriorProject[];
  hasFirestoreProjects: boolean;
  onRefresh: () => Promise<void>;
}

const EMPTY_FORM = {
  id: '',
  title: '',
  category: '전체 리모델링' as ProjectCategory,
  region: '대구 수성구',
  apartmentName: '',
  areaSize: '',
  scope: '',
  description: '',
  coverImage: '',
  beforeImages: [] as string[],
  afterImages: [] as string[],
  galleryImages: [] as string[],
  isVisible: true,
  sortOrder: 1,
};

export function AdminProjectsTab({
  projects,
  hasFirestoreProjects,
  onRefresh,
}: AdminProjectsTabProps) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [modalNotice, setModalNotice] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const handleUploadImages = async (
    field: 'cover' | 'beforeImages' | 'afterImages' | 'galleryImages',
    inputEl: HTMLInputElement,
  ) => {
    const files = inputEl.files;
    if (!files || files.length === 0) return;
    const picked = Array.from(files);
    inputEl.value = '';

    setUploadingField(field);
    setModalNotice(null);
    try {
      const urls = await uploadImageFiles(picked);
      if (urls.length === 0) {
        setModalNotice({ type: 'error', text: '업로드된 이미지 URL을 받지 못했습니다.' });
        return;
      }
      if (field === 'cover') {
        setForm((prev) => ({ ...prev, coverImage: urls[0] || prev.coverImage }));
      } else {
        setForm((prev) => ({
          ...prev,
          [field]: [...prev[field], ...urls],
          coverImage: prev.coverImage || urls[0] || '',
        }));
      }
      setModalNotice({ type: 'success', text: `${urls.length}장의 사진이 업로드되었습니다.` });
    } catch (err) {
      setModalNotice({
        type: 'error',
        text: err instanceof Error ? err.message : '이미지 업로드 중 오류가 발생했습니다.',
      });
    } finally {
      setUploadingField(null);
    }
  };

  const handleSeedDefaults = async () => {
    setSaving(true);
    setNotice('');
    try {
      const batch = writeBatch(db);
      CURATED_ARCHIVE_PROJECTS.forEach((proj, idx) => {
        const id = `proj_${idx + 1}`;
        batch.set(doc(db, 'projects', id), {
          title: proj.title,
          category: proj.category,
          region: proj.region,
          apartmentName: proj.apartmentName,
          areaSize: proj.areaSize,
          scope: proj.scope,
          description: proj.description,
          coverImage: proj.coverImage,
          beforeImages: proj.beforeImages,
          afterImages: proj.afterImages,
          galleryImages: proj.galleryImages,
          isVisible: true,
          sortOrder: idx + 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      await onRefresh();
      setNotice('기본 시공 사례 4건이 데이터베이스에 등록되었습니다.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'projects');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenCreate = () => {
    setForm({
      ...EMPTY_FORM,
      sortOrder: projects.length + 1,
    });
    setEditing(true);
    setNotice('');
    setModalNotice(null);
  };

  const handleOpenEdit = (proj: InteriorProject) => {
    setForm({
      id: proj.id,
      title: proj.title,
      category: proj.category,
      region: proj.region,
      apartmentName: proj.apartmentName || '',
      areaSize: proj.areaSize,
      scope: proj.scope,
      description: proj.description,
      coverImage: proj.coverImage,
      beforeImages: [...proj.beforeImages],
      afterImages: [...proj.afterImages],
      galleryImages: [...proj.galleryImages],
      isVisible: proj.isVisible,
      sortOrder: proj.sortOrder,
    });
    setEditing(true);
    setNotice('');
    setModalNotice(null);
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.coverImage) {
      setModalNotice({ type: 'error', text: '대표 이미지를 업로드하거나 선택해 주세요.' });
      return;
    }
    setSaving(true);
    setNotice('');

    const projectId = form.id || `proj_${Date.now()}`;
    const payload = {
      title: form.title.trim(),
      category: form.category,
      region: form.region.trim(),
      apartmentName: form.apartmentName.trim(),
      areaSize: form.areaSize.trim(),
      scope: form.scope.trim(),
      description: form.description.trim(),
      coverImage: form.coverImage,
      beforeImages: form.beforeImages.slice(0, 10),
      afterImages: form.afterImages.slice(0, 10),
      galleryImages: form.galleryImages.slice(0, 20),
      isVisible: form.isVisible,
      sortOrder: Number(form.sortOrder) || 1,
      updatedAt: serverTimestamp(),
    };

    try {
      if (form.id) {
        await updateDoc(doc(db, 'projects', projectId), payload);
      } else {
        await setDoc(doc(db, 'projects', projectId), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      await onRefresh();
      setEditing(false);
      setNotice('시공 사례가 저장되었습니다.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `projects/${projectId}`);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleVisible = async (proj: InteriorProject) => {
    try {
      await updateDoc(doc(db, 'projects', proj.id), {
        isVisible: !proj.isVisible,
        updatedAt: serverTimestamp(),
      });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `projects/${proj.id}`);
    }
  };

  const handleSwapOrder = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= projects.length) return;
    const current = projects[index];
    const target = projects[targetIdx];
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'projects', current.id), {
        sortOrder: target.sortOrder,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'projects', target.id), {
        sortOrder: current.sortOrder,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'projects');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'projects', id));
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `projects/${id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-[#1F1E1C]/10 p-5">
        <div>
          <h2 className="text-base font-medium">시공 사례 포트폴리오 관리</h2>
          <p className="text-xs text-[#6B655D] mt-0.5">
            등록·수정한 시공 사례는 홈페이지 포트폴리오 섹션에 즉시 반영됩니다.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {!hasFirestoreProjects ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSeedDefaults()}
              className="px-4 py-2 border border-[#8A6A4B] text-[#8A6A4B] text-xs font-medium hover:bg-[#F3EFE7]"
            >
              기본 시공 사례 4건 등록하기
            </button>
          ) : null}
          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1F1E1C] text-white text-xs font-medium hover:bg-[#3A3733]"
          >
            <Plus className="w-3.5 h-3.5" />
            새 시공 사례 등록
          </button>
        </div>
      </div>

      {notice ? (
        <p className="text-xs bg-[#F3EFE7] border border-[#1F1E1C]/15 p-3 text-[#1F1E1C]">
          {notice}
        </p>
      ) : null}

      {!hasFirestoreProjects ? (
        <div className="bg-white border border-[#1F1E1C]/10 p-10 text-center space-y-2">
          <p className="text-sm font-medium">아직 데이터베이스에 직접 등록된 시공 사례가 없습니다.</p>
          <p className="text-xs text-[#6B655D]">
            상단의 &quot;기본 시공 사례 4건 등록하기&quot; 또는 &quot;새 시공 사례 등록&quot;을 눌러
            관리해 주세요.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {projects.map((proj, idx) => (
            <div
              key={proj.id}
              className="bg-white border border-[#1F1E1C]/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-center gap-4">
                <div className="w-24 h-18 bg-[#EBE5DC] overflow-hidden shrink-0 border border-[#1F1E1C]/10">
                  <ResilientImage
                    src={proj.coverImage}
                    alt={proj.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-[11px] text-[#6B655D]">
                    <span className="text-[#8A6A4B] font-medium">{proj.category}</span>
                    <span>·</span>
                    <span>{proj.region}</span>
                    <span>·</span>
                    <span className="tabular-nums">{proj.areaSize}</span>
                    <span>·</span>
                    <span className={proj.isVisible ? 'text-[#065F46]' : 'text-[#B91C1C]'}>
                      {proj.isVisible ? '노출 중' : '숨김'}
                    </span>
                  </div>
                  <h3 className="text-sm font-medium text-[#1F1E1C]">{proj.title}</h3>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => void handleSwapOrder(idx, -1)}
                  className="p-2 border border-[#1F1E1C]/15 disabled:opacity-30 hover:bg-[#F3EFE7]"
                  aria-label="위로 이동"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === projects.length - 1}
                  onClick={() => void handleSwapOrder(idx, 1)}
                  className="p-2 border border-[#1F1E1C]/15 disabled:opacity-30 hover:bg-[#F3EFE7]"
                  aria-label="아래로 이동"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleVisible(proj)}
                  className="px-3 py-1.5 border border-[#1F1E1C]/15 text-xs inline-flex items-center gap-1 hover:bg-[#F3EFE7]"
                >
                  {proj.isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  {proj.isVisible ? '숨기기' : '노출'}
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenEdit(proj)}
                  className="px-3 py-1.5 border border-[#1F1E1C]/20 text-xs hover:bg-[#1F1E1C] hover:text-white"
                >
                  수정
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(proj.id)}
                  className="p-2 border border-[#DC2626]/30 text-[#B91C1C] hover:bg-[#FEF2F2]"
                  aria-label="삭제"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Project Modal */}
      {editing ? (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveProject}
            className="bg-[#FAF8F4] max-w-3xl w-full border border-[#1F1E1C]/20 p-6 md:p-8 space-y-5 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[#1F1E1C]/10 pb-3">
              <h3 className="text-xl font-serif-display font-medium">
                {form.id ? '시공 사례 수정' : '새 시공 사례 등록'}
              </h3>
              <button type="button" onClick={() => setEditing(false)} className="p-1.5">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="sm:col-span-2 space-y-1">
                <label className="font-medium">프로젝트 제목 *</label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  className="w-full px-3 py-2 border border-[#1F1E1C]/20 bg-white"
                />
              </div>

              <div className="space-y-1">
                <label className="font-medium">분류 *</label>
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, category: e.target.value as ProjectCategory }))
                  }
                  className="w-full px-3 py-2 border border-[#1F1E1C]/20 bg-white"
                >
                  {PROJECT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-medium">시공 지역 *</label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={form.region}
                  onChange={(e) => setForm((p) => ({ ...p, region: e.target.value }))}
                  placeholder="대구 수성구"
                  className="w-full px-3 py-2 border border-[#1F1E1C]/20 bg-white"
                />
              </div>

              <div className="space-y-1">
                <label className="font-medium">아파트명 (선택)</label>
                <input
                  type="text"
                  maxLength={120}
                  value={form.apartmentName}
                  onChange={(e) => setForm((p) => ({ ...p, apartmentName: e.target.value }))}
                  className="w-full px-3 py-2 border border-[#1F1E1C]/20 bg-white"
                />
              </div>

              <div className="space-y-1">
                <label className="font-medium">시공 평형 *</label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={form.areaSize}
                  onChange={(e) => setForm((p) => ({ ...p, areaSize: e.target.value }))}
                  placeholder="42평형 (138㎡)"
                  className="w-full px-3 py-2 border border-[#1F1E1C]/20 bg-white"
                />
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="font-medium">시공 범위 *</label>
                <input
                  type="text"
                  required
                  maxLength={300}
                  value={form.scope}
                  onChange={(e) => setForm((p) => ({ ...p, scope: e.target.value }))}
                  placeholder="전체 철거, 단열, 창호, 원목 마루, 맞춤 가구..."
                  className="w-full px-3 py-2 border border-[#1F1E1C]/20 bg-white"
                />
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="font-medium">시공 설명 *</label>
                <textarea
                  rows={4}
                  required
                  maxLength={4000}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full px-3 py-2 border border-[#1F1E1C]/20 bg-white"
                />
              </div>
            </div>

            {/* Cover & Multi-Image Uploads */}
            <div className="space-y-4 bg-white border border-[#1F1E1C]/10 p-4 text-xs">
              {modalNotice ? (
                <div
                  className={`p-3 border text-xs ${
                    modalNotice.type === 'error'
                      ? 'bg-[#FEF2F2] border-[#DC2626]/30 text-[#B91C1C]'
                      : 'bg-[#ECFDF5] border-[#059669]/30 text-[#065F46]'
                  }`}
                >
                  {modalNotice.text}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">대표 이미지 (목록 썸네일) *</span>
                <label className="px-3 py-1.5 bg-[#1F1E1C] text-white cursor-pointer inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingField === 'cover' ? '업로드 중...' : '대표 이미지 업로드'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleUploadImages('cover', e.currentTarget)}
                  />
                </label>
              </div>
              {form.coverImage ? (
                <div className="w-48 aspect-[4/3] bg-[#EBE5DC] border border-[#1F1E1C]/15 overflow-hidden">
                  <ResilientImage src={form.coverImage} alt="대표 이미지" />
                </div>
              ) : null}

              {(
                [
                  { key: 'beforeImages', label: '시공 전 사진 (다중 선택 가능)' },
                  { key: 'afterImages', label: '시공 후 사진 (다중 선택 가능)' },
                  { key: 'galleryImages', label: '추가 시공 갤러리 (다중 선택 가능)' },
                ] as const
              ).map(({ key, label }) => (
                <div key={key} className="pt-3 border-t border-[#1F1E1C]/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{label}</span>
                    <label className="px-3 py-1.5 border border-[#1F1E1C]/20 cursor-pointer inline-flex items-center gap-1.5 hover:bg-[#FAF8F4]">
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingField === key ? '업로드 중...' : '사진 여러 장 추가'}
                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => void handleUploadImages(key, e.currentTarget)}
                      />
                    </label>
                  </div>
                  {form[key].length > 0 ? (
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                      {form[key].map((url, idx) => (
                        <div key={`${url}-${idx}`} className="relative group border border-[#1F1E1C]/10">
                          <div className="aspect-[4/3] overflow-hidden bg-[#EBE5DC]">
                            <ResilientImage src={url} alt={`${label} ${idx + 1}`} />
                          </div>
                          <div className="flex items-center justify-between p-1 bg-[#FAF8F4] text-[10px]">
                            <button
                              type="button"
                              onClick={() => setForm((p) => ({ ...p, coverImage: url }))}
                              className={`inline-flex items-center gap-0.5 ${
                                form.coverImage === url ? 'text-[#8A6A4B] font-semibold' : 'text-[#6B655D]'
                              }`}
                            >
                              <Star className="w-2.5 h-2.5" />
                              대표
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setForm((p) => ({
                                  ...p,
                                  [key]: p[key].filter((_, i) => i !== idx),
                                }))
                              }
                              className="text-[#B91C1C]"
                            >
                              삭제
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2">
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={form.isVisible}
                  onChange={(e) => setForm((p) => ({ ...p, isVisible: e.target.checked }))}
                  className="accent-[#1F1E1C]"
                />
                홈페이지에 공개 노출
              </label>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-4 py-2.5 border border-[#1F1E1C]/20 text-xs"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 bg-[#1F1E1C] text-white text-xs font-medium"
                >
                  {saving ? '저장 중...' : '시공 사례 저장'}
                </button>
              </div>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
