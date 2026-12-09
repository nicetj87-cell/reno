import React, { useState } from 'react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Search, ShieldAlert } from 'lucide-react';
import { db, handleFirestoreError, normalizePhone, OperationType, sha256Hex } from '../lib/firebase';
import type { GuestStatusRecord } from '../types';

export function GuestLookupPage() {
  const [reservationCode, setReservationCode] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [record, setRecord] = useState<GuestStatusRecord | null>(null);
  const [lookupHash, setLookupHash] = useState('');

  const [requestType, setRequestType] = useState<'예약 취소' | '예약 변경 요청'>('예약 변경 요청');
  const [reason, setReason] = useState('');
  const [requestSent, setRequestSent] = useState(false);
  const [sendingRequest, setSendingRequest] = useState(false);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setRecord(null);
    setRequestSent(false);

    const code = reservationCode.trim().toUpperCase();
    const digits = normalizePhone(phone);
    if (!/^RENO-[0-9]{6}-[0-9]{4}$/.test(code)) {
      setErrorMsg('올바른 예약 접수번호(예: RENO-261215-4829)를 입력해 주세요.');
      return;
    }
    if (digits.length < 9) {
      setErrorMsg('예약 시 입력하신 연락처를 정확히 입력해 주세요.');
      return;
    }

    setLoading(true);
    try {
      const hash = await sha256Hex(`${code}:${digits}`);
      const snap = await getDoc(doc(db, 'guest_status', hash));
      if (!snap.exists()) {
        setErrorMsg('일치하는 예약 내역을 찾을 수 없습니다. 접수번호와 연락처를 다시 확인해 주세요.');
      } else {
        setLookupHash(hash);
        setRecord(snap.data() as GuestStatusRecord);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'guest_status');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record || !lookupHash) return;
    setSendingRequest(true);
    setErrorMsg('');
    const reqId = `greq_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    try {
      await setDoc(doc(db, 'guest_requests', reqId), {
        reservationCode: record.reservationCode,
        lookupHash,
        requestType,
        reason: reason.trim() || `${requestType} 요청`,
        processed: false,
        createdAt: serverTimestamp(),
      });
      await fetch('/api/reservations/notify-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reservationCode: record.reservationCode,
          lookupHash,
          requestType,
          reason: reason.trim() || `${requestType} 요청`,
          date: record.date,
          time: record.time,
        }),
      }).catch(() => undefined);
      setRequestSent(true);
      setReason('');
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.CREATE, `guest_requests/${reqId}`);
      } catch {
        setErrorMsg('요청 접수 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
      }
    } finally {
      setSendingRequest(false);
    }
  };

  return (
    <main className="min-h-[80vh] bg-[#FAF8F4] py-14 md:py-24 px-5 md:px-10">
      <div className="max-w-2xl mx-auto space-y-10">
        <div className="space-y-3 border-b border-[#1F1E1C]/10 pb-6">
          <p className="text-xs tracking-[0.2em] text-[#8A6A4B] font-medium">GUEST LOOKUP</p>
          <h1 className="text-3xl font-serif-display font-medium text-[#1F1E1C]">
            비회원 예약 조회
          </h1>
          <p className="text-sm text-[#6B655D]">
            예약 접수 시 발급된 접수번호와 연락처를 입력하시면 실시간 예약 상태 확인 및 변경·취소
            요청이 가능합니다.
          </p>
        </div>

        <form
          onSubmit={handleLookup}
          className="bg-white border border-[#1F1E1C]/10 p-6 md:p-8 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#4B4742]" htmlFor="lookup-code">
                예약 접수번호
              </label>
              <input
                id="lookup-code"
                type="text"
                required
                value={reservationCode}
                onChange={(e) => setReservationCode(e.target.value)}
                placeholder="RENO-261215-4829"
                className="w-full px-3.5 py-2.5 text-sm border border-[#1F1E1C]/20 bg-[#FAF8F4] font-mono uppercase focus:outline-none focus:border-[#1F1E1C]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#4B4742]" htmlFor="lookup-phone">
                예약자 연락처
              </label>
              <input
                id="lookup-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="010-0000-0000"
                className="w-full px-3.5 py-2.5 text-sm border border-[#1F1E1C]/20 bg-[#FAF8F4] tabular-nums focus:outline-none focus:border-[#1F1E1C]"
              />
            </div>
          </div>

          {errorMsg ? (
            <div className="p-3.5 bg-[#FEF2F2] border border-[#DC2626]/30 text-xs text-[#B91C1C] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 bg-[#1F1E1C] text-white text-sm font-medium hover:bg-[#3A3733] transition-colors inline-flex items-center justify-center gap-2"
          >
            <Search className="w-4 h-4" />
            {loading ? '조회 중...' : '예약 내역 조회하기'}
          </button>
        </form>

        {record ? (
          <div className="bg-white border border-[#1F1E1C]/15 p-6 md:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1F1E1C]/10 pb-4">
              <div>
                <p className="text-xs text-[#6B655D]">예약 접수번호</p>
                <p className="font-mono text-base font-semibold tabular-nums">
                  {record.reservationCode}
                </p>
              </div>
              <span
                className={`px-3 py-1.5 text-xs font-medium border ${
                  record.status === '예약 확정'
                    ? 'bg-[#ECFDF5] text-[#065F46] border-[#059669]/30'
                    : record.status === '예약 취소'
                      ? 'bg-[#FEF2F2] text-[#991B1B] border-[#DC2626]/30'
                      : 'bg-[#FFFBEB] text-[#92400E] border-[#D97706]/30'
                }`}
              >
                {record.status}
              </span>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-[#6B655D]">예약자</dt>
                <dd className="font-medium mt-0.5">{record.maskedName}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#6B655D]">상담 희망 일시</dt>
                <dd className="font-medium tabular-nums mt-0.5">
                  {record.date} · {record.time}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#6B655D]">상담 유형</dt>
                <dd className="font-medium mt-0.5">{record.consultType}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#6B655D]">거주 지역</dt>
                <dd className="font-medium mt-0.5">{record.region}</dd>
              </div>
            </dl>

            {record.status === '예약 대기' || record.status === '예약 확정' ? (
              <form
                onSubmit={handleSubmitRequest}
                className="pt-6 border-t border-[#1F1E1C]/10 space-y-4"
              >
                <h2 className="text-sm font-medium text-[#1F1E1C]">예약 변경 또는 취소 요청</h2>
                <div className="flex gap-2">
                  {(['예약 변경 요청', '예약 취소'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setRequestType(t)}
                      className={`px-3.5 py-2 text-xs font-medium border ${
                        requestType === t
                          ? 'bg-[#1F1E1C] text-white border-[#1F1E1C]'
                          : 'bg-[#FAF8F4] text-[#4B4742] border-[#1F1E1C]/15'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="희망 변경 일시 또는 취소 사유를 간단히 입력해 주세요."
                  className="w-full px-3.5 py-2.5 text-sm border border-[#1F1E1C]/20 bg-[#FAF8F4] focus:outline-none focus:border-[#1F1E1C]"
                />
                {requestSent ? (
                  <p className="text-xs text-[#065F46] bg-[#ECFDF5] border border-[#059669]/30 p-3">
                    요청이 담당자에게 전달되었습니다. 확인 후 상태를 업데이트해 드립니다.
                  </p>
                ) : (
                  <button
                    type="submit"
                    disabled={sendingRequest}
                    className="px-5 py-2.5 bg-[#8A6A4B] text-white text-xs font-medium hover:bg-[#73563B] transition-colors"
                  >
                    {sendingRequest ? '전송 중...' : `${requestType} 접수하기`}
                  </button>
                )}
              </form>
            ) : null}
          </div>
        ) : null}
      </div>
    </main>
  );
}
