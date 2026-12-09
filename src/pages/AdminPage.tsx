import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Building2,
  CalendarDays,
  Clock,
  FolderKanban,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Share2,
  ShieldAlert,
} from 'lucide-react';
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { useApp } from '../contexts/AppContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { AdminReservationsTab } from '../components/admin/AdminReservationsTab';
import { AdminProjectsTab } from '../components/admin/AdminProjectsTab';
import { AdminSettingsTab } from '../components/admin/AdminSettingsTab';
import { AdminTelegramTab } from '../components/admin/AdminTelegramTab';
import type { GuestRequestRecord, Reservation } from '../types';

type AdminTab =
  | 'dashboard'
  | 'reservations'
  | 'projects'
  | 'homepage'
  | 'sns'
  | 'company'
  | 'hours'
  | 'telegram';

export function AdminPage() {
  const {
    authReady,
    user,
    isAdmin,
    projects,
    hasFirestoreProjects,
    refreshProjects,
    signInWithGoogle,
    logout,
    navigate,
  } = useApp();

  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [guestRequests, setGuestRequests] = useState<GuestRequestRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const loadAdminData = useCallback(async () => {
    if (!authReady || !user || !isAdmin) return;
    setLoadingData(true);
    try {
      const resQuery = query(
        collection(db, 'reservations'),
        orderBy('createdAt', 'desc'),
        limit(200),
      );
      const resSnap = await getDocs(resQuery);
      setReservations(
        resSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Reservation, 'id'>) })),
      );

      const reqQuery = query(
        collection(db, 'guest_requests'),
        orderBy('createdAt', 'desc'),
        limit(100),
      );
      const reqSnap = await getDocs(reqQuery);
      setGuestRequests(
        reqSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<GuestRequestRecord, 'id'>),
        })),
      );

      await refreshProjects(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'reservations');
    } finally {
      setLoadingData(false);
    }
  }, [authReady, user, isAdmin, refreshProjects]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const stats = useMemo(() => {
    const total = reservations.length;
    const pending = reservations.filter((r) => r.status === '예약 대기').length;
    const confirmed = reservations.filter((r) => r.status === '예약 확정').length;
    const cancelled = reservations.filter((r) => r.status === '예약 취소').length;
    const changeReq = reservations.filter((r) => r.status === '예약 변경 요청').length;
    const unprocessedGuest = guestRequests.filter((g) => !g.processed).length;
    return { total, pending, confirmed, cancelled, changeReq, unprocessedGuest };
  }, [reservations, guestRequests]);

  if (!authReady) {
    return (
      <main className="min-h-[80vh] bg-[#FAF8F4] flex items-center justify-center p-6">
        <p className="text-sm text-[#6B655D]">관리자 인증 상태를 확인하고 있습니다...</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="min-h-[80vh] bg-[#FAF8F4] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#1F1E1C]/15 p-8 md:p-10 space-y-6">
          <div className="space-y-2">
            <p className="text-xs tracking-[0.2em] text-[#8A6A4B] font-medium">ADMIN ACCESS</p>
            <h1 className="text-2xl font-serif-display font-medium">관리자 콘솔 로그인</h1>
            <p className="text-sm text-[#6B655D] leading-relaxed">
              RENO INTERIOR 관리자 전용 페이지입니다. 인가된 관리자 Google 계정으로 로그인해
              주세요.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="w-full py-3.5 bg-[#1F1E1C] text-white text-sm font-medium hover:bg-[#3A3733]"
          >
            관리자 Google 계정으로 로그인
          </button>
        </div>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="min-h-[80vh] bg-[#FAF8F4] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#DC2626]/30 p-8 space-y-5">
          <div className="flex items-center gap-2 text-[#B91C1C]">
            <ShieldAlert className="w-5 h-5" />
            <h1 className="text-lg font-medium">접근 권한이 없습니다</h1>
          </div>
          <p className="text-sm text-[#4B4742] leading-relaxed">
            현재 로그인된 계정(<strong>{user.email}</strong>)에는 관리자 권한이 부여되어 있지
            않습니다.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex-1 py-2.5 bg-[#1F1E1C] text-white text-xs font-medium"
            >
              홈페이지로 이동
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="flex-1 py-2.5 border border-[#1F1E1C]/20 text-xs font-medium"
            >
              로그아웃
            </button>
          </div>
        </div>
      </main>
    );
  }

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', label: '대시보드', icon: LayoutDashboard },
    { id: 'reservations', label: '예약 관리', icon: CalendarDays },
    { id: 'projects', label: '시공 사례 관리', icon: FolderKanban },
    { id: 'homepage', label: '메인 페이지 관리', icon: LayoutTemplate },
    { id: 'sns', label: 'SNS 링크 관리', icon: Share2 },
    { id: 'company', label: '기본 정보 · 약관', icon: Building2 },
    { id: 'hours', label: '상담 시간 설정', icon: Clock },
    { id: 'telegram', label: '텔레그램 알림', icon: Bell },
  ];

  return (
    <div className="min-h-screen bg-[#FAF8F4] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-[#1F1E1C] text-[#FAF8F4] shrink-0 flex flex-col justify-between">
        <div>
          <div className="p-6 border-b border-white/10">
            <p className="text-[11px] tracking-[0.2em] text-[#8A6A4B] font-medium">ADMIN CONSOLE</p>
            <p className="font-serif-display text-xl tracking-[0.12em] mt-1">RENO INTERIOR</p>
          </div>

          <nav className="p-3 space-y-1 flex lg:flex-col overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-3 px-4 py-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 w-auto lg:w-full text-left ${
                    active
                      ? 'bg-[#8A6A4B] text-white'
                      : 'text-[#C4BDB3] hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                  {item.id === 'reservations' && stats.pending > 0 ? (
                    <span className="ml-auto font-mono text-[10px] bg-white/15 px-1.5 py-0.5 tabular-nums">
                      {stats.pending}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-5 border-t border-white/10 hidden lg:block space-y-3 text-xs">
          <p className="text-[#9E968B] truncate">{user.email}</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex-1 py-2 border border-white/20 text-[#FAF8F4] hover:bg-white/10"
            >
              사이트 보기
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="p-2 border border-white/20 text-[#FAF8F4] hover:bg-white/10"
              aria-label="로그아웃"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 md:p-10 space-y-8 overflow-x-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1F1E1C]/10 pb-5">
          <div>
            <p className="text-xs text-[#6B655D]">RENO INTERIOR 관리자 /</p>
            <h1 className="text-2xl font-serif-display font-medium text-[#1F1E1C]">
              {navItems.find((n) => n.id === activeTab)?.label}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => void loadAdminData()}
            className="px-4 py-2 border border-[#1F1E1C]/20 bg-white text-xs font-medium hover:bg-[#F3EFE7]"
          >
            {loadingData ? '새로고침 중...' : '데이터 새로고침'}
          </button>
        </div>

        {activeTab === 'dashboard' ? (
          <div className="space-y-8">
            {/* New reservation / guest request notification */}
            {(stats.pending > 0 || stats.unprocessedGuest > 0) ? (
              <div className="bg-[#FFFBEB] border border-[#D97706]/30 p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-[#92400E]">
                    승인 대기 중인 신규 예약 {stats.pending}건
                    {stats.unprocessedGuest > 0
                      ? ` · 미처리 비회원 요청 ${stats.unprocessedGuest}건`
                      : ''}
                  </p>
                  <p className="text-xs text-[#92400E]/80">
                    예약 관리 메뉴에서 일정을 확인하고 승인 또는 일정을 조율해 주세요.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('reservations')}
                  className="px-4 py-2 bg-[#1F1E1C] text-white text-xs font-medium"
                >
                  예약 관리 바로가기
                </button>
              </div>
            ) : null}

            {/* Real-time KPI Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-5 border-t border-l border-[#1F1E1C]/10 bg-white">
              {[
                { label: '전체 예약 수', value: stats.total },
                { label: '신규 / 예약 대기', value: stats.pending },
                { label: '예약 확정', value: stats.confirmed },
                { label: '예약 변경 요청', value: stats.changeReq },
                { label: '예약 취소', value: stats.cancelled },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="p-6 border-r border-b border-[#1F1E1C]/10 space-y-2"
                >
                  <p className="text-xs text-[#6B655D]">{kpi.label}</p>
                  <p className="text-3xl font-serif-display font-medium tabular-nums text-[#1F1E1C]">
                    {kpi.value}
                  </p>
                </div>
              ))}
            </div>

            {/* Recent Reservations */}
            <div className="bg-white border border-[#1F1E1C]/10 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-medium">최근 접수된 상담 예약</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('reservations')}
                  className="text-xs text-[#8A6A4B] underline"
                >
                  전체 보기
                </button>
              </div>

              {reservations.length === 0 ? (
                <p className="text-sm text-[#6B655D] py-8 text-center">
                  아직 접수된 상담 예약이 없습니다.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#1F1E1C]/10 text-[#6B655D]">
                        <th className="py-2.5 pr-4 font-medium">접수번호</th>
                        <th className="py-2.5 pr-4 font-medium">상태</th>
                        <th className="py-2.5 pr-4 font-medium">희망 일시</th>
                        <th className="py-2.5 pr-4 font-medium">예약자</th>
                        <th className="py-2.5 pr-4 font-medium">지역</th>
                        <th className="py-2.5 font-medium">상담 유형</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reservations.slice(0, 8).map((r) => (
                        <tr key={r.id} className="border-b border-[#1F1E1C]/5">
                          <td className="py-3 pr-4 font-mono tabular-nums">{r.reservationCode}</td>
                          <td className="py-3 pr-4 font-medium">{r.status}</td>
                          <td className="py-3 pr-4 tabular-nums">
                            {r.date} {r.time}
                          </td>
                          <td className="py-3 pr-4">{r.name}</td>
                          <td className="py-3 pr-4">{r.region}</td>
                          <td className="py-3">{r.consultType}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : null}

        {activeTab === 'reservations' ? (
          <AdminReservationsTab
            reservations={reservations}
            guestRequests={guestRequests}
            onRefresh={loadAdminData}
          />
        ) : null}

        {activeTab === 'projects' ? (
          <AdminProjectsTab
            projects={projects}
            hasFirestoreProjects={hasFirestoreProjects}
            onRefresh={() => refreshProjects(true)}
          />
        ) : null}

        {activeTab === 'homepage' ||
        activeTab === 'sns' ||
        activeTab === 'company' ||
        activeTab === 'hours' ? (
          <AdminSettingsTab section={activeTab} />
        ) : null}

        {activeTab === 'telegram' ? <AdminTelegramTab /> : null}
      </main>
    </div>
  );
}
