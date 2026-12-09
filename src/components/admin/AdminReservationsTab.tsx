import { useMemo, useState } from 'react';
import { Download, Search, X } from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../../lib/firebase';
import type { GuestRequestRecord, Reservation, ReservationStatus } from '../../types';

interface AdminReservationsTabProps {
  reservations: Reservation[];
  guestRequests: GuestRequestRecord[];
  onRefresh: () => Promise<void>;
}

const STATUS_OPTIONS: ('전체' | ReservationStatus)[] = [
  '전체',
  '예약 대기',
  '예약 확정',
  '예약 변경 요청',
  '예약 취소',
];

export function AdminReservationsTab({
  reservations,
  guestRequests,
  onRefresh,
}: AdminReservationsTabProps) {
  const [searchText, setSearchText] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'전체' | ReservationStatus>('전체');

  const [selected, setSelected] = useState<Reservation | null>(null);
  const [memoInput, setMemoInput] = useState('');
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return reservations.filter((r) => {
      if (statusFilter !== '전체' && r.status !== statusFilter) return false;
      if (dateFilter && r.date !== dateFilter) return false;
      if (q) {
        const hit =
          r.name.toLowerCase().includes(q) ||
          r.phone.toLowerCase().includes(q) ||
          r.reservationCode.toLowerCase().includes(q) ||
          r.region.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [reservations, statusFilter, dateFilter, searchText]);

  const openDetail = (item: Reservation) => {
    setSelected(item);
    setMemoInput(item.adminMemo || '');
    setRescheduleDate(item.date);
    setRescheduleTime(item.time);
    setNotice('');
  };

  const syncServerSlot = async (payload: Record<string, unknown>) => {
    const token = await auth.currentUser?.getIdToken();
    if (!token) return;
    const res = await fetch('/api/reservations/admin-sync-slot', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      throw new Error(err.error || '서버 슬롯 동기화 실패');
    }
  };

  const handleStatusChange = async (item: Reservation, nextStatus: ReservationStatus) => {
    setBusy(true);
    setNotice('');
    try {
      const batch = writeBatch(db);
      const resRef = doc(db, 'reservations', item.id);
      batch.update(resRef, {
        status: nextStatus,
        adminMemo: memoInput,
        updatedAt: serverTimestamp(),
      });

      const guestRef = doc(db, 'guest_status', item.lookupHash);
      const guestSnap = await getDoc(guestRef);
      if (guestSnap.exists()) {
        batch.update(guestRef, {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      }

      const slotRef = doc(db, 'reservation_slots', item.slotId);
      const slotSnap = await getDoc(slotRef);

      if (nextStatus === '예약 취소') {
        if (slotSnap.exists()) batch.delete(slotRef);
        await syncServerSlot({ action: 'cancel', oldSlotId: item.slotId });
      } else {
        const slotStatus = nextStatus === '예약 확정' ? '예약 확정' : '예약 대기';
        if (slotSnap.exists()) {
          batch.update(slotRef, { status: slotStatus });
        } else {
          batch.set(slotRef, {
            date: item.date,
            time: item.time,
            reservationId: item.id,
            status: slotStatus,
            createdAt: serverTimestamp(),
          });
        }
        await syncServerSlot({ action: 'status', oldSlotId: item.slotId, status: slotStatus });
      }

      await batch.commit();
      await onRefresh();
      setSelected((prev) => (prev ? { ...prev, status: nextStatus, adminMemo: memoInput } : null));
      setNotice(`예약 상태가 "${nextStatus}"(으)로 변경되었습니다.`);
    } catch (err) {
      if (err instanceof Error && !err.message.includes('permission')) {
        setNotice(err.message);
      } else {
        handleFirestoreError(err, OperationType.UPDATE, `reservations/${item.id}`);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMemo = async (item: Reservation) => {
    setBusy(true);
    setNotice('');
    try {
      await updateDoc(doc(db, 'reservations', item.id), {
        adminMemo: memoInput,
        updatedAt: serverTimestamp(),
      });
      await onRefresh();
      setSelected((prev) => (prev ? { ...prev, adminMemo: memoInput } : null));
      setNotice('관리자 메모가 저장되었습니다.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reservations/${item.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleReschedule = async (item: Reservation) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rescheduleDate) || !/^\d{2}:\d{2}$/.test(rescheduleTime)) {
      setNotice('변경할 날짜(YYYY-MM-DD)와 시간(HH:MM)을 정확히 입력해 주세요.');
      return;
    }
    const newSlotId = `${rescheduleDate}_${rescheduleTime.replace(':', '')}`;
    setBusy(true);
    setNotice('');
    try {
      if (newSlotId !== item.slotId) {
        const existingNew = await getDoc(doc(db, 'reservation_slots', newSlotId));
        if (existingNew.exists()) {
          setNotice('해당 날짜/시간에 이미 다른 예약이 존재합니다.');
          setBusy(false);
          return;
        }
      }

      await syncServerSlot({
        action: 'reschedule',
        oldSlotId: item.slotId,
        newSlotId,
        date: rescheduleDate,
        time: rescheduleTime,
        reservationId: item.id,
        reservationCode: item.reservationCode,
        status: item.status,
      });

      const batch = writeBatch(db);
      if (newSlotId !== item.slotId) {
        const oldSlotSnap = await getDoc(doc(db, 'reservation_slots', item.slotId));
        if (oldSlotSnap.exists()) {
          batch.delete(doc(db, 'reservation_slots', item.slotId));
        }
        batch.set(doc(db, 'reservation_slots', newSlotId), {
          date: rescheduleDate,
          time: rescheduleTime,
          reservationId: item.id,
          status: item.status === '예약 확정' ? '예약 확정' : '예약 대기',
          createdAt: serverTimestamp(),
        });
      }

      batch.update(doc(db, 'reservations', item.id), {
        date: rescheduleDate,
        time: rescheduleTime,
        slotId: newSlotId,
        adminMemo: memoInput,
        updatedAt: serverTimestamp(),
      });

      const guestSnap = await getDoc(doc(db, 'guest_status', item.lookupHash));
      if (guestSnap.exists()) {
        batch.update(doc(db, 'guest_status', item.lookupHash), {
          date: rescheduleDate,
          time: rescheduleTime,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      await onRefresh();
      setSelected((prev) =>
        prev
          ? {
              ...prev,
              date: rescheduleDate,
              time: rescheduleTime,
              slotId: newSlotId,
              adminMemo: memoInput,
            }
          : null,
      );
      setNotice('예약 일정이 변경되었습니다.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : '일정 변경 중 오류가 발생했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const handleMarkGuestRequestProcessed = async (reqId: string) => {
    try {
      await updateDoc(doc(db, 'guest_requests', reqId), { processed: true });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `guest_requests/${reqId}`);
    }
  };

  const handleDeleteReservation = async (item: Reservation) => {
    setBusy(true);
    try {
      await syncServerSlot({ action: 'cancel', oldSlotId: item.slotId });
      const slotSnap = await getDoc(doc(db, 'reservation_slots', item.slotId));
      if (slotSnap.exists()) {
        await deleteDoc(doc(db, 'reservation_slots', item.slotId));
      }
      const guestSnap = await getDoc(doc(db, 'guest_status', item.lookupHash));
      if (guestSnap.exists()) {
        await deleteDoc(doc(db, 'guest_status', item.lookupHash));
      }
      await deleteDoc(doc(db, 'reservations', item.id));
      setSelected(null);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `reservations/${item.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleExportExcel = () => {
    const rows = filtered.map((r) => ({
      접수번호: r.reservationCode,
      상태: r.status,
      구분: r.isGuest ? '비회원' : '회원',
      예약자명: r.name,
      연락처: r.phone,
      이메일: r.email || '-',
      희망날짜: r.date,
      희망시간: r.time,
      거주지역: r.region,
      아파트명: r.apartmentName || '-',
      평형: r.apartmentSize || '-',
      상담유형: r.consultType,
      요청사항: r.notes || '-',
      관리자메모: r.adminMemo || '-',
    }));
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, '상담예약목록');
    XLSX.writeFile(workbook, `RENO_INTERIOR_예약내역_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const unprocessedRequests = guestRequests.filter((r) => !r.processed);

  return (
    <div className="space-y-8">
      {/* Unprocessed Guest Requests Alert */}
      {unprocessedRequests.length > 0 ? (
        <div className="bg-[#FFFBEB] border border-[#D97706]/30 p-5 space-y-3">
          <p className="text-xs font-semibold text-[#92400E]">
            미처리 비회원 취소/변경 요청 ({unprocessedRequests.length}건)
          </p>
          <div className="space-y-2">
            {unprocessedRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#D97706]/20 p-3 text-xs"
              >
                <div className="space-y-0.5">
                  <span className="font-mono font-semibold">{req.reservationCode}</span>
                  <span className="mx-2 text-[#6B655D]">·</span>
                  <span className="font-medium text-[#92400E]">{req.requestType}</span>
                  <span className="mx-2 text-[#6B655D]">·</span>
                  <span className="text-[#4B4742]">{req.reason}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleMarkGuestRequestProcessed(req.id)}
                  className="px-3 py-1 bg-[#1F1E1C] text-white text-[11px]"
                >
                  확인 완료
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Search & Filter Bar */}
      <div className="bg-white border border-[#1F1E1C]/10 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#6B655D] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="이름, 연락처, 접수번호, 지역 검색"
                className="w-full pl-9 pr-3 py-2 text-xs border border-[#1F1E1C]/20 bg-[#FAF8F4]"
              />
            </div>

            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-[#1F1E1C]/20 bg-[#FAF8F4] tabular-nums"
              aria-label="날짜별 검색"
            />
            {dateFilter ? (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="text-xs text-[#6B655D] underline"
              >
                날짜 초기화
              </button>
            ) : null}
          </div>

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#1F1E1C] text-white text-xs font-medium hover:bg-[#3A3733] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            엑셀 다운로드 (.xlsx)
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {STATUS_OPTIONS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs border transition-colors ${
                statusFilter === st
                  ? 'bg-[#1F1E1C] text-white border-[#1F1E1C]'
                  : 'bg-[#FAF8F4] text-[#6B655D] border-[#1F1E1C]/10 hover:text-[#1F1E1C]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Reservations Table */}
      <div className="bg-white border border-[#1F1E1C]/10 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#1F1E1C]/10 bg-[#F3EFE7] text-[#4B4742]">
              <th className="py-3 px-4 font-medium">접수번호</th>
              <th className="py-3 px-4 font-medium">상태</th>
              <th className="py-3 px-4 font-medium">희망 일시</th>
              <th className="py-3 px-4 font-medium">예약자</th>
              <th className="py-3 px-4 font-medium">연락처</th>
              <th className="py-3 px-4 font-medium">지역 / 단지</th>
              <th className="py-3 px-4 font-medium">상담 유형</th>
              <th className="py-3 px-4 font-medium text-right">관리</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-[#6B655D]">
                  조건에 해당하는 예약 내역이 없습니다.
                </td>
              </tr>
            ) : (
              filtered.map((item) => (
                <tr
                  key={item.id}
                  className="border-b border-[#1F1E1C]/10 hover:bg-[#FAF8F4] transition-colors"
                >
                  <td className="py-3.5 px-4 font-mono tabular-nums">{item.reservationCode}</td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-block px-2 py-0.5 border text-[11px] font-medium ${
                        item.status === '예약 확정'
                          ? 'bg-[#ECFDF5] text-[#065F46] border-[#059669]/30'
                          : item.status === '예약 취소'
                            ? 'bg-[#FEF2F2] text-[#991B1B] border-[#DC2626]/30'
                            : 'bg-[#FFFBEB] text-[#92400E] border-[#D97706]/30'
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 tabular-nums whitespace-nowrap">
                    {item.date} {item.time}
                  </td>
                  <td className="py-3.5 px-4 font-medium">
                    {item.name}
                    <span className="ml-1.5 text-[10px] text-[#6B655D]">
                      ({item.isGuest ? '비회원' : '회원'})
                    </span>
                  </td>
                  <td className="py-3.5 px-4 tabular-nums">{item.phone}</td>
                  <td className="py-3.5 px-4">
                    {item.region} {item.apartmentName ? `· ${item.apartmentName}` : ''}
                  </td>
                  <td className="py-3.5 px-4">{item.consultType}</td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openDetail(item)}
                      className="px-3 py-1.5 border border-[#1F1E1C]/20 hover:bg-[#1F1E1C] hover:text-white transition-colors"
                    >
                      상세 / 처리
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Reservation Detail Modal */}
      {selected ? (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#FAF8F4] max-w-2xl w-full border border-[#1F1E1C]/20 p-6 md:p-8 space-y-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#1F1E1C]/10 pb-4">
              <div>
                <p className="font-mono text-xs text-[#8A6A4B]">{selected.reservationCode}</p>
                <h3 className="text-xl font-serif-display font-medium mt-0.5">
                  {selected.name} 고객 예약 상세
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-2 hover:bg-[#EBE5DC]"
                aria-label="닫기"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs bg-white border border-[#1F1E1C]/10 p-4">
              <div>
                <span className="text-[#6B655D]">연락처</span>
                <p className="font-medium tabular-nums mt-0.5">{selected.phone}</p>
              </div>
              <div>
                <span className="text-[#6B655D]">이메일</span>
                <p className="font-medium mt-0.5">{selected.email || '-'}</p>
              </div>
              <div>
                <span className="text-[#6B655D]">지역 / 단지 / 평형</span>
                <p className="font-medium mt-0.5">
                  {selected.region} {selected.apartmentName ? `· ${selected.apartmentName}` : ''}{' '}
                  {selected.apartmentSize ? `(${selected.apartmentSize})` : ''}
                </p>
              </div>
              <div>
                <span className="text-[#6B655D]">상담 유형</span>
                <p className="font-medium mt-0.5">{selected.consultType}</p>
              </div>
              <div className="col-span-2">
                <span className="text-[#6B655D]">고객 요청사항</span>
                <p className="font-medium mt-1 whitespace-pre-line bg-[#FAF8F4] p-2.5">
                  {selected.notes || '기재된 요청사항 없음'}
                </p>
              </div>
            </div>

            {/* Status Buttons */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#4B4742]">예약 상태 변경 (현재: {selected.status})</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleStatusChange(selected, '예약 확정')}
                  className="px-4 py-2 bg-[#065F46] text-white text-xs font-medium hover:opacity-90"
                >
                  예약 승인 (예약 확정)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleStatusChange(selected, '예약 대기')}
                  className="px-4 py-2 border border-[#1F1E1C]/20 bg-white text-xs font-medium"
                >
                  예약 대기
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleStatusChange(selected, '예약 변경 요청')}
                  className="px-4 py-2 border border-[#D97706]/40 bg-[#FFFBEB] text-[#92400E] text-xs font-medium"
                >
                  변경 요청 상태
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleStatusChange(selected, '예약 취소')}
                  className="px-4 py-2 bg-[#B91C1C] text-white text-xs font-medium hover:opacity-90"
                >
                  예약 취소 (슬롯 개방)
                </button>
              </div>
            </div>

            {/* Reschedule */}
            <div className="bg-white border border-[#1F1E1C]/10 p-4 space-y-3">
              <p className="text-xs font-medium text-[#4B4742]">예약 일정 변경</p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  className="px-3 py-2 text-xs border border-[#1F1E1C]/20 tabular-nums"
                />
                <input
                  type="time"
                  value={rescheduleTime}
                  onChange={(e) => setRescheduleTime(e.target.value)}
                  className="px-3 py-2 text-xs border border-[#1F1E1C]/20 tabular-nums"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleReschedule(selected)}
                  className="px-4 py-2 bg-[#1F1E1C] text-white text-xs font-medium"
                >
                  일정 변경 적용
                </button>
              </div>
            </div>

            {/* Admin Memo */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#4B4742]">관리자 메모 (내부용)</label>
              <textarea
                rows={3}
                maxLength={2000}
                value={memoInput}
                onChange={(e) => setMemoInput(e.target.value)}
                placeholder="실측 일정, 예상 예산, 담당 디자이너 등 내부 메모를 기록하세요."
                className="w-full px-3 py-2 text-xs border border-[#1F1E1C]/20 bg-white"
              />
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSaveMemo(selected)}
                  className="px-4 py-2 bg-[#8A6A4B] text-white text-xs font-medium"
                >
                  메모 저장
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDeleteReservation(selected)}
                  className="px-3 py-2 text-xs text-[#B91C1C] underline"
                >
                  예약 기록 영구 삭제
                </button>
              </div>
            </div>

            {notice ? (
              <p className="text-xs text-[#1F1E1C] bg-[#F3EFE7] border border-[#1F1E1C]/15 p-3">
                {notice}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
