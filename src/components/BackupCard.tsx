import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { getGoalLabel, type AppData } from '../lib/calc.ts';
import {
  exportBackupDocxBlob,
  inspectBackupDocx,
  type BackupPreview,
} from '../lib/docxBackup.ts';
import { formatCentavos } from '../lib/money.ts';
import { getBackupFilename } from '../lib/storage.ts';
import { CloseIcon, DownloadIcon, FileDocIcon, UploadIcon } from './Icons.tsx';

type BackupCardProps = {
  data: AppData;
  todayIso: string;
  isPersistent: boolean | null;
  lastSaveOk: boolean;
  onImportData: (data: AppData) => void;
};

export function BackupCard({
  data,
  todayIso,
  isPersistent,
  lastSaveOk,
  onImportData,
}: BackupCardProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewHeadingId = useId();
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<BackupPreview | null>(null);
  const [message, setMessage] = useState<{
    tone: 'good' | 'danger';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!preview) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreview(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [preview]);

  async function handleExport() {
    setBusy(true);
    try {
      const blob = await exportBackupDocxBlob(data, todayIso);
      const filename = getBackupFilename(todayIso);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setMessage({
        tone: 'good',
        text: `Backup exported (${filename}).`,
      });
    } catch {
      setMessage({
        tone: 'danger',
        text: 'Could not generate the .docx backup on this browser.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusy(true);
    setMessage(null);
    try {
      const buffer = await file.arrayBuffer();
      const result = await inspectBackupDocx({ name: file.name, buffer });
      if (!result.ok) {
        setMessage({ tone: 'danger', text: result.error });
        return;
      }
      setPreview(result.preview);
    } catch {
      setMessage({
        tone: 'danger',
        text: 'Could not read that backup file.',
      });
    } finally {
      setBusy(false);
    }
  }

  function handleConfirmRestore() {
    if (!preview) return;
    onImportData(preview.data);
    setMessage({
      tone: 'good',
      text: `Restored backup (${preview.entryCount} log ${
        preview.entryCount === 1 ? 'entry' : 'entries'
      }, ${preview.goalCount} ${preview.goalCount === 1 ? 'goal' : 'goals'}).`,
    });
    setPreview(null);
  }

  return (
    <section
      className="card animate-card"
      aria-labelledby="backup-heading"
    >
      <div className="card-header">
        <div className="card-header-stack">
          <h2 id="backup-heading" className="card-title">
            Backup &amp; Restore (.docx)
          </h2>
          <p className="card-subtitle">
            Only Word backups exported by Ipunka! can be restored.
          </p>
        </div>
        <span className={`status-pill ${lastSaveOk ? 'is-good' : 'is-danger'}`}>
          {lastSaveOk ? 'Auto-saved' : 'Save issue'}
        </span>
      </div>

      <p className="backup-meta">
        Export a readable <strong>.docx</strong> file anytime to open in Word or
        restore later
        {isPersistent === true ? ' (browser storage protection granted)' : ''}.
        Edited or non-Ipunka files are rejected automatically.
      </p>

      <div className="backup-actions">
        <button
          type="button"
          className="btn btn-ghost animate-interactive"
          disabled={busy}
          onClick={() => void handleExport()}
        >
          <DownloadIcon />
          <span>Export backup</span>
        </button>

        <button
          type="button"
          className="btn btn-ghost animate-interactive"
          disabled={busy}
          onClick={() => fileInputRef.current?.click()}
        >
          <UploadIcon />
          <span>Restore backup</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="sr-only"
          aria-label="Choose Ipunka backup .docx file"
          onChange={(e) => void handleFileChange(e)}
        />
      </div>

      {message ? (
        <div
          className={`notice-strip${message.tone === 'danger' ? ' is-danger' : ''}`}
          role={message.tone === 'danger' ? 'alert' : 'status'}
        >
          <span>{message.text}</span>
        </div>
      ) : null}

      {preview ? (
        <div
          className="modal-backdrop animate-panel"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreview(null);
          }}
        >
          <div
            className="modal-dialog modal-dialog-lg"
            role="dialog"
            aria-modal="true"
            aria-labelledby={previewHeadingId}
          >
            <div className="modal-header">
              <div className="preview-title-row">
                <span className="preview-doc-icon" aria-hidden="true">
                  <FileDocIcon />
                </span>
                <div>
                  <div className="preview-heading-line">
                    <h2 id={previewHeadingId} className="modal-title">
                      Preview Backup Restore
                    </h2>
                    <span className="status-pill is-lime">
                      {preview.backupVersion === 1 ? 'v1 (legacy)' : 'v2'}
                    </span>
                  </div>
                  <p className="card-subtitle tabular-nums">
                    {preview.goalCount}{' '}
                    {preview.goalCount === 1 ? 'goal' : 'goals'} &middot;{' '}
                    {preview.personalCount} Personal &middot;{' '}
                    {preview.goalEntryCount} Goal
                    {preview.dateRange ? ` · ${preview.dateRange}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="icon-btn animate-interactive"
                aria-label="Close preview"
                onClick={() => setPreview(null)}
              >
                <CloseIcon />
              </button>
            </div>

            <div className="notice-strip is-warn" role="alert">
              <span>
                Confirming will overwrite your current data on this device.
                {preview.backupVersion === 1
                  ? ' Legacy v1 entries will restore as Personal Ipon with no goals.'
                  : ''}
              </span>
            </div>

            {preview.entries.length > 0 ? (
              <div className="preview-table-wrap">
                <table className="preview-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Type / Goal</th>
                      <th>Daily</th>
                      <th>Treat</th>
                      <th style={{ textAlign: 'right' }}>Saved</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.entries.map((entry, idx) => {
                      const label = getGoalLabel(entry, preview.data.goals);
                      const typeLabel =
                        entry.type === 'goal'
                          ? label.isDeleted
                            ? `${label.title} (deleted goal)`
                            : label.title
                          : 'Personal';
                      return (
                        <tr key={entry.id ?? `${entry.date}-${idx}`}>
                          <td className="tabular-nums">{entry.date}</td>
                          <td>{typeLabel}</td>
                          <td className="tabular-nums">
                            {entry.dailyMoney !== undefined
                              ? formatCentavos(entry.dailyMoney)
                              : '—'}
                          </td>
                          <td className="tabular-nums">
                            {entry.guiltFree !== undefined
                              ? formatCentavos(entry.guiltFree)
                              : '—'}
                          </td>
                          <td
                            className="tabular-nums"
                            style={{ textAlign: 'right', fontWeight: 700 }}
                          >
                            {formatCentavos(entry.amount)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="empty-note">
                This backup has no daily log entries ({preview.goalCount}{' '}
                {preview.goalCount === 1 ? 'goal' : 'goals'}).
              </p>
            )}

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-ghost animate-interactive"
                onClick={() => setPreview(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary animate-interactive"
                onClick={handleConfirmRestore}
              >
                Confirm restore
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
