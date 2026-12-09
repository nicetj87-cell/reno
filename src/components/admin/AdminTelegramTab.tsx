import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCircle2, RefreshCw, Send, ShieldAlert } from 'lucide-react';
import { auth } from '../../lib/firebase';

interface TelegramStatus {
  tokenConfigured: boolean;
  chatIdConfigured: boolean;
  chatIdPreview: string;
}

interface DetectedChat {
  chatId: string;
  label: string;
  type: string;
}

export function AdminTelegramTab() {
  const [status, setStatus] = useState<TelegramStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [detectedChats, setDetectedChats] = useState<DetectedChat[]>([]);
  const [notice, setNotice] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) return;
      const res = await fetch('/api/admin/telegram/status', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setStatus((await res.json()) as TelegramStatus);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleTest = async (overrideChatId?: string) => {
    setTesting(true);
    setNotice(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('인증이 필요합니다.');
      const res = await fetch('/api/admin/telegram/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(overrideChatId ? { chatId: overrideChatId } : {}),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || '테스트 발송에 실패했습니다.');
      }
      setNotice({ type: 'success', text: '텔레그램으로 테스트 알림을 발송했습니다. 텔레그램 앱을 확인해 주세요.' });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : '테스트 발송 중 오류가 발생했습니다.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleDetectChats = async () => {
    setDetecting(true);
    setNotice(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('인증이 필요합니다.');
      const res = await fetch('/api/admin/telegram/detect-chat', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as { chats?: DetectedChat[]; error?: string };
      if (!res.ok) {
        throw new Error(json.error || '대화방 조회 실패');
      }
      setDetectedChats(json.chats || []);
      if (!json.chats || json.chats.length === 0) {
        setNotice({
          type: 'error',
          text: '최근 봇에게 보낸 메시지가 없습니다. 텔레그램에서 내 봇을 열어 /start 를 보낸 뒤 다시 조회해 주세요.',
        });
      }
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : '대화방 조회 중 오류가 발생했습니다.',
      });
    } finally {
      setDetecting(false);
    }
  };

  const isFullyConfigured = Boolean(status?.tokenConfigured && status?.chatIdConfigured);

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="bg-white border border-[#1F1E1C]/10 p-6 md:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4 border-b border-[#1F1E1C]/10 pb-4">
          <div className="space-y-1">
            <h2 className="text-lg font-serif-display font-medium flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#8A6A4B]" />
              텔레그램 봇 실시간 예약 알림
            </h2>
            <p className="text-xs text-[#6B655D]">
              신규 상담 예약 및 고객 취소·변경 요청이 접수되면 관리자 텔레그램으로 즉시 알림을 전송합니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadStatus()}
            className="p-2 border border-[#1F1E1C]/15 hover:bg-[#FAF8F4]"
            aria-label="상태 새로고침"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        {/* Status Summary */}
        {loading ? (
          <p className="text-xs text-[#6B655D]">연동 상태를 확인하고 있습니다...</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 border border-[#1F1E1C]/10 bg-[#FAF8F4] flex items-center justify-between">
              <span className="text-[#6B655D]">TELEGRAM_BOT_TOKEN</span>
              {status?.tokenConfigured ? (
                <span className="inline-flex items-center gap-1 text-[#065F46] font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  설정됨
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[#92400E] font-medium">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  미설정
                </span>
              )}
            </div>

            <div className="p-4 border border-[#1F1E1C]/10 bg-[#FAF8F4] flex items-center justify-between">
              <span className="text-[#6B655D]">TELEGRAM_CHAT_ID</span>
              {status?.chatIdConfigured ? (
                <span className="inline-flex items-center gap-1 text-[#065F46] font-medium tabular-nums">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  설정됨 ({status.chatIdPreview})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[#92400E] font-medium">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  미설정
                </span>
              )}
            </div>
          </div>
        )}

        {notice ? (
          <div
            className={`p-3.5 border text-xs ${
              notice.type === 'error'
                ? 'bg-[#FEF2F2] border-[#DC2626]/30 text-[#B91C1C]'
                : 'bg-[#ECFDF5] border-[#059669]/30 text-[#065F46]'
            }`}
          >
            {notice.text}
          </div>
        ) : null}

        {/* Actions */}
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={testing || !isFullyConfigured}
            onClick={() => void handleTest()}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1F1E1C] text-white text-xs font-medium disabled:opacity-40 hover:bg-[#3A3733]"
          >
            <Send className="w-3.5 h-3.5" />
            {testing ? '발송 중...' : '테스트 알림 발송'}
          </button>

          <button
            type="button"
            disabled={detecting || !status?.tokenConfigured}
            onClick={() => void handleDetectChats()}
            className="px-4 py-2.5 border border-[#1F1E1C]/20 text-xs font-medium disabled:opacity-40 hover:bg-[#F3EFE7]"
          >
            {detecting ? '조회 중...' : '내 Chat ID 자동 찾기'}
          </button>
        </div>

        {detectedChats.length > 0 ? (
          <div className="bg-[#F3EFE7] border border-[#1F1E1C]/10 p-4 space-y-2 text-xs">
            <p className="font-medium">봇에게 메시지를 보낸 대화방 목록 (아래 Chat ID를 Secrets에 등록하세요)</p>
            <div className="space-y-1.5">
              {detectedChats.map((c) => (
                <div
                  key={c.chatId}
                  className="flex items-center justify-between bg-white p-2.5 border border-[#1F1E1C]/10"
                >
                  <div>
                    <span className="font-medium">{c.label}</span>
                    <span className="mx-2 text-[#6B655D]">·</span>
                    <span className="font-mono tabular-nums">{c.chatId}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleTest(c.chatId)}
                    className="px-2.5 py-1 bg-[#8A6A4B] text-white text-[11px]"
                  >
                    이 대화방으로 테스트
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* Step-by-step Setup Guide */}
        <div className="pt-4 border-t border-[#1F1E1C]/10 space-y-3 text-xs text-[#4B4742] leading-relaxed">
          <p className="font-semibold text-[#1F1E1C]">텔레그램 봇 연결 방법 (1분 설정)</p>
          <ol className="list-decimal pl-5 space-y-1.5">
            <li>
              텔레그램 앱에서 <strong>@BotFather</strong>를 검색해 대화를 시작하고{' '}
              <code className="bg-[#F3EFE7] px-1.5 py-0.5">/newbot</code> 명령어로 새 봇을 만들어{' '}
              <strong>HTTP API Token</strong>을 발급받으세요.
            </li>
            <li>
              생성한 내 봇 대화방에 들어가 <strong>시작(Start)</strong> 또는 아무 인사말을 한 번
              보내 주세요. (그룹방에서 알림을 받으려면 봇을 그룹에 초대한 뒤 메시지를 남기세요.)
            </li>
            <li>
              AI Studio 우측 상단 <strong>Settings → Secrets</strong>에 아래 두 항목을 등록하세요.
              (봇 토큰은 보안을 위해 서버 환경변수로만 안전하게 보관됩니다.)
              <div className="mt-1.5 bg-[#FAF8F4] border border-[#1F1E1C]/10 p-2.5 font-mono text-[11px] space-y-1">
                <div>TELEGRAM_BOT_TOKEN = 발급받은 봇 토큰</div>
                <div>TELEGRAM_CHAT_ID = 내 텔레그램 Chat ID (토큰 먼저 등록 후 위 버튼으로 조회 가능)</div>
              </div>
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
}
