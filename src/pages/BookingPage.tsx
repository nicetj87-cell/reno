import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, Clock, Copy, ShieldAlert } from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { useApp } from '../contexts/AppContext';
import { db, generateTimeSlots, handleFirestoreError, maskKoreanName, OperationType } from '../lib/firebase';
import { CONSULT_TYPES } from '../types';
import type { ConsultType } from '../types';

function getTodayKst(): string {
  const nowKst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return nowKst.toISOString().slice(0, 10);
}

function getCurrentTimeKst(): string {
  const nowKst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return nowKst.toISOString().slice(11, 16);
}

function getWeekdayOfDate(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

const WEEKDAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];

export function BookingPage() {
  const { user, userProfile, businessHours, siteSettings, navigate, signInWithGoogle } = useApp();

  const initialConsultType = useMemo<ConsultType>(() => {
    const param = new URLSearchParams(window.location.search).get('type');
    if (param && CONSULT_TYPES.includes(param as ConsultType)) {
      return param as ConsultType;
    }
    return '아파트 전체 리모델링';
  }, []);

  const upcomingDates = useMemo(() => {
    const today = getTodayKst();
    const [y, m, d] = today.split('-').map(Number);
    const list: { date: string; label: string; weekday: string; isOpen: boolean }[] = [];
    for (let i = 0; i < 21; i++) {
      const dt = new Date(Date.UTC(y, m - 1, d + i));
      const iso = dt.toISOString().slice(0, 10);
      const wd = dt.getUTCDay();
      const isOpen =
        businessHours.availableDays.includes(wd) && !businessHours.holidays.includes(iso);
      list.push({
        date: iso,
        label: `${dt.getUTCMonth() + 1}.${dt.getUTCDate()}`,
        weekday: WEEKDAY_LABELS[wd],
        isOpen,
      });
    }
    return list;
  }, [businessHours.availableDays, businessHours.holidays]);

  const firstOpenDate = useMemo(() => {
    const open = upcomingDates.find((item) => item.isOpen);
    return open ? open.date : getTodayKst();
  }, [upcomingDates]);

  const [selectedDate, setSelectedDate] = useState<string>(firstOpenDate);
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [bookedTimes, setBookedTimes] = useState<string[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [region, setRegion] = useState('');
  const [apartmentName, setApartmentName] = useState('');
  const [apartmentSize, setApartmentSize] = useState('');
  const [consultType, setConsultType] = useState<ConsultType>(initialConsultType);
  const [notes, setNotes] = useState('');
  const [consentAgreed, setConsentAgreed] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [completedBooking, setCompletedBooking] = useState<{
    reservationCode: string;
    date: string;
    time: string;
    name: string;
    consultType: ConsultType;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setSelectedDate(firstOpenDate);
  }, [firstOpenDate]);

  // Auto-fill from signed-in member profile
  useEffect(() => {
    if (userProfile) {
      setName((prev) => prev || userProfile.name || '');
      setPhone((prev) => prev || userProfile.phone || '');
      setEmail((prev) => prev || userProfile.email || '');
      setRegion((prev) => prev || userProfile.region || '');
      setApartmentName((prev) => prev || userProfile.apartmentName || '');
      setApartmentSize((prev) => prev || userProfile.apartmentSize || '');
    } else if (user) {
      setName((prev) => prev || user.displayName || '');
      setEmail((prev) => prev || user.email || '');
    }
  }, [user, userProfile]);

  const allSlots = useMemo(() => generateTimeSlots(businessHours), [businessHours]);

  const isSelectedDateOpen = useMemo(() => {
    const wd = getWeekdayOfDate(selectedDate);
    return (
      selectedDate >= getTodayKst() &&
      businessHours.availableDays.includes(wd) &&
      !businessHours.holidays.includes(selectedDate)
    );
  }, [selectedDate, businessHours]);

  // Fetch booked slots from PII-free reservation_slots collection
  useEffect(() => {
    let active = true;
    async function loadBookedSlots() {
      if (!selectedDate) return;
      setSlotsLoading(true);
      setSelectedTime('');
      try {
        const q = query(
          collection(db, 'reservation_slots'),
          where('date', '==', selectedDate),
        );
        const snap = await getDocs(q);
        if (!active) return;
        const taken = snap.docs
          .map((d) => d.data() as { time?: string; status?: string })
          .filter((d) => d.status === '예약 대기' || d.status === '예약 확정')
          .map((d) => d.time || '')
          .filter(Boolean);
        setBookedTimes(taken);
      } catch {
        if (active) setBookedTimes([]);
      } finally {
        if (active) setSlotsLoading(false);
      }
    }
    void loadBookedSlots();
    return () => {
      active = false;
    };
  }, [selectedDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!isSelectedDateOpen) {
      setErrorMsg('상담 가능한 날짜를 선택해 주세요.');
      return;
    }
    if (!selectedTime) {
      setErrorMsg('상담 희망 시간을 선택해 주세요.');
      return;
    }
    if (!name.trim()) {
      setErrorMsg('성함을 입력해 주세요.');
      return;
    }
    if (!phone.trim()) {
      setErrorMsg('연락처를 입력해 주세요.');
      return;
    }
    if (!region.trim()) {
      setErrorMsg('거주 지역(예: 대구 수성구)을 입력해 주세요.');
      return;
    }
    if (!consentAgreed) {
      setErrorMsg('개인정보 수집 및 이용에 동의해 주세요.');
      return;
    }

    setSubmitting(true);
    let lockedSlotInfo: {
      reservationId: string;
      reservationCode: string;
      slotId: string;
      lookupHash: string;
    } | null = null;

    try {
      // Step 1: Server-side validation & atomic duplicate slot lock
      const res = await fetch('/api/reservations/validate-and-lock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          date: selectedDate,
          time: selectedTime,
          region: region.trim(),
          consultType,
          consentAgreed,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        reservationId?: string;
        reservationCode?: string;
        slotId?: string;
        lookupHash?: string;
      };

      if (!res.ok || !json.ok || !json.reservationId || !json.reservationCode || !json.slotId || !json.lookupHash) {
        setErrorMsg(json.error || '예약 검증 중 오류가 발생했습니다.');
        setSubmitting(false);
        return;
      }

      lockedSlotInfo = {
        reservationId: json.reservationId,
        reservationCode: json.reservationCode,
        slotId: json.slotId,
        lookupHash: json.lookupHash,
      };

      // Step 2: Atomic Firestore transaction across reservations, reservation_slots, and guest_status
      const activeUser = user && user.emailVerified ? user : null;
      const reservationRef = doc(db, 'reservations', lockedSlotInfo.reservationId);
      const slotRef = doc(db, 'reservation_slots', lockedSlotInfo.slotId);
      const guestStatusRef = doc(db, 'guest_status', lockedSlotInfo.lookupHash);

      await runTransaction(db, async (tx) => {
        const existingSlot = await tx.get(slotRef);
        if (existingSlot.exists()) {
          throw new Error('ALREADY_BOOKED');
        }

        tx.set(reservationRef, {
          reservationCode: lockedSlotInfo!.reservationCode,
          userId: activeUser ? activeUser.uid : 'guest',
          isGuest: !activeUser,
          slotId: lockedSlotInfo!.slotId,
          lookupHash: lockedSlotInfo!.lookupHash,
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          date: selectedDate,
          time: selectedTime,
          region: region.trim(),
          apartmentName: apartmentName.trim(),
          apartmentSize: apartmentSize.trim(),
          consultType,
          notes: notes.trim(),
          status: '예약 대기',
          adminMemo: '',
          consentAgreed: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        tx.set(slotRef, {
          date: selectedDate,
          time: selectedTime,
          reservationId: lockedSlotInfo!.reservationId,
          status: '예약 대기',
          createdAt: serverTimestamp(),
        });

        tx.set(guestStatusRef, {
          reservationCode: lockedSlotInfo!.reservationCode,
          maskedName: maskKoreanName(name.trim()),
          date: selectedDate,
          time: selectedTime,
          consultType,
          region: region.trim(),
          status: '예약 대기',
          updatedAt: serverTimestamp(),
        });
      });

      await fetch('/api/reservations/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slotId: lockedSlotInfo.slotId,
          reservationId: lockedSlotInfo.reservationId,
          reservationCode: lockedSlotInfo.reservationCode,
          name: name.trim(),
          phone: phone.trim(),
          date: selectedDate,
          time: selectedTime,
          region: region.trim(),
          apartmentName: apartmentName.trim(),
          apartmentSize: apartmentSize.trim(),
          consultType,
          notes: notes.trim(),
          isGuest: !activeUser,
        }),
      }).catch(() => undefined);

      setCompletedBooking({
        reservationCode: lockedSlotInfo.reservationCode,
        date: selectedDate,
        time: selectedTime,
        name: name.trim(),
        consultType,
      });
    } catch (err) {
      if (lockedSlotInfo) {
        await fetch('/api/reservations/rollback-lock', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            slotId: lockedSlotInfo.slotId,
            reservationId: lockedSlotInfo.reservationId,
          }),
        }).catch(() => undefined);
      }

      if (err instanceof Error && err.message === 'ALREADY_BOOKED') {
        setErrorMsg('선택하신 시간에 이미 예약이 접수되었습니다. 다른 시간을 선택해 주세요.');
      } else {
        try {
          handleFirestoreError(err, OperationType.WRITE, 'reservations');
        } catch {
          setErrorMsg('예약 저장 중 오류가 발생했습니다. 입력 내용을 확인 후 다시 시도해 주세요.');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (completedBooking) {
    return (
      <main className="min-h-[80vh] bg-[#FAF8F4] py-16 md:py-24 px-6">
        <div className="max-w-xl mx-auto bg-white border border-[#1F1E1C]/15 p-8 md:p-12 space-y-8">
          <div className="space-y-3">
            <p className="text-xs tracking-[0.2em] text-[#8A6A4B] font-medium">
              RESERVATION RECEIVED
            </p>
            <h1 className="text-3xl font-serif-display font-medium text-[#1F1E1C]">
              상담 예약 신청이 접수되었습니다.
            </h1>
            <p className="text-sm text-[#6B655D] leading-relaxed">
              현재 상태는 <strong className="text-[#1F1E1C]">예약 대기</strong>입니다. 담당자가
              일정을 확인하고 승인하면 최종 <strong className="text-[#1F1E1C]">예약 확정</strong>으로
              안내됩니다.
            </p>
          </div>

          <div className="bg-[#F3EFE7] border border-[#1F1E1C]/10 p-6 space-y-4">
            <div className="flex items-center justify-between gap-4 border-b border-[#1F1E1C]/10 pb-3">
              <span className="text-xs text-[#6B655D]">예약 접수번호</span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-base font-semibold tabular-nums text-[#1F1E1C]">
                  {completedBooking.reservationCode}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(completedBooking.reservationCode);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="p-1.5 text-[#6B655D] hover:text-[#1F1E1C] border border-[#1F1E1C]/15 bg-white"
                  aria-label="접수번호 복사"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#8A6A4B]" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-[#6B655D]">예약 상태</span>
              <span className="font-medium text-[#8A6A4B]">예약 대기 (관리자 승인 대기)</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-[#6B655D]">예약자</span>
              <span className="font-medium">{completedBooking.name}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-[#6B655D]">희망 일시</span>
              <span className="font-medium tabular-nums">
                {completedBooking.date} · {completedBooking.time}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-[#6B655D]">상담 유형</span>
              <span className="font-medium">{completedBooking.consultType}</span>
            </div>
          </div>

          <p className="text-xs text-[#6B655D] leading-relaxed">
            비회원으로 접수하신 경우 위 <strong>예약 접수번호</strong>와 <strong>연락처</strong>를
            통해 언제든 예약 확정 여부 확인 및 취소·변경 요청이 가능합니다.
          </p>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => navigate(user ? '/mypage' : '/lookup')}
              className="flex-1 py-3.5 px-5 bg-[#1F1E1C] text-white text-sm font-medium hover:bg-[#3A3733] transition-colors"
            >
              {user ? '내 예약 내역 확인' : '비회원 예약 조회하기'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex-1 py-3.5 px-5 border border-[#1F1E1C]/20 text-[#1F1E1C] text-sm font-medium hover:bg-[#F3EFE7] transition-colors"
            >
              홈페이지로 돌아가기
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#FAF8F4] py-14 md:py-20 px-5 md:px-10">
      <div className="max-w-[1120px] mx-auto space-y-10">
        {/* Header */}
        <div className="border-b border-[#1F1E1C]/10 pb-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3">
            <p className="text-xs tracking-[0.2em] text-[#8A6A4B] font-medium">CONSULTATION</p>
            <h1 className="text-3xl md:text-4xl font-serif-display font-medium text-[#1F1E1C]">
              인테리어 상담 예약
            </h1>
            <p className="text-sm md:text-base text-[#6B655D] max-w-xl">
              {siteSettings.serviceArea} 아파트 인테리어 및 리모델링 상담을 원하시는 날짜와 시간에
              예약하실 수 있습니다. 회원가입 없이 비회원으로도 신청 가능합니다.
            </p>
          </div>

          {!user ? (
            <div className="bg-[#F3EFE7] border border-[#1F1E1C]/10 p-4 flex items-center justify-between gap-4 shrink-0">
              <div className="text-xs text-[#4B4742]">
                <p className="font-medium text-[#1F1E1C]">Google 계정 회원 예약</p>
                <p className="text-[#6B655D] mt-0.5">내 예약 내역을 한곳에서 관리할 수 있습니다.</p>
              </div>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="px-3.5 py-2 bg-white border border-[#1F1E1C]/20 text-xs font-medium text-[#1F1E1C] hover:bg-[#1F1E1C] hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Google 로그인
              </button>
            </div>
          ) : (
            <div className="text-xs text-[#6B655D] bg-[#F3EFE7] border border-[#1F1E1C]/10 px-4 py-3">
              회원 로그인 중: <strong className="text-[#1F1E1C]">{user.email}</strong>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Left: Date & Time Picker */}
          <div className="lg:col-span-5 space-y-8">
            <div className="bg-white border border-[#1F1E1C]/10 p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-medium flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#8A6A4B]" />
                  1. 상담 희망 날짜 선택
                </h2>
                <input
                  type="date"
                  value={selectedDate}
                  min={getTodayKst()}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="text-xs border border-[#1F1E1C]/20 px-2.5 py-1.5 tabular-nums bg-[#FAF8F4]"
                  aria-label="날짜 직접 선택"
                />
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {upcomingDates.map((d) => {
                  const active = selectedDate === d.date;
                  return (
                    <button
                      key={d.date}
                      type="button"
                      disabled={!d.isOpen}
                      onClick={() => setSelectedDate(d.date)}
                      className={`py-2.5 px-1 text-center border transition-colors ${
                        !d.isOpen
                          ? 'bg-[#F3EFE7]/60 text-[#B4ADA4] border-transparent cursor-not-allowed line-through'
                          : active
                            ? 'bg-[#1F1E1C] text-white border-[#1F1E1C]'
                            : 'bg-[#FAF8F4] text-[#1F1E1C] border-[#1F1E1C]/10 hover:border-[#1F1E1C]/40'
                      }`}
                    >
                      <span className="block text-[10px] opacity-75">{d.weekday}</span>
                      <span className="block text-xs font-medium tabular-nums mt-0.5">{d.label}</span>
                    </button>
                  );
                })}
              </div>

              {!isSelectedDateOpen ? (
                <p className="text-xs text-[#B91C1C]">
                  선택하신 날짜는 상담 휴무일입니다. 다른 날짜를 선택해 주세요.
                </p>
              ) : null}
            </div>

            <div className="bg-white border border-[#1F1E1C]/10 p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-medium flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#8A6A4B]" />
                  2. 상담 희망 시간 선택
                </h2>
                <span className="text-xs text-[#6B655D] tabular-nums">{selectedDate}</span>
              </div>

              {!isSelectedDateOpen ? (
                <p className="text-sm text-[#6B655D] py-6 text-center bg-[#FAF8F4]">
                  예약 가능한 날짜를 먼저 선택해 주세요.
                </p>
              ) : slotsLoading ? (
                <div className="grid grid-cols-3 gap-2 animate-pulse">
                  {[0, 1, 2, 3, 4, 5].map((n) => (
                    <div key={n} className="h-11 bg-[#EBE5DC]" />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2.5">
                  {allSlots.map((slot) => {
                    const isToday = selectedDate === getTodayKst();
                    const isPastTime = isToday && slot <= getCurrentTimeKst();
                    const isBooked = bookedTimes.includes(slot);
                    const disabled = isPastTime || isBooked;
                    const active = selectedTime === slot;

                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={disabled}
                        onClick={() => setSelectedTime(slot)}
                        className={`py-2.5 px-2 border text-center transition-colors ${
                          disabled
                            ? 'bg-[#F3EFE7] text-[#A39B91] border-[#1F1E1C]/5 cursor-not-allowed'
                            : active
                              ? 'bg-[#1F1E1C] text-white border-[#1F1E1C]'
                              : 'bg-[#FAF8F4] text-[#1F1E1C] border-[#1F1E1C]/15 hover:border-[#1F1E1C]'
                        }`}
                      >
                        <span className="block text-sm font-medium tabular-nums">{slot}</span>
                        <span className="block text-[10px] mt-0.5 opacity-80">
                          {isBooked ? '예약 마감' : isPastTime ? '종료' : active ? '선택됨' : '가능'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              <p className="text-xs text-[#6B655D] leading-relaxed">
                동일 시간대 중복 예약 방지를 위해 이미 접수되었거나 확정된 시간은 선택할 수 없습니다.
              </p>
            </div>
          </div>

          {/* Right: Customer Information Form */}
          <div className="lg:col-span-7 bg-white border border-[#1F1E1C]/10 p-6 md:p-8 space-y-6">
            <h2 className="text-base font-medium border-b border-[#1F1E1C]/10 pb-4">
              3. 고객 및 공간 정보 입력
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#4B4742]" htmlFor="booking-name">
                  성함 <span className="text-[#8A6A4B]">*</span>
                </label>
                <input
                  id="booking-name"
                  type="text"
                  required
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="홍길동"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#1F1E1C]/20 bg-[#FAF8F4] focus:outline-none focus:border-[#1F1E1C]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#4B4742]" htmlFor="booking-phone">
                  연락처 <span className="text-[#8A6A4B]">*</span>
                </label>
                <input
                  id="booking-phone"
                  type="tel"
                  required
                  maxLength={30}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="010-0000-0000"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#1F1E1C]/20 bg-[#FAF8F4] tabular-nums focus:outline-none focus:border-[#1F1E1C]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#4B4742]" htmlFor="booking-email">
                  이메일 (선택)
                </label>
                <input
                  id="booking-email"
                  type="email"
                  maxLength={160}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="example@email.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#1F1E1C]/20 bg-[#FAF8F4] focus:outline-none focus:border-[#1F1E1C]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#4B4742]" htmlFor="booking-region">
                  거주 지역 <span className="text-[#8A6A4B]">*</span>
                </label>
                <input
                  id="booking-region"
                  type="text"
                  required
                  maxLength={100}
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  placeholder="예: 대구 수성구 / 경북 경산시"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#1F1E1C]/20 bg-[#FAF8F4] focus:outline-none focus:border-[#1F1E1C]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#4B4742]" htmlFor="booking-apt">
                  아파트명
                </label>
                <input
                  id="booking-apt"
                  type="text"
                  maxLength={120}
                  value={apartmentName}
                  onChange={(e) => setApartmentName(e.target.value)}
                  placeholder="예: 범어 힐스테이트"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#1F1E1C]/20 bg-[#FAF8F4] focus:outline-none focus:border-[#1F1E1C]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#4B4742]" htmlFor="booking-size">
                  아파트 평형
                </label>
                <input
                  id="booking-size"
                  type="text"
                  maxLength={40}
                  value={apartmentSize}
                  onChange={(e) => setApartmentSize(e.target.value)}
                  placeholder="예: 34평형"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#1F1E1C]/20 bg-[#FAF8F4] focus:outline-none focus:border-[#1F1E1C]"
                />
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-[#4B4742]">
                상담 유형 <span className="text-[#8A6A4B]">*</span>
              </span>
              <div className="flex flex-wrap gap-2">
                {CONSULT_TYPES.map((type) => {
                  const active = consultType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setConsultType(type)}
                      className={`px-3.5 py-2 text-xs font-medium border transition-colors ${
                        active
                          ? 'bg-[#1F1E1C] text-white border-[#1F1E1C]'
                          : 'bg-[#FAF8F4] text-[#4B4742] border-[#1F1E1C]/15 hover:border-[#1F1E1C]'
                      }`}
                    >
                      {type}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#4B4742]" htmlFor="booking-notes">
                상담 요청사항
              </label>
              <textarea
                id="booking-notes"
                rows={4}
                maxLength={2000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="원하시는 분위기, 공사 희망 시기, 입주 예정일, 주요 고민 사항 등을 자유롭게 남겨주세요."
                className="w-full px-3.5 py-2.5 text-sm border border-[#1F1E1C]/20 bg-[#FAF8F4] focus:outline-none focus:border-[#1F1E1C] resize-y"
              />
            </div>

            <div className="pt-2 border-t border-[#1F1E1C]/10 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <label className="flex items-start gap-2.5 text-xs text-[#4B4742] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentAgreed}
                    onChange={(e) => setConsentAgreed(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#1F1E1C]"
                  />
                  <span>
                    <strong className="text-[#1F1E1C]">[필수]</strong> 인테리어 상담 예약을 위한
                    개인정보 수집 및 이용에 동의합니다.
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowPrivacyModal(true)}
                  className="text-xs text-[#8A6A4B] underline underline-offset-2 whitespace-nowrap shrink-0"
                >
                  내용 보기
                </button>
              </div>

              {errorMsg ? (
                <div className="p-3.5 bg-[#FEF2F2] border border-[#DC2626]/30 text-xs text-[#B91C1C] flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              ) : null}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-4 bg-[#1F1E1C] text-white text-sm font-medium hover:bg-[#3A3733] disabled:opacity-50 transition-colors"
              >
                {submitting ? '예약 접수 중...' : '무료 인테리어 상담 예약 신청'}
              </button>
            </div>
          </div>
        </form>
      </div>

      {showPrivacyModal ? (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#FAF8F4] max-w-lg w-full p-6 border border-[#1F1E1C]/20 space-y-4">
            <h3 className="text-lg font-serif-display font-medium">개인정보 수집 및 이용 안내</h3>
            <div className="max-h-72 overflow-y-auto text-xs text-[#4B4742] leading-relaxed whitespace-pre-line border border-[#1F1E1C]/10 bg-white p-4">
              {siteSettings.privacyPolicy}
            </div>
            <button
              type="button"
              onClick={() => setShowPrivacyModal(false)}
              className="w-full py-2.5 bg-[#1F1E1C] text-white text-xs font-medium"
            >
              확인
            </button>
          </div>
        </div>
      ) : null}
    </main>
  );
}
