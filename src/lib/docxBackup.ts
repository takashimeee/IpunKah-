import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import JSZip from 'jszip';
import {
  GOAL_STATUS,
  VALID_GOAL_STATUSES,
  getGoalLabel,
  normalizeGoalStatus,
  sortLogEntries,
  type AppData,
  type Goal,
  type GoalStatus,
  type LogEntry,
} from './calc.ts';
import { formatCentavos, isValidLocalDateISO } from './money.ts';

export const IPUNKA_BACKUP_TEMPLATE_ID = 'IPUNKA-BACKUP-v2';
export const IPUNKA_BACKUP_VERSION = 2;
export const LEGACY_V1_BACKUP_TEMPLATE_ID = 'IPUNKA-BACKUP-v1';
export const LEGACY_V1_BACKUP_VERSION = 1;
export const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const CUSTOM_XML_PATH = 'customXml/ipunkaBackup.xml';
const CUSTOM_PROPS_PATH = 'docProps/custom.xml';
const CONTENT_TYPES_PATH = '[Content_Types].xml';

// Compact pure-TS SHA-256 (works identically on HTTPS, localhost, Node, and plain HTTP LAN)
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export function sha256Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((val) => val.toString(16).padStart(8, '0'))
    .join('');
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function unescapeXml(value: string): string {
  return value
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&amp;', '&');
}

type BackupPayload = {
  templateId: string;
  version: number;
  exportedAt: string;
  data: AppData;
};

export type BackupPreview = {
  backupVersion: 1 | 2;
  exportedAt: string;
  entryCount: number;
  personalCount: number;
  goalEntryCount: number;
  goalCount: number;
  dateRange: string | null;
  entries: LogEntry[];
  data: AppData;
};

export type InspectBackupResult =
  | { ok: true; preview: BackupPreview }
  | { ok: false; error: string };

const TABLE_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 4, color: 'D1DDD5' },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: 'D1DDD5' },
  left: { style: BorderStyle.SINGLE, size: 4, color: 'D1DDD5' },
  right: { style: BorderStyle.SINGLE, size: 4, color: 'D1DDD5' },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'E3ECE6' },
  insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'E3ECE6' },
};

function makeCell(
  text: string,
  opts: { bold?: boolean; header?: boolean; right?: boolean } = {},
): TableCell {
  return new TableCell({
    shading: opts.header
      ? { type: ShadingType.CLEAR, color: 'auto', fill: '122419' }
      : undefined,
    margins: { top: 80, bottom: 80, left: 100, right: 100 },
    children: [
      new Paragraph({
        alignment: opts.right ? AlignmentType.RIGHT : AlignmentType.LEFT,
        children: [
          new TextRun({
            text,
            bold: opts.bold || opts.header,
            size: 18,
            color: opts.header ? 'FFFFFF' : '111813',
          }),
        ],
      }),
    ],
  });
}

function buildGoalsSection(goals: Goal[]): (Paragraph | Table)[] {
  const nodes: (Paragraph | Table)[] = [
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 260, after: 120 },
      children: [new TextRun({ text: `Goals (${goals.length})`, bold: true })],
    }),
  ];

  if (goals.length === 0) {
    nodes.push(
      new Paragraph({
        spacing: { after: 160 },
        children: [new TextRun({ text: 'No goals recorded.', italics: true, color: '5C6B61' })],
      }),
    );
    return nodes;
  }

  const headerRow = new TableRow({
    tableHeader: true,
    children: [
      makeCell('Title', { header: true }),
      makeCell('Status', { header: true }),
      makeCell('Start Date', { header: true }),
      makeCell('Target Date', { header: true }),
      makeCell('Target Amount', { header: true, right: true }),
      makeCell('Note', { header: true }),
    ],
  });

  const bodyRows = goals.map((goal) => {
    const statusLabel =
      goal.status === GOAL_STATUS.ON_HOLD
        ? 'On hold'
        : goal.status === GOAL_STATUS.COMPLETED
          ? 'Completed'
          : 'Active';
    return new TableRow({
      children: [
        makeCell(goal.name || 'Untitled Goal', { bold: true }),
        makeCell(statusLabel),
        makeCell(goal.startDate),
        makeCell(goal.targetDate ?? '—'),
        makeCell(goal.target > 0 ? formatCentavos(goal.target) : '—', { right: true }),
        makeCell(goal.note || '—'),
      ],
    });
  });

  nodes.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: TABLE_BORDERS,
      rows: [headerRow, ...bodyRows],
    }),
  );

  return nodes;
}

function buildLogSection(log: LogEntry[], goals: Goal[]): (Paragraph | Table)[] {
  const sorted = sortLogEntries(log);
  const nodes: (Paragraph | Table)[] = [
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 120 },
      children: [new TextRun({ text: `Daily Savings Log (${sorted.length})`, bold: true })],
    }),
  ];

  if (sorted.length === 0) {
    nodes.push(
      new Paragraph({
        spacing: { after: 160 },
        children: [
          new TextRun({ text: 'No log entries recorded.', italics: true, color: '5C6B61' }),
        ],
      }),
    );
    return nodes;
  }

  const headerRow = new TableRow({
    tableHeader: true,
    children: [
      makeCell('Date', { header: true }),
      makeCell('Type / Goal', { header: true }),
      makeCell('Daily Money', { header: true, right: true }),
      makeCell('Commute', { header: true, right: true }),
      makeCell('Food', { header: true, right: true }),
      makeCell('Other', { header: true, right: true }),
      makeCell('Treat', { header: true, right: true }),
      makeCell('Rec. Hulog', { header: true, right: true }),
      makeCell('Total Saved', { header: true, right: true }),
    ],
  });

  const bodyRows = sorted.map((entry) => {
    const treatLabel =
      entry.guiltFree !== undefined
        ? `${entry.guiltFreePct !== undefined ? `${entry.guiltFreePct}% ` : ''}${formatCentavos(entry.guiltFree)}`
        : '—';
    const label = getGoalLabel(entry, goals);
    const typeText =
      entry.type === 'goal'
        ? label.isDeleted
          ? `${label.title} (deleted goal)`
          : label.title
        : 'Personal';
    return new TableRow({
      children: [
        makeCell(entry.date, { bold: true }),
        makeCell(typeText),
        makeCell(entry.dailyMoney !== undefined ? formatCentavos(entry.dailyMoney) : '—', {
          right: true,
        }),
        makeCell(entry.commuteSpent !== undefined ? formatCentavos(entry.commuteSpent) : '—', {
          right: true,
        }),
        makeCell(entry.foodSpent !== undefined ? formatCentavos(entry.foodSpent) : '—', {
          right: true,
        }),
        makeCell(entry.dailyNeeds !== undefined ? formatCentavos(entry.dailyNeeds) : '—', {
          right: true,
        }),
        makeCell(treatLabel, { right: true }),
        makeCell(
          entry.recommendedHulog !== undefined ? formatCentavos(entry.recommendedHulog) : '—',
          { right: true },
        ),
        makeCell(formatCentavos(entry.amount), { bold: true, right: true }),
      ],
    });
  });

  nodes.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: TABLE_BORDERS,
      rows: [headerRow, ...bodyRows],
    }),
  );

  return nodes;
}

export async function exportBackupDocxBytes(
  data: AppData,
  todayIso: string,
): Promise<Uint8Array> {
  const exportedAt = new Date().toISOString();
  const payload: BackupPayload = {
    templateId: IPUNKA_BACKUP_TEMPLATE_ID,
    version: IPUNKA_BACKUP_VERSION,
    exportedAt,
    data,
  };
  const payloadJson = JSON.stringify(payload);
  const checksum = sha256Hex(payloadJson);
  const totalLogged = data.log.reduce((sum, entry) => sum + entry.amount, 0);

  const doc = new Document({
    title: 'Ipunka! Savings Backup',
    description: 'Generated by Ipunka! — A saved peso is considered ipon',
    creator: 'Ipunka!',
    customProperties: [
      { name: 'ipunkaTemplateId', value: IPUNKA_BACKUP_TEMPLATE_ID },
      { name: 'ipunkaVersion', value: String(IPUNKA_BACKUP_VERSION) },
      { name: 'ipunkaChecksum', value: checksum },
    ],
    sections: [
      {
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: `${IPUNKA_BACKUP_TEMPLATE_ID} · Generated by Ipunka! Do not edit this file if you plan to restore it.`,
                    size: 16,
                    color: '6B7B70',
                  }),
                ],
              }),
            ],
          }),
        },
        children: [
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { after: 60 },
            children: [new TextRun({ text: 'Ipunka! — Savings Backup', bold: true })],
          }),
          new Paragraph({
            spacing: { after: 180 },
            children: [
              new TextRun({
                text: 'A saved peso is considered ipon',
                italics: true,
                color: '4A6352',
                size: 22,
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 60 },
            children: [
              new TextRun({ text: 'Backup date: ', bold: true, size: 20 }),
              new TextRun({ text: todayIso, size: 20 }),
            ],
          }),
          new Paragraph({
            spacing: { after: 60 },
            children: [
              new TextRun({ text: 'Total logged: ', bold: true, size: 20 }),
              new TextRun({ text: formatCentavos(totalLogged), size: 20 }),
            ],
          }),
          new Paragraph({
            spacing: { after: 120 },
            children: [
              new TextRun({ text: 'Template ID: ', bold: true, size: 20 }),
              new TextRun({ text: IPUNKA_BACKUP_TEMPLATE_ID, size: 20 }),
            ],
          }),
          ...buildGoalsSection(data.goals),
          ...buildLogSection(data.log, data.goals),
        ],
      },
    ],
  });

  const baseBytes = await Packer.toArrayBuffer(doc);
  const zip = await JSZip.loadAsync(baseBytes);

  // Embed canonical JSON payload inside an OOXML custom XML part
  const customXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    `<ipunkaBackup templateId="${escapeXml(IPUNKA_BACKUP_TEMPLATE_ID)}" version="${IPUNKA_BACKUP_VERSION}">`,
    escapeXml(payloadJson),
    '</ipunkaBackup>',
  ].join('');
  zip.file(CUSTOM_XML_PATH, customXml);

  // Register custom XML part in [Content_Types].xml for Word compatibility
  const contentTypesFile = zip.file(CONTENT_TYPES_PATH);
  if (contentTypesFile) {
    const xml = await contentTypesFile.async('string');
    if (!xml.includes(`PartName="/${CUSTOM_XML_PATH}"`)) {
      const override = `<Override PartName="/${CUSTOM_XML_PATH}" ContentType="application/xml"/>`;
      zip.file(CONTENT_TYPES_PATH, xml.replace('</Types>', `${override}</Types>`));
    }
  }

  return zip.generateAsync({ type: 'uint8array' });
}

export async function exportBackupDocxBlob(
  data: AppData,
  todayIso: string,
): Promise<Blob> {
  const bytes = await exportBackupDocxBytes(data, todayIso);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy], { type: DOCX_MIME });
}

function extractCustomProperties(xml: string): Record<string, string> {
  const props: Record<string, string> = {};
  const propRegex = /<property\b([^>]*)>([\s\S]*?)<\/property>/gi;
  let match: RegExpExecArray | null;
  while ((match = propRegex.exec(xml)) !== null) {
    const attrs = match[1];
    const body = match[2];
    const nameMatch = /\bname="([^"]+)"/i.exec(attrs);
    if (!nameMatch) continue;
    const valMatch = /<vt:lpwstr>([\s\S]*?)<\/vt:lpwstr>/i.exec(body);
    if (valMatch) {
      props[unescapeXml(nameMatch[1])] = unescapeXml(valMatch[1]);
    }
  }
  return props;
}

function extractEmbeddedPayload(xml: string): string | null {
  const match = /<ipunkaBackup\b[^>]*>([\s\S]*?)<\/ipunkaBackup>/i.exec(xml);
  if (!match) return null;
  return unescapeXml(match[1]);
}

function isNonNegativeSafeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isSafeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value);
}

function validateGoalSchema(
  raw: unknown,
  allowLegacyStatus: boolean,
): { ok: true; goal: Goal } | { ok: false; error: string } {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, error: 'A goal entry in the backup is malformed.' };
  }
  const g = raw as Record<string, unknown>;
  if (typeof g.id !== 'string' || g.id.trim().length === 0) {
    return { ok: false, error: 'A goal entry is missing a valid ID.' };
  }
  if (typeof g.name !== 'string') {
    return { ok: false, error: 'A goal entry is missing a valid title.' };
  }
  if (!isNonNegativeSafeInt(g.target) || !isNonNegativeSafeInt(g.startingSaved)) {
    return { ok: false, error: 'A goal entry contains an invalid amount.' };
  }
  if (typeof g.startDate !== 'string' || !isValidLocalDateISO(g.startDate)) {
    return { ok: false, error: 'A goal entry contains an invalid start date.' };
  }
  if (
    g.targetDate !== null &&
    (typeof g.targetDate !== 'string' || !isValidLocalDateISO(g.targetDate))
  ) {
    return { ok: false, error: 'A goal entry contains an invalid target date.' };
  }
  if (typeof g.note !== 'string') {
    return { ok: false, error: 'A goal entry contains an invalid note.' };
  }

  let status: GoalStatus | null = null;
  if (allowLegacyStatus) {
    status = normalizeGoalStatus(g.status);
  } else if (typeof g.status === 'string' && VALID_GOAL_STATUSES.has(g.status)) {
    status = g.status as GoalStatus;
  }
  if (!status) {
    return { ok: false, error: 'A goal entry contains an invalid status.' };
  }

  return {
    ok: true,
    goal: {
      id: g.id,
      name: g.name,
      target: g.target,
      startingSaved: g.startingSaved,
      startDate: g.startDate,
      targetDate: g.targetDate,
      note: g.note,
      status,
    },
  };
}

function validateLogSchema(
  raw: unknown,
  backupVersion: 1 | 2,
  goalIds: ReadonlySet<string>,
  legacyIdFallback: string,
): { ok: true; entry: LogEntry } | { ok: false; error: string } {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, error: 'A log entry in the backup is malformed.' };
  }
  const e = raw as Record<string, unknown>;
  if (typeof e.date !== 'string' || !isValidLocalDateISO(e.date)) {
    return { ok: false, error: 'A log entry contains an invalid date.' };
  }
  if (!isNonNegativeSafeInt(e.amount)) {
    return { ok: false, error: 'A log entry contains an invalid saved amount.' };
  }

  let type: 'personal' | 'goal' = 'personal';
  let goalId: string | null = null;
  let goalTitle: string | null | undefined = undefined;

  if (backupVersion === 1) {
    // v1 compatibility: every entry becomes Personal Ipon
    type = 'personal';
    goalId = null;
    goalTitle = null;
  } else {
    if (e.type !== 'personal' && e.type !== 'goal') {
      return {
        ok: false,
        error: 'A log entry is missing a valid type (personal or goal).',
      };
    }
    type = e.type;
    if (type === 'personal') {
      if (e.goalId !== null && e.goalId !== undefined) {
        return {
          ok: false,
          error: 'A personal log entry cannot reference a goalId.',
        };
      }
      goalId = null;
      goalTitle = e.goalTitle === null ? null : undefined;
    } else {
      if (typeof e.goalId !== 'string' || e.goalId.trim().length === 0) {
        return {
          ok: false,
          error: 'A goal log entry is missing a valid goalId.',
        };
      }
      goalId = e.goalId.trim();
      const hasSavedTitle =
        typeof e.goalTitle === 'string' && e.goalTitle.trim().length > 0;
      if (!goalIds.has(goalId) && !hasSavedTitle) {
        return {
          ok: false,
          error:
            'A goal log entry references a missing goal without a saved goalTitle.',
        };
      }
      if (hasSavedTitle) {
        goalTitle = (e.goalTitle as string).trim();
      } else if (e.goalTitle === null) {
        goalTitle = null;
      }
    }
  }

  const id =
    typeof e.id === 'string' && e.id.trim().length > 0
      ? e.id.trim()
      : legacyIdFallback;

  const entry: LogEntry = {
    id,
    date: e.date,
    amount: e.amount,
    type,
    goalId,
  };
  if (goalTitle !== undefined) {
    entry.goalTitle = goalTitle;
  }

  const nonNegFields = [
    'dailyMoney',
    'commuteSpent',
    'foodSpent',
    'dailyNeeds',
    'guiltFree',
    'recommendedHulog',
  ] as const;

  for (const key of nonNegFields) {
    if (e[key] !== undefined) {
      if (!isNonNegativeSafeInt(e[key])) {
        return { ok: false, error: `A log entry has an invalid ${key} value.` };
      }
      entry[key] = e[key];
    }
  }

  if (e.available !== undefined) {
    if (!isSafeInt(e.available)) {
      return { ok: false, error: 'A log entry has an invalid leftover value.' };
    }
    entry.available = e.available;
  }

  if (e.guiltFreePct !== undefined) {
    if (
      typeof e.guiltFreePct !== 'number' ||
      !Number.isInteger(e.guiltFreePct) ||
      e.guiltFreePct < 0 ||
      e.guiltFreePct > 100
    ) {
      return {
        ok: false,
        error: 'A log entry has an invalid guilt-free percentage.',
      };
    }
    entry.guiltFreePct = e.guiltFreePct;
  }

  if (e.savedAt !== undefined) {
    if (typeof e.savedAt !== 'string') {
      return { ok: false, error: 'A log entry has an invalid timestamp.' };
    }
    entry.savedAt = e.savedAt;
  }

  return { ok: true, entry };
}

function validateBackupSchema(
  raw: unknown,
):
  | { ok: true; payload: BackupPayload; backupVersion: 1 | 2 }
  | { ok: false; error: string } {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, error: 'Backup data structure is invalid.' };
  }
  const obj = raw as Record<string, unknown>;

  let backupVersion: 1 | 2;
  if (
    obj.templateId === IPUNKA_BACKUP_TEMPLATE_ID &&
    obj.version === IPUNKA_BACKUP_VERSION
  ) {
    backupVersion = 2;
  } else if (
    obj.templateId === LEGACY_V1_BACKUP_TEMPLATE_ID &&
    obj.version === LEGACY_V1_BACKUP_VERSION
  ) {
    backupVersion = 1;
  } else if (
    obj.templateId !== IPUNKA_BACKUP_TEMPLATE_ID &&
    obj.templateId !== LEGACY_V1_BACKUP_TEMPLATE_ID
  ) {
    return { ok: false, error: "This isn't an Ipunka backup file." };
  } else {
    return { ok: false, error: 'This backup version is not supported.' };
  }

  if (typeof obj.exportedAt !== 'string' || obj.exportedAt.length === 0) {
    return { ok: false, error: 'Backup metadata is missing the export timestamp.' };
  }
  if (typeof obj.data !== 'object' || obj.data === null || Array.isArray(obj.data)) {
    return { ok: false, error: 'Backup data payload is missing.' };
  }

  const d = obj.data as Record<string, unknown>;
  if (d.version !== 1) {
    return { ok: false, error: 'Backup app data version is not supported.' };
  }

  for (const key of ['dailyMoney', 'commuteSpent', 'foodSpent', 'dailyNeeds'] as const) {
    if (!isNonNegativeSafeInt(d[key])) {
      return { ok: false, error: `Backup has an invalid ${key} value.` };
    }
  }

  if (
    typeof d.guiltFreePct !== 'number' ||
    !Number.isInteger(d.guiltFreePct) ||
    d.guiltFreePct < 0 ||
    d.guiltFreePct > 100
  ) {
    return { ok: false, error: 'Backup has an invalid guilt-free percentage.' };
  }

  if (!Array.isArray(d.goals) || !Array.isArray(d.log)) {
    return { ok: false, error: 'Backup goals or log list is invalid.' };
  }

  const goals: Goal[] = [];
  for (const rawGoal of d.goals) {
    const res = validateGoalSchema(rawGoal, backupVersion === 1);
    if (!res.ok) return res;
    goals.push(res.goal);
  }

  const goalIds = new Set(goals.map((goal) => goal.id));
  const dateCounts = new Map<string, number>();
  const log: LogEntry[] = [];
  for (const rawEntry of d.log) {
    const rawDate =
      typeof rawEntry === 'object' && rawEntry !== null
        ? String((rawEntry as Record<string, unknown>).date ?? 'unknown')
        : 'unknown';
    const count = dateCounts.get(rawDate) ?? 0;
    dateCounts.set(rawDate, count + 1);
    const fallbackId = count === 0 ? `legacy-${rawDate}` : `legacy-${rawDate}-${count}`;
    const res = validateLogSchema(rawEntry, backupVersion, goalIds, fallbackId);
    if (!res.ok) return res;
    log.push(res.entry);
  }

  const sortedLog = sortLogEntries(log);

  // Roadmap 2 Phase E: treat v1 backups as having no goals and all Personal entries
  const restoredGoals = backupVersion === 1 ? [] : goals;

  return {
    ok: true,
    backupVersion,
    payload: {
      templateId:
        backupVersion === 2
          ? IPUNKA_BACKUP_TEMPLATE_ID
          : LEGACY_V1_BACKUP_TEMPLATE_ID,
      version: backupVersion,
      exportedAt: obj.exportedAt,
      data: {
        version: 1,
        dailyMoney: d.dailyMoney as number,
        commuteSpent: d.commuteSpent as number,
        foodSpent: d.foodSpent as number,
        dailyNeeds: d.dailyNeeds as number,
        guiltFreePct: d.guiltFreePct,
        goals: restoredGoals,
        log: sortedLog,
      },
    },
  };
}

/**
 * Validates and inspects an Ipunka .docx backup in strict roadmap order:
 * 1. Extension is .docx and file is a valid ZIP/OOXML package.
 * 2. Ipunka template ID and version (v2 or legacy v1) are present and supported.
 * 3. Payload parses and passes strict schema validation.
 * 4. Checksum matches.
 */
export async function inspectBackupDocx(file: {
  name: string;
  buffer: ArrayBuffer | Uint8Array;
}): Promise<InspectBackupResult> {
  // Step 1: Extension + valid ZIP/OOXML check
  if (!file.name.toLowerCase().endsWith('.docx')) {
    return {
      ok: false,
      error: 'Only .docx backup files generated by Ipunka! can be restored.',
    };
  }

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(file.buffer);
  } catch {
    return {
      ok: false,
      error: 'This file is not a valid .docx document.',
    };
  }

  if (!zip.file(CONTENT_TYPES_PATH) || !zip.file('word/document.xml')) {
    return {
      ok: false,
      error: 'This file is not a valid .docx document.',
    };
  }

  // Step 2: Template ID and version check (accepts v2 and legacy v1)
  const customPropsFile = zip.file(CUSTOM_PROPS_PATH);
  if (!customPropsFile) {
    return { ok: false, error: "This isn't an Ipunka backup file." };
  }

  const customPropsXml = await customPropsFile.async('string');
  const props = extractCustomProperties(customPropsXml);
  const templateId = props.ipunkaTemplateId;
  const versionRaw = props.ipunkaVersion;
  const checksum = props.ipunkaChecksum;

  const isV2 =
    templateId === IPUNKA_BACKUP_TEMPLATE_ID &&
    versionRaw === String(IPUNKA_BACKUP_VERSION);
  const isV1 =
    templateId === LEGACY_V1_BACKUP_TEMPLATE_ID &&
    versionRaw === String(LEGACY_V1_BACKUP_VERSION);

  if (
    templateId !== IPUNKA_BACKUP_TEMPLATE_ID &&
    templateId !== LEGACY_V1_BACKUP_TEMPLATE_ID
  ) {
    return { ok: false, error: "This isn't an Ipunka backup file." };
  }

  if (!isV2 && !isV1) {
    return { ok: false, error: 'This backup version is not supported.' };
  }

  const payloadFile = zip.file(CUSTOM_XML_PATH);
  if (!payloadFile) {
    return { ok: false, error: "This isn't an Ipunka backup file." };
  }

  // Step 3: Payload parse + strict schema check
  const customXml = await payloadFile.async('string');
  const payloadJson = extractEmbeddedPayload(customXml);
  if (!payloadJson) {
    return { ok: false, error: 'The backup payload is missing or unreadable.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(payloadJson);
  } catch {
    return { ok: false, error: 'The backup data inside this file is corrupted.' };
  }

  const schemaResult = validateBackupSchema(parsed);
  if (!schemaResult.ok) {
    return { ok: false, error: schemaResult.error };
  }

  // Step 4: Checksum verification
  const actualChecksum = sha256Hex(payloadJson);
  if (!checksum || actualChecksum !== checksum) {
    return {
      ok: false,
      error:
        'This backup file appears to have been modified or corrupted (checksum mismatch).',
    };
  }

  const entries = schemaResult.payload.data.log;
  const personalCount = entries.filter((entry) => entry.type !== 'goal').length;
  const goalEntryCount = entries.length - personalCount;
  const dateRange =
    entries.length === 0
      ? null
      : entries.length === 1
        ? entries[0].date
        : `${entries[entries.length - 1].date} to ${entries[0].date}`;

  return {
    ok: true,
    preview: {
      backupVersion: schemaResult.backupVersion,
      exportedAt: schemaResult.payload.exportedAt,
      entryCount: entries.length,
      personalCount,
      goalEntryCount,
      goalCount: schemaResult.payload.data.goals.length,
      dateRange,
      entries,
      data: schemaResult.payload.data,
    },
  };
}
