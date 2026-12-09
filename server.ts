import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { getApps, getApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import type { DecodedIdToken } from 'firebase-admin/auth';

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_EMAIL = 'nicetj87@gmail.com';
const ROOT_DIR = process.cwd();
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'uploads');
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const SLOT_LOCKS_PATH = path.resolve(DATA_DIR, 'slot-locks.json');
const BUSINESS_HOURS_PATH = path.resolve(DATA_DIR, 'business-hours.json');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(DATA_DIR, { recursive: true });

// Load Firebase projectId safely from firebase-applet-config.json
const firebaseConfigPath = path.resolve(ROOT_DIR, 'firebase-applet-config.json');
let firebaseProjectId = '';
if (fs.existsSync(firebaseConfigPath)) {
  try {
    const raw = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8')) as { projectId?: string };
    if (raw.projectId && raw.projectId !== 'remixed-project-id') {
      firebaseProjectId = raw.projectId;
    }
  } catch {
    firebaseProjectId = '';
  }
}

const adminApp = firebaseProjectId
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseProjectId })
  : null;

interface SlotLockEntry {
  slotId: string;
  date: string;
  time: string;
  reservationId: string;
  reservationCode: string;
  status: '예약 대기' | '예약 확정';
  notified?: boolean;
  createdAt: string;
}

interface BusinessHoursConfig {
  availableDays: number[];
  startTime: string;
  endTime: string;
  intervalMinutes: 30 | 60;
  holidays: string[];
}

const DEFAULT_BUSINESS_HOURS: BusinessHoursConfig = {
  availableDays: [1, 2, 3, 4, 5, 6],
  startTime: '10:00',
  endTime: '19:00',
  intervalMinutes: 60,
  holidays: [],
};

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T;
  } catch {
    return fallback;
  }
}

function writeJsonFileAtomic(filePath: string, data: unknown): void {
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

// Simple in-process async mutex to serialize slot validation & writes
let slotMutex: Promise<void> = Promise.resolve();
function withSlotLock<T>(fn: () => Promise<T> | T): Promise<T> {
  const next = slotMutex.then(fn, fn);
  slotMutex = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

interface AuthedRequest extends Request {
  firebaseUser?: DecodedIdToken;
}

async function verifyFirebaseBearer(req: AuthedRequest): Promise<DecodedIdToken | null> {
  if (!adminApp) return null;
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  try {
    return await getAuth(adminApp).verifyIdToken(token);
  } catch (err) {
    console.error('Firebase ID token verification failed:', err instanceof Error ? err.message : err);
    return null;
  }
}

async function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  const decoded = await verifyFirebaseBearer(req);
  if (!decoded) {
    res.status(401).json({ error: '관리자 인증이 필요합니다.' });
    return;
  }
  const isVerifiedAdmin =
    decoded.email_verified === true &&
    typeof decoded.email === 'string' &&
    decoded.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  if (!isVerifiedAdmin) {
    res.status(403).json({ error: '관리자 권한이 없습니다.' });
    return;
  }
  req.firebaseUser = decoded;
  next();
}

// Detect actual image format by magic bytes to block disguised uploads
function detectImageExtension(buffer: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024, // 20MB per file
    files: 20,
  },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = [
      'image/jpeg',
      'image/jpg',
      'image/pjpeg',
      'image/png',
      'image/webp',
      'application/octet-stream',
    ];
    if (!allowedMimes.includes(file.mimetype.toLowerCase())) {
      cb(new Error('JPG, PNG, WEBP 이미지 파일만 업로드할 수 있습니다.'));
      return;
    }
    cb(null, true);
  },
});

const VALID_CONSULT_TYPES = [
  '아파트 전체 리모델링',
  '부분 인테리어',
  '주방 인테리어',
  '욕실 인테리어',
  '기타 상담',
];

function generateTimeSlots(hours: BusinessHoursConfig): string[] {
  const [startH, startM] = hours.startTime.split(':').map(Number);
  const [endH, endM] = hours.endTime.split(':').map(Number);
  const startTotal = startH * 60 + startM;
  const endTotal = endH * 60 + endM;
  const step = hours.intervalMinutes === 30 ? 30 : 60;
  const slots: string[] = [];
  for (let m = startTotal; m < endTotal; m += step) {
    const hh = String(Math.floor(m / 60)).padStart(2, '0');
    const mm = String(m % 60).padStart(2, '0');
    slots.push(`${hh}:${mm}`);
  }
  return slots;
}

function normalizePhone(phone: string): string {
  return phone.replace(/[^0-9]/g, '');
}

function computeLookupHash(reservationCode: string, phone: string): string {
  const normalized = normalizePhone(phone);
  return crypto.createHash('sha256').update(`${reservationCode.trim()}:${normalized}`).digest('hex');
}

function getTelegramConfig(): { botToken: string; chatId: string } {
  return {
    botToken: (process.env.TELEGRAM_BOT_TOKEN || '').trim(),
    chatId: (process.env.TELEGRAM_CHAT_ID || '').trim(),
  };
}

async function sendTelegramText(
  text: string,
  overrideChatId?: string,
): Promise<{ ok: boolean; error?: string }> {
  const { botToken, chatId: envChatId } = getTelegramConfig();
  const targetChatId = (overrideChatId || envChatId).trim();
  if (!botToken || !targetChatId) {
    return { ok: false, error: 'TELEGRAM_BOT_TOKEN 또는 TELEGRAM_CHAT_ID가 설정되지 않았습니다.' };
  }

  try {
    const url = `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: targetChatId,
        text,
      }),
      signal: AbortSignal.timeout(5000),
    });
    const json = (await res.json()) as { ok?: boolean; description?: string };
    if (!res.ok || !json.ok) {
      return { ok: false, error: json.description || `Telegram HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Telegram 전송 중 네트워크 오류',
    };
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Serve uploaded media assets safely
  app.use(
    '/uploads',
    (_req, res, next) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      next();
    },
    express.static(UPLOADS_DIR),
  );

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Upload images to file storage (Admin only)
  app.post('/api/upload', requireAdmin, (req, res) => {
    upload.array('files', 20)(req, res, (err) => {
      if (err) {
        const message = err instanceof Error ? err.message : '파일 업로드 중 오류가 발생했습니다.';
        res.status(400).json({ error: message });
        return;
      }

      const files = req.files as Express.Multer.File[] | undefined;
      if (!files || files.length === 0) {
        res.status(400).json({ error: '업로드할 이미지 파일이 없습니다.' });
        return;
      }

      const savedUrls: string[] = [];
      for (const file of files) {
        const ext = detectImageExtension(file.buffer);
        if (!ext) {
          res.status(400).json({ error: '유효하지 않은 이미지 형식입니다. (JPG, PNG, WEBP 지원)' });
          return;
        }
        const safeFilename = `${crypto.randomUUID()}.${ext}`;
        const targetPath = path.resolve(UPLOADS_DIR, safeFilename);
        if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
          res.status(400).json({ error: '잘못된 파일 경로입니다.' });
          return;
        }
        fs.writeFileSync(targetPath, file.buffer);
        savedUrls.push(`/uploads/${safeFilename}`);
      }

      res.json({ urls: savedUrls });
    });
  });

  // Delete an uploaded image (Admin only)
  app.delete('/api/upload/:filename', requireAdmin, (req, res) => {
    const { filename } = req.params;
    if (!/^[a-f0-9-]+\.(jpg|png|webp)$/.test(filename)) {
      res.status(400).json({ error: '잘못된 파일명입니다.' });
      return;
    }
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: '잘못된 파일 경로입니다.' });
      return;
    }
    if (fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
    res.json({ ok: true });
  });

  // Server-side reservation input validation & atomic duplicate slot check
  app.post('/api/reservations/validate-and-lock', async (req: AuthedRequest, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const date = typeof body.date === 'string' ? body.date.trim() : '';
    const time = typeof body.time === 'string' ? body.time.trim() : '';
    const region = typeof body.region === 'string' ? body.region.trim() : '';
    const consultType = typeof body.consultType === 'string' ? body.consultType.trim() : '';
    const consentAgreed = body.consentAgreed === true;

    if (!name || name.length > 80) {
      res.status(400).json({ error: '성함을 정확히 입력해 주세요. (1~80자)' });
      return;
    }
    const phoneDigits = normalizePhone(phone);
    if (phoneDigits.length < 9 || phoneDigits.length > 12) {
      res.status(400).json({ error: '올바른 연락처를 입력해 주세요.' });
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: '올바른 이메일 형식을 입력해 주세요.' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({ error: '올바른 상담 희망 날짜를 선택해 주세요.' });
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(time)) {
      res.status(400).json({ error: '올바른 상담 희망 시간을 선택해 주세요.' });
      return;
    }
    if (!region || region.length > 100) {
      res.status(400).json({ error: '거주 지역을 입력해 주세요.' });
      return;
    }
    if (!VALID_CONSULT_TYPES.includes(consultType)) {
      res.status(400).json({ error: '올바른 상담 유형을 선택해 주세요.' });
      return;
    }
    if (!consentAgreed) {
      res.status(400).json({ error: '개인정보 수집 및 이용 동의가 필요합니다.' });
      return;
    }

    // Validate date is not in the past (Korea Standard Time UTC+9)
    const nowKst = new Date(Date.now() + 9 * 60 * 60 * 1000);
    const todayStr = nowKst.toISOString().slice(0, 10);
    if (date < todayStr) {
      res.status(400).json({ error: '지난 날짜로는 상담을 예약할 수 없습니다.' });
      return;
    }

    const result = await withSlotLock(() => {
      const hours = readJsonFile<BusinessHoursConfig>(BUSINESS_HOURS_PATH, DEFAULT_BUSINESS_HOURS);
      const [y, m, d] = date.split('-').map(Number);
      const dayOfWeek = new Date(Date.UTC(y, m - 1, d)).getUTCDay();

      if (!hours.availableDays.includes(dayOfWeek) || hours.holidays.includes(date)) {
        return { status: 400, payload: { error: '선택하신 날짜는 상담 휴무일입니다.' } };
      }

      const validTimes = generateTimeSlots(hours);
      if (!validTimes.includes(time)) {
        return { status: 400, payload: { error: '상담 가능 시간이 아닙니다.' } };
      }

      const slotId = `${date}_${time.replace(':', '')}`;
      const locks = readJsonFile<Record<string, SlotLockEntry>>(SLOT_LOCKS_PATH, {});

      if (locks[slotId]) {
        return {
          status: 409,
          payload: { error: '이미 예약이 접수되었거나 확정된 시간입니다. 다른 시간을 선택해 주세요.' },
        };
      }

      const reservationId = `res_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
      const yyMMdd = date.replace(/-/g, '').slice(2);
      const randomDigits = String(crypto.randomInt(1000, 9999));
      const reservationCode = `RENO-${yyMMdd}-${randomDigits}`;
      const lookupHash = computeLookupHash(reservationCode, phone);

      locks[slotId] = {
        slotId,
        date,
        time,
        reservationId,
        reservationCode,
        status: '예약 대기',
        createdAt: new Date().toISOString(),
      };
      writeJsonFileAtomic(SLOT_LOCKS_PATH, locks);

      return {
        status: 200,
        payload: {
          ok: true,
          reservationId,
          reservationCode,
          slotId,
          lookupHash,
        },
      };
    });

    res.status(result.status).json(result.payload);
  });

  // Rollback server slot lock if client Firestore write failed
  app.post('/api/reservations/rollback-lock', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const slotId = typeof body.slotId === 'string' ? body.slotId : '';
    const reservationId = typeof body.reservationId === 'string' ? body.reservationId : '';
    if (!slotId || !reservationId) {
      res.status(400).json({ error: '잘못된 요청입니다.' });
      return;
    }

    await withSlotLock(() => {
      const locks = readJsonFile<Record<string, SlotLockEntry>>(SLOT_LOCKS_PATH, {});
      if (locks[slotId] && locks[slotId].reservationId === reservationId) {
        delete locks[slotId];
        writeJsonFileAtomic(SLOT_LOCKS_PATH, locks);
      }
    });

    res.json({ ok: true });
  });

  // Sync slot state from Admin actions (approve / cancel / reschedule)
  app.post('/api/reservations/admin-sync-slot', requireAdmin, async (req: AuthedRequest, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const action = typeof body.action === 'string' ? body.action : '';
    const oldSlotId = typeof body.oldSlotId === 'string' ? body.oldSlotId : '';
    const newSlotId = typeof body.newSlotId === 'string' ? body.newSlotId : '';
    const date = typeof body.date === 'string' ? body.date : '';
    const time = typeof body.time === 'string' ? body.time : '';
    const reservationId = typeof body.reservationId === 'string' ? body.reservationId : '';
    const reservationCode = typeof body.reservationCode === 'string' ? body.reservationCode : '';
    const status = typeof body.status === 'string' ? body.status : '';

    const result = await withSlotLock(() => {
      const locks = readJsonFile<Record<string, SlotLockEntry>>(SLOT_LOCKS_PATH, {});

      if (action === 'cancel') {
        if (oldSlotId && locks[oldSlotId]) {
          delete locks[oldSlotId];
          writeJsonFileAtomic(SLOT_LOCKS_PATH, locks);
        }
        return { status: 200, payload: { ok: true } };
      }

      if (action === 'reschedule') {
        if (!newSlotId || !date || !time || !reservationId) {
          return { status: 400, payload: { error: '변경할 일정 정보가 올바르지 않습니다.' } };
        }
        if (newSlotId !== oldSlotId && locks[newSlotId]) {
          return { status: 409, payload: { error: '변경하려는 날짜/시간에 이미 다른 예약이 있습니다.' } };
        }
        if (oldSlotId && locks[oldSlotId]) {
          delete locks[oldSlotId];
        }
        locks[newSlotId] = {
          slotId: newSlotId,
          date,
          time,
          reservationId,
          reservationCode,
          status: status === '예약 확정' ? '예약 확정' : '예약 대기',
          createdAt: new Date().toISOString(),
        };
        writeJsonFileAtomic(SLOT_LOCKS_PATH, locks);
        return { status: 200, payload: { ok: true } };
      }

      if (action === 'status' && oldSlotId && locks[oldSlotId]) {
        locks[oldSlotId].status = status === '예약 확정' ? '예약 확정' : '예약 대기';
        writeJsonFileAtomic(SLOT_LOCKS_PATH, locks);
        return { status: 200, payload: { ok: true } };
      }

      return { status: 200, payload: { ok: true } };
    });

    res.status(result.status).json(result.payload);
  });

  // Sync business hours config on server for slot validation
  app.post('/api/reservations/sync-business-hours', requireAdmin, async (req: AuthedRequest, res: Response) => {
    const body = req.body as Partial<BusinessHoursConfig>;
    if (
      !Array.isArray(body.availableDays) ||
      typeof body.startTime !== 'string' ||
      typeof body.endTime !== 'string' ||
      (body.intervalMinutes !== 30 && body.intervalMinutes !== 60) ||
      !Array.isArray(body.holidays)
    ) {
      res.status(400).json({ error: '상담 시간 설정 형식이 올바르지 않습니다.' });
      return;
    }

    await withSlotLock(() => {
      writeJsonFileAtomic(BUSINESS_HOURS_PATH, {
        availableDays: body.availableDays,
        startTime: body.startTime,
        endTime: body.endTime,
        intervalMinutes: body.intervalMinutes,
        holidays: body.holidays,
      });
    });

    res.json({ ok: true });
  });

  // Notify admin on Telegram right after a validated reservation is saved to Firestore
  app.post('/api/reservations/notify', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const slotId = typeof body.slotId === 'string' ? body.slotId.trim() : '';
    const reservationId = typeof body.reservationId === 'string' ? body.reservationId.trim() : '';
    const reservationCode =
      typeof body.reservationCode === 'string' ? body.reservationCode.trim() : '';
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) : '';
    const date = typeof body.date === 'string' ? body.date.trim().slice(0, 16) : '';
    const time = typeof body.time === 'string' ? body.time.trim().slice(0, 10) : '';
    const region = typeof body.region === 'string' ? body.region.trim().slice(0, 100) : '';
    const apartmentName =
      typeof body.apartmentName === 'string' ? body.apartmentName.trim().slice(0, 120) : '';
    const apartmentSize =
      typeof body.apartmentSize === 'string' ? body.apartmentSize.trim().slice(0, 40) : '';
    const consultType =
      typeof body.consultType === 'string' ? body.consultType.trim().slice(0, 60) : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 400) : '';
    const isGuest = body.isGuest === true;

    if (!slotId || !reservationId || !reservationCode) {
      res.status(400).json({ error: '잘못된 알림 요청입니다.' });
      return;
    }

    const verified = await withSlotLock(() => {
      const locks = readJsonFile<Record<string, SlotLockEntry>>(SLOT_LOCKS_PATH, {});
      const entry = locks[slotId];
      if (!entry || entry.reservationId !== reservationId || entry.notified) {
        return false;
      }
      entry.notified = true;
      writeJsonFileAtomic(SLOT_LOCKS_PATH, locks);
      return true;
    });

    if (!verified) {
      res.json({ ok: false, skipped: true });
      return;
    }

    const lines = [
      '[RENO INTERIOR] 신규 상담 예약 접수',
      '',
      `접수번호: ${reservationCode} (${isGuest ? '비회원' : '회원'})`,
      `상태: 예약 대기 (승인 필요)`,
      `희망 일시: ${date} ${time}`,
      `예약자: ${name}`,
      `연락처: ${phone}`,
      `지역/단지: ${region}${apartmentName ? ` · ${apartmentName}` : ''}${apartmentSize ? ` (${apartmentSize})` : ''}`,
      `상담 유형: ${consultType}`,
    ];
    if (notes) {
      lines.push(`요청사항: ${notes}`);
    }
    const appUrl = (process.env.APP_URL || '').trim();
    if (appUrl && appUrl !== 'MY_APP_URL') {
      lines.push('', `관리자 확인: ${appUrl.replace(/\/$/, '')}/admin`);
    }

    const result = await sendTelegramText(lines.join('\n'));
    res.json({ ok: result.ok });
  });

  // Notify admin on Telegram when a customer requests cancellation or reschedule
  app.post('/api/reservations/notify-request', async (req: AuthedRequest, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const reservationCode =
      typeof body.reservationCode === 'string' ? body.reservationCode.trim() : '';
    const requestType = typeof body.requestType === 'string' ? body.requestType.trim() : '';
    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 300) : '';
    const date = typeof body.date === 'string' ? body.date.trim().slice(0, 16) : '';
    const time = typeof body.time === 'string' ? body.time.trim().slice(0, 10) : '';
    const lookupHash = typeof body.lookupHash === 'string' ? body.lookupHash.trim() : '';

    if (
      !/^RENO-[0-9]{6}-[0-9]{4}$/.test(reservationCode) ||
      !['예약 취소', '예약 변경 요청'].includes(requestType)
    ) {
      res.status(400).json({ error: '유효하지 않은 요청입니다.' });
      return;
    }

    const authed = await verifyFirebaseBearer(req);
    const hasLookupHash = /^[a-f0-9]{64}$/.test(lookupHash);
    if (!authed && !hasLookupHash) {
      res.status(401).json({ error: '인증 정보가 필요합니다.' });
      return;
    }

    const text = [
      `[RENO INTERIOR] 고객 ${requestType}`,
      '',
      `접수번호: ${reservationCode}`,
      date && time ? `기존 일시: ${date} ${time}` : '',
      `요청 내용: ${reason || requestType}`,
    ]
      .filter(Boolean)
      .join('\n');

    const result = await sendTelegramText(text);
    res.json({ ok: result.ok });
  });

  // Admin: Telegram configuration status (never returns raw token)
  app.get('/api/admin/telegram/status', requireAdmin, (_req: AuthedRequest, res: Response) => {
    const { botToken, chatId } = getTelegramConfig();
    const maskedChatId = chatId
      ? chatId.length > 4
        ? `${chatId.slice(0, 2)}***${chatId.slice(-2)}`
        : '***'
      : '';
    res.json({
      tokenConfigured: Boolean(botToken),
      chatIdConfigured: Boolean(chatId),
      chatIdPreview: maskedChatId,
    });
  });

  // Admin: Detect recent Telegram chat IDs that messaged the configured bot
  app.post('/api/admin/telegram/detect-chat', requireAdmin, async (_req: AuthedRequest, res: Response) => {
    const { botToken } = getTelegramConfig();
    if (!botToken) {
      res.status(400).json({ error: 'TELEGRAM_BOT_TOKEN 시크릿이 먼저 설정되어야 합니다.' });
      return;
    }
    try {
      const url = `https://api.telegram.org/bot${encodeURIComponent(botToken)}/getUpdates?limit=15`;
      const tgRes = await fetch(url, { signal: AbortSignal.timeout(5000) });
      const json = (await tgRes.json()) as {
        ok?: boolean;
        description?: string;
        result?: Array<{
          message?: {
            chat?: { id?: number; type?: string; title?: string; username?: string; first_name?: string };
          };
        }>;
      };
      if (!tgRes.ok || !json.ok) {
        res.status(400).json({ error: json.description || '봇 정보를 조회할 수 없습니다.' });
        return;
      }
      const seen = new Map<string, { chatId: string; label: string; type: string }>();
      for (const item of json.result || []) {
        const chat = item.message?.chat;
        if (chat && chat.id !== undefined) {
          const idStr = String(chat.id);
          if (!seen.has(idStr)) {
            const label =
              chat.title ||
              [chat.first_name, chat.username ? `@${chat.username}` : ''].filter(Boolean).join(' ') ||
              idStr;
            seen.set(idStr, { chatId: idStr, label, type: chat.type || 'private' });
          }
        }
      }
      res.json({ chats: Array.from(seen.values()) });
    } catch {
      res.status(500).json({ error: '텔레그램 서버 통신 중 오류가 발생했습니다.' });
    }
  });

  // Admin: Send test Telegram notification
  app.post('/api/admin/telegram/test', requireAdmin, async (req: AuthedRequest, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const overrideChatId = typeof body.chatId === 'string' ? body.chatId.trim() : undefined;
    const result = await sendTelegramText(
      `[RENO INTERIOR] 텔레그램 예약 알림 테스트가 정상 동작 중입니다.\n시각: ${new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}`,
      overrideChatId,
    );
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });

  // Vite Dev Middleware or Production Static Hosting
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RENO INTERIOR server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
