import { Document, Packer, Paragraph, TextRun } from 'docx';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { GOAL_STATUS, type AppData } from './calc.ts';
import {
  IPUNKA_BACKUP_TEMPLATE_ID,
  IPUNKA_BACKUP_VERSION,
  LEGACY_V1_BACKUP_TEMPLATE_ID,
  LEGACY_V1_BACKUP_VERSION,
  exportBackupDocxBytes,
  inspectBackupDocx,
  sha256Hex,
} from './docxBackup.ts';

function makeSampleData(): AppData {
  return {
    version: 1,
    dailyMoney: 25_000,
    commuteSpent: 4_000,
    foodSpent: 8_000,
    dailyNeeds: 3_000,
    guiltFreePct: 20,
    goals: [
      {
        id: 'goal-1',
        name: 'Emergency Fund',
        target: 500_000,
        startingSaved: 20_000,
        startDate: '2026-12-01',
        targetDate: '2027-03-01',
        note: 'Rainy day fund <priority> & safety',
        status: GOAL_STATUS.ACTIVE,
      },
      {
        id: 'goal-2',
        name: 'Headphones',
        target: 0,
        startingSaved: 0,
        startDate: '2026-12-15',
        targetDate: null,
        note: 'Wait for sale',
        status: GOAL_STATUS.ON_HOLD,
      },
    ],
    log: [
      {
        id: 'log-1',
        date: '2026-12-30',
        amount: 8_000,
        type: 'goal',
        goalId: 'goal-1',
        goalTitle: 'Emergency Fund',
        dailyMoney: 25_000,
        commuteSpent: 4_000,
        foodSpent: 8_000,
        dailyNeeds: 3_000,
        available: 10_000,
        guiltFreePct: 20,
        guiltFree: 2_000,
        recommendedHulog: 8_000,
        savedAt: '2026-12-30T01:00:00.000Z',
      },
      {
        id: 'log-2',
        date: '2026-12-28',
        amount: 5_000,
        type: 'personal',
        goalId: null,
      },
      {
        id: 'log-3',
        date: '2026-12-27',
        amount: 3_000,
        type: 'goal',
        goalId: 'deleted-goal-99',
        goalTitle: 'Old Bike',
      },
    ],
  };
}

async function buildLegacyV1DocxBytes(): Promise<Uint8Array> {
  const payloadJson = JSON.stringify({
    templateId: LEGACY_V1_BACKUP_TEMPLATE_ID,
    version: LEGACY_V1_BACKUP_VERSION,
    exportedAt: '2026-12-29T00:00:00.000Z',
    data: {
      version: 1,
      dailyMoney: 20_000,
      commuteSpent: 2_000,
      foodSpent: 5_000,
      dailyNeeds: 3_000,
      guiltFreePct: 20,
      goals: [
        {
          id: 'old-goal',
          name: 'Legacy Goal',
          target: 100_000,
          startingSaved: 0,
          startDate: '2026-12-01',
          targetDate: null,
          note: '',
          status: 'on_hold',
        },
      ],
      log: [{ date: '2026-12-29', amount: 8_000 }],
    },
  });
  const checksum = sha256Hex(payloadJson);

  const doc = new Document({
    customProperties: [
      { name: 'ipunkaTemplateId', value: LEGACY_V1_BACKUP_TEMPLATE_ID },
      { name: 'ipunkaVersion', value: String(LEGACY_V1_BACKUP_VERSION) },
      { name: 'ipunkaChecksum', value: checksum },
    ],
    sections: [{ children: [new Paragraph({ children: [new TextRun('v1')] })] }],
  });
  const baseBytes = await Packer.toArrayBuffer(doc);
  const zip = await JSZip.loadAsync(baseBytes);
  const escaped = payloadJson
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
  zip.file(
    'customXml/ipunkaBackup.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><ipunkaBackup templateId="${LEGACY_V1_BACKUP_TEMPLATE_ID}" version="1">${escaped}</ipunkaBackup>`,
  );
  return zip.generateAsync({ type: 'uint8array' });
}

describe('docx backup export and strict validation', () => {
  it('computes standard SHA-256 hex digest', () => {
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('roundtrips a v2 Ipunka .docx backup including goals, personal, and deleted-goal entries', async () => {
    const sample = makeSampleData();
    const bytes = await exportBackupDocxBytes(sample, '2026-12-30');
    const result = await inspectBackupDocx({
      name: 'ipunka-backup-2026-12-30.docx',
      buffer: bytes,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.preview.backupVersion).toBe(2);
    expect(result.preview.entryCount).toBe(3);
    expect(result.preview.personalCount).toBe(1);
    expect(result.preview.goalEntryCount).toBe(2);
    expect(result.preview.goalCount).toBe(2);
    expect(result.preview.dateRange).toBe('2026-12-27 to 2026-12-30');
    expect(result.preview.data).toEqual(sample);
  });

  it('restores a legacy v1 .docx backup as all Personal entries with no goals', async () => {
    const v1Bytes = await buildLegacyV1DocxBytes();
    const result = await inspectBackupDocx({
      name: 'ipunka-v1.docx',
      buffer: v1Bytes,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.preview.backupVersion).toBe(1);
    expect(result.preview.goalCount).toBe(0);
    expect(result.preview.personalCount).toBe(1);
    expect(result.preview.goalEntryCount).toBe(0);
    expect(result.preview.data.goals).toEqual([]);
    expect(result.preview.data.log[0]).toMatchObject({
      date: '2026-12-29',
      amount: 8_000,
      type: 'personal',
      goalId: null,
    });
  });

  it('rejects non-.docx extensions', async () => {
    const bytes = await exportBackupDocxBytes(makeSampleData(), '2026-12-30');
    for (const name of ['backup.pdf', 'backup.json', 'photo.png']) {
      const res = await inspectBackupDocx({ name, buffer: bytes });
      expect(res.ok).toBe(false);
    }
  });

  it('rejects renamed non-ZIP bytes', async () => {
    const fake = new TextEncoder().encode('not a zip file at all');
    const res = await inspectBackupDocx({ name: 'fake.docx', buffer: fake });
    expect(res.ok).toBe(false);
  });

  it('rejects a normal Word .docx with the exact required message', async () => {
    const plainDoc = new Document({
      sections: [
        {
          children: [new Paragraph({ children: [new TextRun('Hello Word')] })],
        },
      ],
    });
    const plainBytes = await Packer.toArrayBuffer(plainDoc);
    const res = await inspectBackupDocx({
      name: 'notes.docx',
      buffer: plainBytes,
    });

    expect(res).toEqual({
      ok: false,
      error: "This isn't an Ipunka backup file.",
    });
  });

  it('rejects tampered payload with checksum mismatch', async () => {
    const bytes = await exportBackupDocxBytes(makeSampleData(), '2026-12-30');
    const zip = await JSZip.loadAsync(bytes);
    const xml = await zip.file('customXml/ipunkaBackup.xml')!.async('string');
    const tampered = xml.replace('8000', '99999');
    zip.file('customXml/ipunkaBackup.xml', tampered);
    const out = await zip.generateAsync({ type: 'uint8array' });

    const res = await inspectBackupDocx({ name: 'edited.docx', buffer: out });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.toLowerCase()).toContain('checksum');
    }
  });

  it('rejects invalid v2 schema (missing goalId/goalTitle and invalid status)', async () => {
    const bytes = await exportBackupDocxBytes(makeSampleData(), '2026-12-30');
    const zip = await JSZip.loadAsync(bytes);
    const badStatusPayload = JSON.stringify({
      templateId: IPUNKA_BACKUP_TEMPLATE_ID,
      version: IPUNKA_BACKUP_VERSION,
      exportedAt: '2026-12-30T00:00:00.000Z',
      data: {
        version: 1,
        dailyMoney: 10_000,
        commuteSpent: 0,
        foodSpent: 0,
        dailyNeeds: 0,
        guiltFreePct: 20,
        goals: [
          {
            id: 'g1',
            name: 'Test',
            target: 0,
            startingSaved: 0,
            startDate: '2026-12-01',
            targetDate: null,
            note: '',
            status: 'on_hold', // invalid in v2 (must be onHold)
          },
        ],
        log: [],
      },
    });
    zip.file(
      'customXml/ipunkaBackup.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><ipunkaBackup>${badStatusPayload}</ipunkaBackup>`,
    );
    const badStatusOut = await zip.generateAsync({ type: 'uint8array' });
    const badStatusRes = await inspectBackupDocx({
      name: 'bad-status.docx',
      buffer: badStatusOut,
    });
    expect(badStatusRes.ok).toBe(false);
    if (!badStatusRes.ok) {
      expect(badStatusRes.error.toLowerCase()).toContain('status');
    }

    const badGoalRefPayload = JSON.stringify({
      templateId: IPUNKA_BACKUP_TEMPLATE_ID,
      version: IPUNKA_BACKUP_VERSION,
      exportedAt: '2026-12-30T00:00:00.000Z',
      data: {
        version: 1,
        dailyMoney: 10_000,
        commuteSpent: 0,
        foodSpent: 0,
        dailyNeeds: 0,
        guiltFreePct: 20,
        goals: [],
        log: [
          {
            id: 'l1',
            date: '2026-12-30',
            amount: 5_000,
            type: 'goal',
            goalId: 'non-existent',
          },
        ],
      },
    });
    zip.file(
      'customXml/ipunkaBackup.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><ipunkaBackup>${badGoalRefPayload}</ipunkaBackup>`,
    );
    const badGoalRefOut = await zip.generateAsync({ type: 'uint8array' });
    const badGoalRefRes = await inspectBackupDocx({
      name: 'bad-goal-ref.docx',
      buffer: badGoalRefOut,
    });
    expect(badGoalRefRes.ok).toBe(false);
    if (!badGoalRefRes.ok) {
      expect(badGoalRefRes.error.toLowerCase()).toContain('goaltitle');
    }
  });
});
