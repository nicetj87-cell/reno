import React, { useCallback, useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { LogOut, UserCheck } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Reservation } from '../types';

export function MyPage() {
  const {
    authReady,
    user,
    userProfile,
    isAdmin,
    profileLoading,
    signInWithGoogle,
    logout,
    saveUserProfile,
    navigate,
  } = useApp();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [region, setRegion] = useState('');
  const [apartmentName, setApartmentName] = useState('');
  const [apartmentSize, setApartmentSize] = useState('');
  const [privacyAgreed, setPrivacyAgreed] = useState(false);

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState('');

  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loadingRes, setLoadingRes] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (userProfile) {
      setName(userProfile.name);
      setPhone(userProfile.phone);
      setRegion(userProfile.region);
      setApartmentName(userProfile.apartmentName);
      setApartmentSize(userProfile.apartmentSize);
      setPrivacyAgreed(userProfile.privacyAgreed);
    } else if (user) {
      setName(user.displayName || '');
    }
  }, [user, userProfile]);

  const loadMyReservations = useCallback(async () => {
    if (!authReady || !user) return;
    setLoadingRes(true);
    try {
      const q = query(
        collection(db, 'reservations'),
        where('userId', '==', user.uid),
        orderBy('createdAt', 'desc'),
        limit(50),
      );
      const snap = await getDocs(q);
      setReservations(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Reservation, 'id'>) })),
      );
    } catch {
      try {
        const qFallback = query(
          collection(db, 'reservations'),
          where('userId', '==', user.uid),
          limit(50),
        );
        const snapFallback = await getDocs(qFallback);
        setReservations(
          snapFallback.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Reservation, 'id'>),
          })),
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'reservations');
      }
    } finally {
      setLoadingRes(false);
    }
  }, [authReady, user]);

  useEffect(() => {
    void loadMyReservations();
  }, [loadMyReservations]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileNotice('');
    if (!userProfile && !privacyAgreed) {
      setProfileNotice('개인정보 수집 및 이용에 동의해 주세요.');
      return;
    }
    setSavingProfile(true);
    try {
      await saveUserProfile({
        name,
        phone,
        region,
        apartmentName,
        apartmentSize,
        privacyAgreed: true,
      });
      setProfileNotice('회원 정보가 안전하게 저장되었습니다.');
    } catch {
      setProfileNotice('정보 저장 중 오류가 발생했습니다.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleMemberStatusRequest = async (
    item: Reservation,
    nextStatus: '예약 취소' | '예약 변경 요청',
  ) => {
    setActionBusyId(item.id);
    try {
      await updateDoc(doc(db, 'reservations', item.id), {
        status: nextStatus,
        notes: `${item.notes ? `${item.notes}\n` : ''}[회원 요청] ${nextStatus}`,
        updatedAt: serverTimestamp(),
      });
      const token = await auth.currentUser?.getIdToken();
      if (token) {
        await fetch('/api/reservations/notify-request', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            reservationCode: item.reservationCode,
            requestType: nextStatus,
            reason: `회원 마이페이지에서 ${nextStatus} 접수`,
            date: item.date,
            time: item.time,
          }),
        }).catch(() => undefined);
      }
      await loadMyReservations();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `reservations/${item.id}`);
    } finally {
      setActionBusyId(null);
    }
  };

  if (!authReady || profileLoading) {
    return (
      <main className="min-h-[75vh] bg-[#FAF8F4] flex items-center justify-center p-6">
        <p className="text-sm text-[#6B655D]">계정 정보를 확인하고 있습니다...</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="min-h-[80vh] bg-[#FAF8F4] py-20 px-6 flex items-center justify-center">
        <div className="max-w-md w-full bg-white border border-[#1F1E1C]/15 p-8 md:p-10 space-y-6">
          <div className="space-y-2">
            <p className="text-xs tracking-[0.2em] text-[#8A6A4B] font-medium">MEMBER PORTAL</p>
            <h1 className="text-3xl font-serif-display font-medium text-[#1F1E1C]">
              로그인 및 회원가입
            </h1>
            <p className="text-sm text-[#6B655D] leading-relaxed">
              Google 계정으로 안전하게 로그인하여 상담 예약 내역 확인, 일정 상태 조회 및 회원 정보
              관리를 이용하실 수 있습니다.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="w-full py-3.5 px-5 bg-[#1F1E1C] text-white text-sm font-medium hover:bg-[#3A3733] transition-colors"
          >
            Google 계정으로 계속하기
          </button>

          <div className="pt-4 border-t border-[#1F1E1C]/10 flex items-center justify-between text-xs text-[#6B655D]">
            <span>비회원으로 예약하셨나요?</span>
            <button
              type="button"
              onClick={() => navigate('/lookup')}
              className="text-[#1F1E1C] underline underline-offset-2 font-medium"
            >
              비회원 예약 조회
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#FAF8F4] py-14 md:py-20 px-5 md:px-10">
      <div className="max-w-[1120px] mx-auto space-y-12">
        {/* Top Member Header */}
        <div className="border-b border-[#1F1E1C]/10 pb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs tracking-[0.2em] text-[#8A6A4B] font-medium">MY PAGE</p>
            <h1 className="text-3xl font-serif-display font-medium text-[#1F1E1C]">
              {userProfile ? `${userProfile.name}님, 안녕하세요.` : '회원 정보 등록'}
            </h1>
            <p className="text-xs text-[#6B655D]">{user.email}</p>
          </div>

          <div className="flex items-center gap-3">
            {isAdmin ? (
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className="px-4 py-2.5 bg-[#8A6A4B] text-white text-xs font-medium hover:bg-[#73563B] transition-colors"
              >
                관리자 콘솔 이동
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void logout()}
              className="px-4 py-2.5 border border-[#1F1E1C]/20 text-xs font-medium text-[#1F1E1C] hover:bg-[#F3EFE7] transition-colors inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              로그아웃
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Profile Form */}
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-5 bg-white border border-[#1F1E1C]/10 p-6 md:p-8 space-y-5 self-start"
          >
            <div className="flex items-center gap-2 border-b border-[#1F1E1C]/10 pb-3">
              <UserCheck className="w-4 h-4 text-[#8A6A4B]" />
              <h2 className="text-base font-medium">
                {userProfile ? '회원 정보 수정' : '신규 회원가입 정보 입력'}
              </h2>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#4B4742]">성함 *</label>
              <input
                type="text"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#1F1E1C]/20 bg-[#FAF8F4]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#4B4742]">연락처 *</label>
              <input
                type="tel"
                required
                maxLength={30}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="010-0000-0000"
                className="w-full px-3.5 py-2.5 text-sm border border-[#1F1E1C]/20 bg-[#FAF8F4] tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#4B4742]">거주 지역</label>
              <input
                type="text"
                maxLength={100}
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                placeholder="대구 수성구"
                className="w-full px-3.5 py-2.5 text-sm border border-[#1F1E1C]/20 bg-[#FAF8F4]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#4B4742]">아파트명</label>
                <input
                  type="text"
                  maxLength={120}
                  value={apartmentName}
                  onChange={(e) => setApartmentName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#1F1E1C]/20 bg-[#FAF8F4]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#4B4742]">평형</label>
                <input
                  type="text"
                  maxLength={40}
                  value={apartmentSize}
                  onChange={(e) => setApartmentSize(e.target.value)}
                  placeholder="34평형"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#1F1E1C]/20 bg-[#FAF8F4]"
                />
              </div>
            </div>

            {!userProfile ? (
              <label className="flex items-start gap-2 text-xs text-[#4B4742] pt-1">
                <input
                  type="checkbox"
                  checked={privacyAgreed}
                  onChange={(e) => setPrivacyAgreed(e.target.checked)}
                  className="mt-0.5 accent-[#1F1E1C]"
                />
                <span>개인정보 수집 및 이용 약관에 동의합니다.</span>
              </label>
            ) : null}

            {profileNotice ? (
              <p className="text-xs text-[#8A6A4B] bg-[#F3EFE7] p-3">{profileNotice}</p>
            ) : null}

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full py-3 bg-[#1F1E1C] text-white text-xs font-medium hover:bg-[#3A3733] transition-colors"
            >
              {savingProfile ? '저장 중...' : userProfile ? '회원 정보 저장' : '회원 가입 완료'}
            </button>
          </form>

          {/* My Reservations List */}
          <div className="lg:col-span-7 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-serif-display font-medium">내 상담 예약 내역</h2>
              <button
                type="button"
                onClick={() => navigate('/booking')}
                className="px-4 py-2 bg-[#1F1E1C] text-white text-xs font-medium hover:bg-[#3A3733] transition-colors"
              >
                새 상담 예약하기
              </button>
            </div>

            {loadingRes ? (
              <div className="p-10 bg-white border border-[#1F1E1C]/10 text-center text-sm text-[#6B655D]">
                예약 내역을 불러오는 중입니다...
              </div>
            ) : reservations.length === 0 ? (
              <div className="p-12 bg-white border border-[#1F1E1C]/10 text-center space-y-3">
                <p className="text-sm text-[#1F1E1C] font-medium">아직 접수된 상담 예약이 없습니다.</p>
                <p className="text-xs text-[#6B655D]">
                  원하는 날짜와 시간에 무료 인테리어 상담을 예약해 보세요.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {reservations.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white border border-[#1F1E1C]/10 p-6 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1F1E1C]/10 pb-3">
                      <div className="space-y-0.5">
                        <span className="font-mono text-xs text-[#6B655D] tabular-nums">
                          {item.reservationCode}
                        </span>
                        <h3 className="text-base font-medium text-[#1F1E1C]">
                          {item.consultType}
                        </h3>
                      </div>
                      <span
                        className={`px-3 py-1 text-xs font-medium border ${
                          item.status === '예약 확정'
                            ? 'bg-[#ECFDF5] text-[#065F46] border-[#059669]/30'
                            : item.status === '예약 취소'
                              ? 'bg-[#FEF2F2] text-[#991B1B] border-[#DC2626]/30'
                              : 'bg-[#FFFBEB] text-[#92400E] border-[#D97706]/30'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <span className="text-[#6B655D] block">희망 일시</span>
                        <span className="font-medium tabular-nums mt-0.5 block">
                          {item.date} · {item.time}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#6B655D] block">지역 / 단지</span>
                        <span className="font-medium mt-0.5 block">
                          {item.region} {item.apartmentName ? `· ${item.apartmentName}` : ''}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#6B655D] block">평형</span>
                        <span className="font-medium mt-0.5 block">
                          {item.apartmentSize || '-'}
                        </span>
                      </div>
                    </div>

                    {item.notes ? (
                      <p className="text-xs text-[#4B4742] bg-[#FAF8F4] p-3 border border-[#1F1E1C]/5 whitespace-pre-line">
                        {item.notes}
                      </p>
                    ) : null}

                    {(item.status === '예약 대기' || item.status === '예약 확정') ? (
                      <div className="flex flex-wrap gap-2 pt-2">
                        <button
                          type="button"
                          disabled={actionBusyId === item.id}
                          onClick={() => void handleMemberStatusRequest(item, '예약 변경 요청')}
                          className="px-3 py-1.5 border border-[#1F1E1C]/20 text-xs text-[#1F1E1C] hover:bg-[#F3EFE7]"
                        >
                          일정 변경 요청
                        </button>
                        <button
                          type="button"
                          disabled={actionBusyId === item.id}
                          onClick={() => void handleMemberStatusRequest(item, '예약 취소')}
                          className="px-3 py-1.5 border border-[#DC2626]/30 text-xs text-[#B91C1C] hover:bg-[#FEF2F2]"
                        >
                          예약 취소하기
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
