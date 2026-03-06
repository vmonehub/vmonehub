'use client';

import React from 'react';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { ModuleLockedState } from '@/components/system-states/ModuleLockedState';
import { useTenantCapabilities } from '@/context/TenantCapabilitiesContext';
import { Download, FileUp, Play, RefreshCw, RotateCcw } from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

type ImportEntity = 'inventory' | 'customers' | 'suppliers';
type ImportMode = 'MERGE' | 'CREATE_ONLY' | 'UPDATE_ONLY';
type StockMode = 'SET' | 'INCREMENT';

type MappingSuggestion = {
  field: string;
  label: string;
  required: boolean;
  column: string | null;
  confidence: number;
  level: 'EXACT' | 'SYNONYM' | 'AI' | 'UNMAPPED';
  status: 'mapped' | 'needs_review' | 'missing';
};

type AnalyzeResult = {
  importId: string;
  entityType: 'INVENTORY' | 'CUSTOMERS' | 'SUPPLIERS';
  sheetNames: string[];
  activeSheet: string;
  headerRowIndex: number;
  headers: string[];
  mapping: Record<string, MappingSuggestion>;
  preview: Array<{
    rowNumber: number;
    status: 'valid' | 'invalid';
    raw: Record<string, any>;
    normalized: Record<string, any>;
    errors: Array<{ code: string; message: string }>;
  }>;
  previewSummary: {
    totalRows: number;
    validRows: number;
    invalidRows: number;
    requiredFieldIssues: number;
  };
};

type ImportLogItem = {
  id: string;
  entityType: 'INVENTORY' | 'CUSTOMERS' | 'SUPPLIERS';
  fileName: string;
  status: string;
  totalRows: number;
  processedRows: number;
  successRows: number;
  errorRows: number;
  progress: number;
  createdAt: string;
  completedAt?: string | null;
  rolledBackAt?: string | null;
};

type ImportLogDetail = ImportLogItem & {
  rows?: Array<{
    rowNumber: number;
    errorCode: string | null;
    errorMessage: string | null;
    normalizedData: any;
  }>;
};

type ImportErrorRow = {
  rowNumber: number;
  errorCode: string | null;
  errorMessage: string | null;
  normalizedData: any;
};

const ENTITY_LABELS: Record<ImportEntity, string> = {
  inventory: 'Inventory',
  customers: 'Customers',
  suppliers: 'Suppliers',
};

export default function ImportsPage() {
  const { hasCapability, loadingCapabilities } = useTenantCapabilities();
  const canInventoryImport = hasCapability('inventory_bulk_import');
  const canContactsImport = hasCapability('contacts_bulk_import');
  const canUseImportCenter = canInventoryImport || canContactsImport;

  const [entity, setEntity] = React.useState<ImportEntity>('inventory');
  const [file, setFile] = React.useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = React.useState(false);
  const [analysis, setAnalysis] = React.useState<AnalyzeResult | null>(null);
  const [mappingOverrides, setMappingOverrides] = React.useState<Record<string, string | null>>({});
  const [importMode, setImportMode] = React.useState<ImportMode>('MERGE');
  const [stockMode, setStockMode] = React.useState<StockMode>('SET');
  const [isStarting, setIsStarting] = React.useState(false);
  const [activeImportId, setActiveImportId] = React.useState<string | null>(null);
  const [activeLog, setActiveLog] = React.useState<ImportLogDetail | null>(null);
  const [errors, setErrors] = React.useState<ImportErrorRow[]>([]);
  const [history, setHistory] = React.useState<ImportLogItem[]>([]);
  const [historyLoading, setHistoryLoading] = React.useState(false);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [errorText, setErrorText] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!loadingCapabilities && !canInventoryImport && canContactsImport && entity === 'inventory') {
      setEntity('customers');
    }
  }, [loadingCapabilities, canInventoryImport, canContactsImport, entity]);

  const authHeaders = React.useCallback(() => {
    const token = window.localStorage.getItem('token');
    if (!token) {
      throw new Error('Please login again.');
    }
    return { Authorization: `Bearer ${token}` };
  }, []);

  const fetchHistory = React.useCallback(async () => {
    if (loadingCapabilities) return;
    if (entity === 'inventory' && !canInventoryImport) return;
    if ((entity === 'customers' || entity === 'suppliers') && !canContactsImport) return;

    try {
      setHistoryLoading(true);
      const res = await fetch(
        `${API_URL}/imports?entityType=${encodeURIComponent(entity)}&page=1&limit=15`,
        { headers: authHeaders() },
      );
      if (!res.ok) {
        const raw = await res.text();
        throw new Error(raw || `Failed to fetch import logs (${res.status})`);
      }
      const payload = await res.json();
      setHistory(Array.isArray(payload?.items) ? payload.items : []);
    } catch (error: any) {
      setErrorText(error?.message || 'Failed to load import history.');
    } finally {
      setHistoryLoading(false);
    }
  }, [authHeaders, entity, loadingCapabilities, canContactsImport, canInventoryImport]);

  React.useEffect(() => {
    void fetchHistory();
  }, [fetchHistory]);

  const fetchImportDetail = React.useCallback(
    async (importId: string) => {
      const [logRes, errorsRes] = await Promise.all([
        fetch(`${API_URL}/imports/${importId}`, { headers: authHeaders() }),
        fetch(`${API_URL}/imports/${importId}/errors?limit=200`, { headers: authHeaders() }),
      ]);

      if (!logRes.ok) {
        const raw = await logRes.text();
        throw new Error(raw || `Failed to read import status (${logRes.status})`);
      }

      const log = await logRes.json();
      setActiveLog(log);

      if (errorsRes.ok) {
        const rows = await errorsRes.json();
        setErrors(Array.isArray(rows) ? rows : []);
      } else {
        setErrors([]);
      }
    },
    [authHeaders],
  );

  React.useEffect(() => {
    if (!activeImportId) return;
    let cancelled = false;
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const poll = async () => {
      try {
        await fetchImportDetail(activeImportId);
      } catch (error: any) {
        if (!cancelled) {
          setErrorText(error?.message || 'Failed to fetch import progress.');
        }
      }
    };

    void poll();

    intervalId = setInterval(async () => {
      if (cancelled) return;
      await poll();
    }, 2000);

    return () => {
      cancelled = true;
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [activeImportId, fetchImportDetail]);

  React.useEffect(() => {
    const status = activeLog?.status || '';
    if (!status) return;
    if (['COMPLETED', 'FAILED', 'ROLLED_BACK'].includes(status)) {
      void fetchHistory();
    }
  }, [activeLog?.status, fetchHistory]);

  const onFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0] || null;
    setFile(chosen);
    setAnalysis(null);
    setMappingOverrides({});
    setErrorText(null);
    setFeedback(null);
  };

  const downloadTemplate = async () => {
    try {
      setErrorText(null);
      const res = await fetch(`${API_URL}/imports/template/${entity}`, {
        headers: authHeaders(),
      });
      if (!res.ok) {
        const raw = await res.text();
        throw new Error(raw || `Failed to fetch template (${res.status})`);
      }

      const payload = await res.json();
      const csv = String(payload?.csv || '');
      const fileName = String(payload?.fileName || `${entity}_import_template.csv`);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      anchor.click();
      window.URL.revokeObjectURL(url);
    } catch (error: any) {
      setErrorText(error?.message || 'Failed to download template.');
    }
  };

  const analyzeImport = async () => {
    if (!file) {
      setErrorText('Choose a file first.');
      return;
    }

    try {
      setIsAnalyzing(true);
      setErrorText(null);
      setFeedback(null);

      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch(`${API_URL}/imports/${entity}/analyze`, {
        method: 'POST',
        headers: authHeaders(),
        body: formData,
      });

      if (!res.ok) {
        const raw = await res.text();
        throw new Error(raw || `Analyze failed (${res.status})`);
      }

      const payload = (await res.json()) as AnalyzeResult;
      setAnalysis(payload);
      setMappingOverrides(
        Object.fromEntries(
          Object.entries(payload.mapping).map(([field, suggestion]) => [
            field,
            suggestion.column || null,
          ]),
        ),
      );
      setActiveImportId(payload.importId);
      setFeedback('File analyzed. Review mapping and start import.');
      void fetchHistory();
    } catch (error: any) {
      setErrorText(error?.message || 'Analyze failed.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const startImport = async () => {
    if (!analysis?.importId) {
      setErrorText('Analyze a file first.');
      return;
    }

    const missingRequired = Object.values(analysis.mapping).filter(
      (suggestion) => suggestion.required && !mappingOverrides[suggestion.field],
    );
    if (missingRequired.length > 0) {
      setErrorText(
        `Map all required fields before import: ${missingRequired
          .map((entry) => entry.label)
          .join(', ')}`,
      );
      return;
    }

    try {
      setIsStarting(true);
      setErrorText(null);
      setFeedback(null);

      const res = await fetch(`${API_URL}/imports/${analysis.importId}/start`, {
        method: 'POST',
        headers: {
          ...authHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          mappingOverrides,
          options: {
            importMode,
            stockMode: entity === 'inventory' ? stockMode : undefined,
          },
        }),
      });

      if (!res.ok) {
        const raw = await res.text();
        throw new Error(raw || `Failed to start import (${res.status})`);
      }

      setActiveImportId(analysis.importId);
      setFeedback('Import started. Live progress is shown below.');
      void fetchHistory();
    } catch (error: any) {
      setErrorText(error?.message || 'Failed to start import.');
    } finally {
      setIsStarting(false);
    }
  };

  const rollbackImport = async () => {
    if (!activeLog?.id) return;
    const shouldRollback = window.confirm(
      `Rollback import ${activeLog.id}? This reverts created/updated records from that batch.`,
    );
    if (!shouldRollback) return;

    try {
      setErrorText(null);
      const res = await fetch(`${API_URL}/imports/${activeLog.id}/rollback`, {
        method: 'POST',
        headers: authHeaders(),
      });
      if (!res.ok) {
        const raw = await res.text();
        throw new Error(raw || `Rollback failed (${res.status})`);
      }
      setFeedback(`Import ${activeLog.id} rolled back successfully.`);
      await fetchImportDetail(activeLog.id);
      void fetchHistory();
    } catch (error: any) {
      setErrorText(error?.message || 'Failed to rollback import.');
    }
  };

  if (!loadingCapabilities && !canUseImportCenter) {
    return (
      <ModuleLockedState
        moduleName="Advanced Import Center"
        reason="Requires Inventory Bulk Import or Contacts Bulk Import capability."
      />
    );
  }

  const inventoryDisabled = !loadingCapabilities && !canInventoryImport;
  const contactsDisabled = !loadingCapabilities && !canContactsImport;

  return (
    <div className="space-y-4 md:space-y-6">
      <GlassCard>
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-[var(--text-primary)]">
              Enterprise Import Center
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1">
              Analyze, map, validate, import in chunks, track progress, and rollback by batch.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={downloadTemplate} leftIcon={<Download size={16} />}>
              Download Template
            </Button>
            <Button
              variant="secondary"
              onClick={() => void fetchHistory()}
              leftIcon={<RefreshCw size={16} />}
              disabled={historyLoading}
            >
              Refresh Logs
            </Button>
          </div>
        </div>
      </GlassCard>

      <GlassCard>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)] mb-1">
              Entity
            </label>
            <select
              value={entity}
              onChange={(event) => setEntity(event.target.value as ImportEntity)}
              className="w-full rounded-md border border-[var(--card-border)] bg-[var(--bg-secondary)] px-3 py-2 text-sm"
            >
              <option value="inventory" disabled={inventoryDisabled}>
                Inventory {inventoryDisabled ? '(locked)' : ''}
              </option>
              <option value="customers" disabled={contactsDisabled}>
                Customers {contactsDisabled ? '(locked)' : ''}
              </option>
              <option value="suppliers" disabled={contactsDisabled}>
                Suppliers {contactsDisabled ? '(locked)' : ''}
              </option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)] mb-1">
              File
            </label>
            <input
              type="file"
              accept=".csv,.xlsx,.xls,.xml"
              onChange={onFileSelected}
              className="w-full rounded-md border border-[var(--card-border)] bg-[var(--bg-secondary)] px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-end">
            <Button
              variant="cosmos"
              onClick={analyzeImport}
              loading={isAnalyzing}
              leftIcon={<FileUp size={16} />}
              fullWidth
            >
              Analyze File
            </Button>
          </div>
        </div>
        {feedback && <p className="mt-3 text-sm text-emerald-600">{feedback}</p>}
        {errorText && <p className="mt-3 text-sm text-red-600 whitespace-pre-wrap">{errorText}</p>}
      </GlassCard>

      {analysis && (
        <GlassCard>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold">Mapping & Preview</h2>
            <div className="text-sm text-[var(--text-secondary)]">
              Rows: {analysis.previewSummary.totalRows} | Valid:{' '}
              {analysis.previewSummary.validRows} | Invalid: {analysis.previewSummary.invalidRows}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left text-[var(--text-secondary)] border-b border-[var(--card-border)]">
                  <th className="py-2 pr-3">Your Field</th>
                  <th className="py-2 pr-3">File Column</th>
                  <th className="py-2 pr-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {Object.values(analysis.mapping).map((suggestion) => {
                  const selectedColumn = mappingOverrides[suggestion.field] || '';
                  const needsRequired = suggestion.required && !selectedColumn;
                  const statusText = needsRequired
                    ? 'Required'
                    : selectedColumn
                    ? `Mapped (${suggestion.confidence}%)`
                    : 'Unmapped';

                  return (
                    <tr key={suggestion.field} className="border-b border-[var(--card-border)]">
                      <td className="py-2 pr-3">
                        {suggestion.label}{' '}
                        {suggestion.required ? (
                          <span className="text-red-600 text-xs">(required)</span>
                        ) : null}
                      </td>
                      <td className="py-2 pr-3">
                        <select
                          value={selectedColumn}
                          onChange={(event) =>
                            setMappingOverrides((prev) => ({
                              ...prev,
                              [suggestion.field]: event.target.value || null,
                            }))
                          }
                          className="w-full rounded border border-[var(--card-border)] bg-[var(--bg-secondary)] px-2 py-1"
                        >
                          <option value="">-- Unmapped --</option>
                          {analysis.headers.map((header) => (
                            <option key={`${suggestion.field}-${header}`} value={header}>
                              {header}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 pr-3">
                        <span
                          className={
                            needsRequired
                              ? 'text-red-600'
                              : selectedColumn
                              ? 'text-emerald-600'
                              : 'text-amber-600'
                          }
                        >
                          {statusText}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)] mb-1">
                Import Mode
              </label>
              <select
                value={importMode}
                onChange={(event) => setImportMode(event.target.value as ImportMode)}
                className="w-full rounded-md border border-[var(--card-border)] bg-[var(--bg-secondary)] px-3 py-2 text-sm"
              >
                <option value="MERGE">Merge (create/update)</option>
                <option value="CREATE_ONLY">Create only</option>
                <option value="UPDATE_ONLY">Update only</option>
              </select>
            </div>
            {entity === 'inventory' && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)] mb-1">
                  Stock Mode
                </label>
                <select
                  value={stockMode}
                  onChange={(event) => setStockMode(event.target.value as StockMode)}
                  className="w-full rounded-md border border-[var(--card-border)] bg-[var(--bg-secondary)] px-3 py-2 text-sm"
                >
                  <option value="SET">Set exact quantity</option>
                  <option value="INCREMENT">Increment quantity</option>
                </select>
              </div>
            )}
            <div className="flex items-end">
              <Button
                variant="cosmos"
                onClick={startImport}
                loading={isStarting}
                leftIcon={<Play size={16} />}
                fullWidth
              >
                Start Import
              </Button>
            </div>
          </div>
        </GlassCard>
      )}

      {activeLog && (
        <GlassCard>
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold">Import Progress</h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Batch: <span className="font-mono">{activeLog.id}</span> | Status:{' '}
                <span className="font-semibold">{activeLog.status}</span>
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                onClick={() => activeImportId && void fetchImportDetail(activeImportId)}
                leftIcon={<RefreshCw size={16} />}
              >
                Refresh
              </Button>
              {activeLog.status === 'COMPLETED' && !activeLog.rolledBackAt && (
                <Button
                  variant="danger"
                  onClick={rollbackImport}
                  leftIcon={<RotateCcw size={16} />}
                >
                  Rollback Import
                </Button>
              )}
            </div>
          </div>

          <div className="mt-3">
            <div className="h-3 rounded-full bg-[var(--bg-secondary)] overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${Math.max(0, Math.min(100, Number(activeLog.progress || 0)))}%` }}
              />
            </div>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Progress {activeLog.progress}% | Processed {activeLog.processedRows} /{' '}
              {activeLog.totalRows} | Success {activeLog.successRows} | Errors {activeLog.errorRows}
            </p>
          </div>

          {errors.length > 0 && (
            <div className="mt-4 overflow-x-auto">
              <h3 className="font-semibold mb-2">Error Rows</h3>
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="text-left border-b border-[var(--card-border)] text-[var(--text-secondary)]">
                    <th className="py-2 pr-3">Row</th>
                    <th className="py-2 pr-3">Code</th>
                    <th className="py-2 pr-3">Message</th>
                  </tr>
                </thead>
                <tbody>
                  {errors.slice(0, 25).map((row) => (
                    <tr key={`${row.rowNumber}-${row.errorCode}-${row.errorMessage}`} className="border-b border-[var(--card-border)]">
                      <td className="py-2 pr-3">{row.rowNumber}</td>
                      <td className="py-2 pr-3">{row.errorCode || '-'}</td>
                      <td className="py-2 pr-3">{row.errorMessage || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>
      )}

      <GlassCard>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-lg font-semibold">Recent Imports ({ENTITY_LABELS[entity]})</h2>
          {historyLoading && <span className="text-sm text-[var(--text-secondary)]">Loading...</span>}
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="text-left border-b border-[var(--card-border)] text-[var(--text-secondary)]">
                <th className="py-2 pr-3">Batch</th>
                <th className="py-2 pr-3">File</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Progress</th>
                <th className="py-2 pr-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {history.map((item) => (
                <tr key={item.id} className="border-b border-[var(--card-border)]">
                  <td className="py-2 pr-3 font-mono text-xs">{item.id.slice(0, 12)}...</td>
                  <td className="py-2 pr-3">{item.fileName}</td>
                  <td className="py-2 pr-3">{item.status}</td>
                  <td className="py-2 pr-3">
                    {item.progress}% ({item.processedRows}/{item.totalRows})
                  </td>
                  <td className="py-2 pr-3">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setActiveImportId(item.id);
                        setErrorText(null);
                        setFeedback(`Viewing import batch ${item.id}`);
                      }}
                    >
                      Open
                    </Button>
                  </td>
                </tr>
              ))}
              {history.length === 0 && !historyLoading && (
                <tr>
                  <td className="py-3 text-[var(--text-secondary)]" colSpan={5}>
                    No import logs found for this entity.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}
