import React, { useState } from 'react';
import { Upload } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { uploadImageFiles } from '../../lib/upload';
import { useApp } from '../../contexts/AppContext';
import type { BusinessHours, SiteSettings } from '../../types';
import { ResilientImage } from '../ResilientImage';

const WEEKDAYS = [
  { day: 1, label: '월' },
  { day: 2, label: '화' },
  { day: 3, label: '수' },
  { day: 4, label: '목' },
  { day: 5, label: '금' },
  { day: 6, label: '토' },
  { day: 0, label: '일' },
];

export function AdminSettingsTab({
  section,
}: {
  section: 'homepage' | 'sns' | 'company' | 'hours';
}) {
  const { siteSettings, businessHours, refreshSiteSettings, refreshBusinessHours } = useApp();

  const [siteForm, setSiteForm] = useState<SiteSettings>(siteSettings);
  const [hoursForm, setHoursForm] = useState<BusinessHours>(businessHours);
  const [newHoliday, setNewHoliday] = useState('');
  const [uploading, setUploading] = useState<'logoUrl' | 'heroImageUrl' | 'aboutImageUrl' | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  const handleUploadAsset = async (
    target: 'logoUrl' | 'heroImageUrl' | 'aboutImageUrl',
    inputEl: HTMLInputElement,
  ) => {
    const files = inputEl.files;
    if (!files || files.length === 0) return;
    const picked = Array.from(files);
    inputEl.value = '';

    setUploading(target);
    setNotice('');
    try {
      const urls = await uploadImageFiles(picked);
      if (!urls[0]) {
        throw new Error('업로드된 이미지 URL을 받지 못했습니다.');
      }
      setSiteForm((prev) => ({ ...prev, [target]: urls[0] }));
      setNotice('이미지가 업로드되었습니다. 하단의 저장 버튼을 눌러 반영해 주세요.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : '이미지 업로드 오류');
    } finally {
      setUploading(null);
    }
  };

  const handleSaveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice('');
    try {
      await setDoc(doc(db, 'site_settings', 'main'), {
        companyName: siteForm.companyName.trim(),
        brandEn: siteForm.brandEn.trim(),
        logoUrl: siteForm.logoUrl.trim(),
        heroImageUrl: siteForm.heroImageUrl.trim(),
        heroTitle: siteForm.heroTitle.trim(),
        heroSubtitle: siteForm.heroSubtitle.trim(),
        heroPrimaryCta: siteForm.heroPrimaryCta.trim(),
        heroSecondaryCta: siteForm.heroSecondaryCta.trim(),
        aboutTitle: siteForm.aboutTitle.trim(),
        aboutDescription: siteForm.aboutDescription.trim(),
        aboutImageUrl: siteForm.aboutImageUrl.trim(),
        phone: siteForm.phone.trim(),
        email: siteForm.email.trim(),
        address: siteForm.address.trim(),
        serviceArea: siteForm.serviceArea.trim(),
        naverBlogUrl: siteForm.naverBlogUrl.trim(),
        instagramUrl: siteForm.instagramUrl.trim(),
        youtubeUrl: siteForm.youtubeUrl.trim(),
        privacyPolicy: siteForm.privacyPolicy,
        termsOfService: siteForm.termsOfService,
        updatedAt: serverTimestamp(),
      });
      await refreshSiteSettings();
      setNotice('변경 사항이 홈페이지에 즉시 반영되었습니다.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'site_settings/main');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBusinessHours = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice('');
    try {
      const payload = {
        availableDays: hoursForm.availableDays,
        startTime: hoursForm.startTime,
        endTime: hoursForm.endTime,
        intervalMinutes: hoursForm.intervalMinutes,
        holidays: hoursForm.holidays,
      };
      await setDoc(doc(db, 'business_hours', 'main'), {
        ...payload,
        updatedAt: serverTimestamp(),
      });

      const token = await auth.currentUser?.getIdToken();
      if (token) {
        await fetch('/api/reservations/sync-business-hours', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
      }

      await refreshBusinessHours();
      setNotice('상담 가능 요일 및 시간 설정이 저장되었습니다.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'business_hours/main');
    } finally {
      setSaving(false);
    }
  };

  if (section === 'hours') {
    return (
      <form
        onSubmit={handleSaveBusinessHours}
        className="bg-white border border-[#1F1E1C]/10 p-6 md:p-8 space-y-6 max-w-2xl"
      >
        <div className="border-b border-[#1F1E1C]/10 pb-4">
          <h2 className="text-lg font-serif-display font-medium">상담 가능 시간 및 휴무일 관리</h2>
          <p className="text-xs text-[#6B655D] mt-1">
            예약 페이지의 달력과 선택 가능한 시간 슬롯에 즉시 반영됩니다.
          </p>
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-medium">상담 가능 요일</span>
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS.map((w) => {
              const active = hoursForm.availableDays.includes(w.day);
              return (
                <button
                  key={w.day}
                  type="button"
                  onClick={() =>
                    setHoursForm((prev) => ({
                      ...prev,
                      availableDays: active
                        ? prev.availableDays.filter((d) => d !== w.day)
                        : [...prev.availableDays, w.day],
                    }))
                  }
                  className={`w-10 h-10 text-xs font-medium border ${
                    active
                      ? 'bg-[#1F1E1C] text-white border-[#1F1E1C]'
                      : 'bg-[#FAF8F4] text-[#6B655D] border-[#1F1E1C]/15'
                  }`}
                >
                  {w.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="space-y-1">
            <label className="font-medium">시작 시간</label>
            <input
              type="time"
              value={hoursForm.startTime}
              onChange={(e) => setHoursForm((p) => ({ ...p, startTime: e.target.value }))}
              className="w-full px-3 py-2 border border-[#1F1E1C]/20 bg-[#FAF8F4] tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <label className="font-medium">종료 시간</label>
            <input
              type="time"
              value={hoursForm.endTime}
              onChange={(e) => setHoursForm((p) => ({ ...p, endTime: e.target.value }))}
              className="w-full px-3 py-2 border border-[#1F1E1C]/20 bg-[#FAF8F4] tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <label className="font-medium">예약 시간 간격</label>
            <select
              value={hoursForm.intervalMinutes}
              onChange={(e) =>
                setHoursForm((p) => ({
                  ...p,
                  intervalMinutes: Number(e.target.value) === 30 ? 30 : 60,
                }))
              }
              className="w-full px-3 py-2 border border-[#1F1E1C]/20 bg-[#FAF8F4]"
            >
              <option value={60}>60분 간격</option>
              <option value={30}>30분 간격</option>
            </select>
          </div>
        </div>

        <div className="space-y-2 text-xs">
          <span className="block font-medium">지정 휴무일</span>
          <div className="flex gap-2">
            <input
              type="date"
              value={newHoliday}
              onChange={(e) => setNewHoliday(e.target.value)}
              className="px-3 py-2 border border-[#1F1E1C]/20 bg-[#FAF8F4] tabular-nums"
            />
            <button
              type="button"
              onClick={() => {
                if (newHoliday && !hoursForm.holidays.includes(newHoliday)) {
                  setHoursForm((p) => ({ ...p, holidays: [...p.holidays, newHoliday] }));
                  setNewHoliday('');
                }
              }}
              className="px-4 py-2 border border-[#1F1E1C]/20 hover:bg-[#F3EFE7]"
            >
              휴무일 추가
            </button>
          </div>
          {hoursForm.holidays.length > 0 ? (
            <div className="flex flex-wrap gap-2 pt-2">
              {hoursForm.holidays.map((h) => (
                <span
                  key={h}
                  className="inline-flex items-center gap-2 px-2.5 py-1 bg-[#F3EFE7] border border-[#1F1E1C]/15 tabular-nums"
                >
                  {h}
                  <button
                    type="button"
                    onClick={() =>
                      setHoursForm((p) => ({
                        ...p,
                        holidays: p.holidays.filter((d) => d !== h),
                      }))
                    }
                    className="text-[#B91C1C]"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          ) : null}
        </div>

        {notice ? <p className="text-xs text-[#8A6A4B] bg-[#F3EFE7] p-3">{notice}</p> : null}

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-3 bg-[#1F1E1C] text-white text-xs font-medium"
        >
          {saving ? '저장 중...' : '상담 일정 설정 저장'}
        </button>
      </form>
    );
  }

  return (
    <form
      onSubmit={handleSaveSiteSettings}
      className="bg-white border border-[#1F1E1C]/10 p-6 md:p-8 space-y-6 max-w-3xl"
    >
      {section === 'homepage' ? (
        <>
          <div className="border-b border-[#1F1E1C]/10 pb-4">
            <h2 className="text-lg font-serif-display font-medium">메인 페이지 콘텐츠 관리</h2>
            <p className="text-xs text-[#6B655D] mt-1">
              로고, 메인 배경 사진, 메인 문구 및 회사 소개 텍스트를 변경할 수 있습니다.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-medium">로고 이미지 (선택)</span>
                <label className="px-3 py-1.5 border border-[#1F1E1C]/20 cursor-pointer inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  {uploading === 'logoUrl' ? '업로드 중...' : '로고 업로드'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleUploadAsset('logoUrl', e.currentTarget)}
                  />
                </label>
              </div>
              {siteForm.logoUrl ? (
                <div className="flex items-center gap-3 p-2 bg-[#FAF8F4] border border-[#1F1E1C]/10">
                  <img
                    src={siteForm.logoUrl}
                    alt="로고 미리보기"
                    className="h-8 object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => setSiteForm((p) => ({ ...p, logoUrl: '' }))}
                    className="text-[#B91C1C] ml-auto"
                  >
                    제거
                  </button>
                </div>
              ) : (
                <p className="text-[#6B655D]">이미지 미등록 시 텍스트 로고(RENO INTERIOR)로 표시됩니다.</p>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-medium">메인 배경 이미지 *</span>
                <label className="px-3 py-1.5 bg-[#1F1E1C] text-white cursor-pointer inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  {uploading === 'heroImageUrl' ? '업로드 중...' : '배경 이미지 변경'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleUploadAsset('heroImageUrl', e.currentTarget)}
                  />
                </label>
              </div>
              <div className="aspect-[16/9] bg-[#EBE5DC] overflow-hidden border border-[#1F1E1C]/10">
                <ResilientImage src={siteForm.heroImageUrl} alt="메인 배경 미리보기" />
              </div>
            </div>

            <div className="md:col-span-2 space-y-2 pt-2 border-t border-[#1F1E1C]/10">
              <div className="flex items-center justify-between">
                <span className="font-medium">브랜드 소개 오른쪽 이미지 (섹션 2) *</span>
                <label className="px-3 py-1.5 bg-[#1F1E1C] text-white cursor-pointer inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  {uploading === 'aboutImageUrl' ? '업로드 중...' : '브랜드 소개 사진 변경'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleUploadAsset('aboutImageUrl', e.currentTarget)}
                  />
                </label>
              </div>
              <div className="max-w-md aspect-[4/3] bg-[#EBE5DC] overflow-hidden border border-[#1F1E1C]/10">
                <ResilientImage src={siteForm.aboutImageUrl} alt="브랜드 소개 이미지 미리보기" />
              </div>
            </div>
          </div>

          <div className="space-y-4 text-xs">
            <div className="space-y-1">
              <label className="font-medium">메인 제목 (카피)</label>
              <input
                type="text"
                required
                maxLength={200}
                value={siteForm.heroTitle}
                onChange={(e) => setSiteForm((p) => ({ ...p, heroTitle: e.target.value }))}
                className="w-full px-3 py-2.5 border border-[#1F1E1C]/20 bg-[#FAF8F4]"
              />
            </div>

            <div className="space-y-1">
              <label className="font-medium">메인 서브 설명 문구</label>
              <textarea
                rows={2}
                required
                maxLength={400}
                value={siteForm.heroSubtitle}
                onChange={(e) => setSiteForm((p) => ({ ...p, heroSubtitle: e.target.value }))}
                className="w-full px-3 py-2.5 border border-[#1F1E1C]/20 bg-[#FAF8F4]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="font-medium">상담 예약 버튼 문구</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={siteForm.heroPrimaryCta}
                  onChange={(e) => setSiteForm((p) => ({ ...p, heroPrimaryCta: e.target.value }))}
                  className="w-full px-3 py-2.5 border border-[#1F1E1C]/20 bg-[#FAF8F4]"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium">시공 사례 버튼 문구</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={siteForm.heroSecondaryCta}
                  onChange={(e) => setSiteForm((p) => ({ ...p, heroSecondaryCta: e.target.value }))}
                  className="w-full px-3 py-2.5 border border-[#1F1E1C]/20 bg-[#FAF8F4]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-medium">브랜드 소개 제목</label>
              <input
                type="text"
                required
                maxLength={200}
                value={siteForm.aboutTitle}
                onChange={(e) => setSiteForm((p) => ({ ...p, aboutTitle: e.target.value }))}
                className="w-full px-3 py-2.5 border border-[#1F1E1C]/20 bg-[#FAF8F4]"
              />
            </div>

            <div className="space-y-1">
              <label className="font-medium">회사 소개 문구</label>
              <textarea
                rows={4}
                required
                maxLength={2000}
                value={siteForm.aboutDescription}
                onChange={(e) => setSiteForm((p) => ({ ...p, aboutDescription: e.target.value }))}
                className="w-full px-3 py-2.5 border border-[#1F1E1C]/20 bg-[#FAF8F4]"
              />
            </div>
          </div>
        </>
      ) : null}

      {section === 'sns' ? (
        <>
          <div className="border-b border-[#1F1E1C]/10 pb-4">
            <h2 className="text-lg font-serif-display font-medium">SNS 채널 링크 관리</h2>
            <p className="text-xs text-[#6B655D] mt-1">
              URL을 입력하고 저장하면 홈페이지 SNS 섹션에 자동 노출됩니다. 빈 칸으로 두면 홈페이지에
              표시되지 않습니다.
            </p>
          </div>

          <div className="space-y-4 text-xs">
            <div className="space-y-1">
              <label className="font-medium">네이버 블로그 URL</label>
              <input
                type="url"
                maxLength={500}
                value={siteForm.naverBlogUrl}
                onChange={(e) => setSiteForm((p) => ({ ...p, naverBlogUrl: e.target.value }))}
                placeholder="https://blog.naver.com/..."
                className="w-full px-3 py-2.5 border border-[#1F1E1C]/20 bg-[#FAF8F4]"
              />
            </div>
            <div className="space-y-1">
              <label className="font-medium">인스타그램 URL</label>
              <input
                type="url"
                maxLength={500}
                value={siteForm.instagramUrl}
                onChange={(e) => setSiteForm((p) => ({ ...p, instagramUrl: e.target.value }))}
                placeholder="https://www.instagram.com/..."
                className="w-full px-3 py-2.5 border border-[#1F1E1C]/20 bg-[#FAF8F4]"
              />
            </div>
            <div className="space-y-1">
              <label className="font-medium">유튜브 URL</label>
              <input
                type="url"
                maxLength={500}
                value={siteForm.youtubeUrl}
                onChange={(e) => setSiteForm((p) => ({ ...p, youtubeUrl: e.target.value }))}
                placeholder="https://www.youtube.com/..."
                className="w-full px-3 py-2.5 border border-[#1F1E1C]/20 bg-[#FAF8F4]"
              />
            </div>
          </div>
        </>
      ) : null}

      {section === 'company' ? (
        <>
          <div className="border-b border-[#1F1E1C]/10 pb-4">
            <h2 className="text-lg font-serif-display font-medium">회사 기본 정보 및 약관 관리</h2>
            <p className="text-xs text-[#6B655D] mt-1">
              대표 전화번호는 준비되었을 때 입력하시면 푸터에 즉시 반영됩니다.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <label className="font-medium">회사명</label>
              <input
                type="text"
                required
                maxLength={120}
                value={siteForm.companyName}
                onChange={(e) => setSiteForm((p) => ({ ...p, companyName: e.target.value }))}
                className="w-full px-3 py-2.5 border border-[#1F1E1C]/20 bg-[#FAF8F4]"
              />
            </div>
            <div className="space-y-1">
              <label className="font-medium">영문 브랜드명</label>
              <input
                type="text"
                required
                maxLength={80}
                value={siteForm.brandEn}
                onChange={(e) => setSiteForm((p) => ({ ...p, brandEn: e.target.value }))}
                className="w-full px-3 py-2.5 border border-[#1F1E1C]/20 bg-[#FAF8F4]"
              />
            </div>
            <div className="space-y-1">
              <label className="font-medium">대표 전화번호 (미정 시 공란)</label>
              <input
                type="text"
                maxLength={40}
                value={siteForm.phone}
                onChange={(e) => setSiteForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="053-000-0000"
                className="w-full px-3 py-2.5 border border-[#1F1E1C]/20 bg-[#FAF8F4] tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="font-medium">대표 이메일</label>
              <input
                type="email"
                maxLength={160}
                value={siteForm.email}
                onChange={(e) => setSiteForm((p) => ({ ...p, email: e.target.value }))}
                className="w-full px-3 py-2.5 border border-[#1F1E1C]/20 bg-[#FAF8F4]"
              />
            </div>
            <div className="space-y-1">
              <label className="font-medium">영업 지역</label>
              <input
                type="text"
                required
                maxLength={120}
                value={siteForm.serviceArea}
                onChange={(e) => setSiteForm((p) => ({ ...p, serviceArea: e.target.value }))}
                className="w-full px-3 py-2.5 border border-[#1F1E1C]/20 bg-[#FAF8F4]"
              />
            </div>
            <div className="space-y-1">
              <label className="font-medium">사업장 주소</label>
              <input
                type="text"
                maxLength={300}
                value={siteForm.address}
                onChange={(e) => setSiteForm((p) => ({ ...p, address: e.target.value }))}
                className="w-full px-3 py-2.5 border border-[#1F1E1C]/20 bg-[#FAF8F4]"
              />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <label className="font-medium">개인정보 처리방침</label>
              <textarea
                rows={5}
                maxLength={15000}
                value={siteForm.privacyPolicy}
                onChange={(e) => setSiteForm((p) => ({ ...p, privacyPolicy: e.target.value }))}
                className="w-full px-3 py-2.5 border border-[#1F1E1C]/20 bg-[#FAF8F4]"
              />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <label className="font-medium">이용약관</label>
              <textarea
                rows={5}
                maxLength={15000}
                value={siteForm.termsOfService}
                onChange={(e) => setSiteForm((p) => ({ ...p, termsOfService: e.target.value }))}
                className="w-full px-3 py-2.5 border border-[#1F1E1C]/20 bg-[#FAF8F4]"
              />
            </div>
          </div>
        </>
      ) : null}

      {notice ? <p className="text-xs text-[#8A6A4B] bg-[#F3EFE7] p-3">{notice}</p> : null}

      <button
        type="submit"
        disabled={saving}
        className="px-6 py-3 bg-[#1F1E1C] text-white text-xs font-medium hover:bg-[#3A3733]"
      >
        {saving ? '저장 중...' : '설정 저장 및 반영'}
      </button>
    </form>
  );
}
