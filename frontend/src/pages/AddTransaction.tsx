import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Transaction } from '../types/transaction';
import { transactionService } from '../services/transactionService';
import InputField from '../components/InputField';
import {
  getCategoriesForType,
  getCategoryMeta,
  parseServerDate,
  toDateInputValue,
  toTimeInputValue,
} from '../utils/format';
import { Alert, Card, buttonClass } from '../components/ui';

interface LocationState {
  transaction?: Transaction;
  mode?: 'add' | 'edit';
  initialType?: 'income' | 'expense';
  from?: string;
}

interface FieldErrors {
  amount?: string;
  category?: string;
  date?: string;
}

const formatDuration = (seconds: number): string => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const AddTransaction: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    transaction,
    mode = 'add',
    initialType,
    from,
  } = (location.state as LocationState) || {};

  const originPath = from || '/transactions';
  const existingParsedDate = transaction
    ? parseServerDate(transaction.createdAt || transaction.date)
    : null;

  const [formData, setFormData] = useState({
    type: (transaction?.type || initialType || 'expense') as 'income' | 'expense',
    amount: transaction?.amount?.toString() || '',
    category: transaction?.category || '',
    date: existingParsedDate
      ? toDateInputValue(existingParsedDate)
      : toDateInputValue(new Date()),
    time: existingParsedDate
      ? toTimeInputValue(existingParsedDate)
      : toTimeInputValue(new Date()),
    notes: transaction?.notes || '',
  });

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Voice memo state
  const [existingMemoFilename, setExistingMemoFilename] = useState<string | undefined>(
    transaction?.audio_memo_filename
  );
  const [existingMemoPreviewUrl, setExistingMemoPreviewUrl] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  const amountInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | null>(null);

  // Auto-focus amount input in add mode
  useEffect(() => {
    if (mode === 'add') {
      amountInputRef.current?.focus();
    }
  }, [mode]);

  // Clean up object URLs and recording timers on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  // Reset category when switching between income & expense if invalid
  useEffect(() => {
    const allowed = getCategoriesForType(formData.type);
    if (formData.category && !allowed.includes(formData.category)) {
      setFormData((prev) => ({ ...prev, category: '' }));
    }
  }, [formData.type, formData.category]);

  const availableCategories = getCategoriesForType(formData.type);

  const handleFieldChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name as keyof FieldErrors]) {
      setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    }
    if (formError) setFormError(null);
    if (bannerSuccess) setBannerSuccess(null);
  };

  const validateForm = (): boolean => {
    const nextErrors: FieldErrors = {};
    const parsedAmount = parseFloat(formData.amount);
    if (!formData.amount || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      nextErrors.amount = 'Enter an amount greater than 0';
    }
    if (!formData.category) {
      nextErrors.category = 'Choose a category';
    }
    if (!formData.date) {
      nextErrors.date = 'Choose a date';
    }
    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const saveTransaction = async (addAnother: boolean) => {
    if (!validateForm()) return;

    setIsSubmitting(true);
    setFormError(null);
    setBannerSuccess(null);

    try {
      const timePart = formData.time || '00:00';
      const localDateTime = new Date(`${formData.date}T${timePart}:00`);
      const isoTimestamp = Number.isNaN(localDateTime.getTime())
        ? new Date().toISOString()
        : localDateTime.toISOString();

      const payload = {
        amount: parseFloat(formData.amount),
        category: formData.category,
        notes: formData.notes.trim(),
        type: formData.type,
        date: isoTimestamp,
      };

      if (mode === 'add') {
        await transactionService.createTransactionWithAudio(
          payload,
          audioBlob || undefined
        );
      } else if (transaction) {
        await transactionService.updateTransactionWithAudio(
          transaction.id,
          payload,
          audioBlob || undefined
        );
      }

      if (addAnother && mode === 'add') {
        setFormData((prev) => ({
          ...prev,
          amount: '',
          notes: '',
          time: toTimeInputValue(new Date()),
        }));
        clearNewAudio();
        setBannerSuccess('Transaction saved — ready to log the next one.');
        amountInputRef.current?.focus();
      } else {
        navigate(originPath);
      }
    } catch (err: any) {
      console.error('Error saving transaction:', err);
      setFormError(
        err.response?.data?.error || 'Failed to save transaction. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveTransaction(false);
  };

  const handleDeleteTransaction = async () => {
    if (!transaction) return;
    setIsSubmitting(true);
    try {
      await transactionService.deleteTransaction(transaction.id);
      navigate(originPath);
    } catch (err) {
      console.error('Error deleting transaction:', err);
      setFormError('Failed to delete transaction. Please try again.');
      setIsSubmitting(false);
    }
  };

  // Voice memo handlers
  const startRecording = async () => {
    try {
      setFormError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      const chunks: Blob[] = [];
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start();
      setRecordingSeconds(0);
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      console.error('Error accessing microphone:', err);
      setFormError('Unable to access microphone. Please check browser permissions.');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const clearNewAudio = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioBlob(null);
    setAudioUrl(null);
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith('audio/')) {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      setAudioBlob(file);
      setAudioUrl(URL.createObjectURL(file));
    }
  };

  const loadExistingMemoPreview = async () => {
    if (!transaction) return;
    try {
      const url = await transactionService.getAudioMemo(transaction.id);
      setExistingMemoPreviewUrl(url);
    } catch (err) {
      console.error('Error loading existing audio memo:', err);
      setFormError('Could not load the attached voice memo.');
    }
  };

  const removeExistingMemo = async () => {
    if (!transaction) return;
    try {
      await transactionService.deleteAudioMemo(transaction.id);
      if (existingMemoPreviewUrl) URL.revokeObjectURL(existingMemoPreviewUrl);
      setExistingMemoPreviewUrl(null);
      setExistingMemoFilename(undefined);
    } catch (err) {
      console.error('Error deleting existing audio memo:', err);
      setFormError('Could not remove existing voice memo.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(originPath)}
            aria-label="Go back"
            className="p-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 hover:text-slate-950 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10 19l-7-7m0 0l7-7m-7 7h18"
              />
            </svg>
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-950">
              {mode === 'add' ? 'Add Transaction' : 'Edit Transaction'}
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              {mode === 'add'
                ? 'Log an expense or income in seconds'
                : 'Update details or remove this transaction'}
            </p>
          </div>
        </div>

        {mode === 'edit' && transaction && (
          <div>
            {confirmDelete ? (
              <div className="flex items-center gap-2 bg-rose-50 border border-rose-500/30 rounded-xl px-3 py-1.5">
                <span className="text-xs text-rose-700">Delete?</span>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleDeleteTransaction}
                  className="text-xs font-semibold text-rose-700 hover:text-slate-950"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="text-xs text-slate-600 hover:text-slate-800"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className={buttonClass('danger', 'sm')}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.8}
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                  />
                </svg>
                Delete
              </button>
            )}
          </div>
        )}
      </div>

      {bannerSuccess && (
        <Alert
          variant="success"
          message={bannerSuccess}
          onDismiss={() => setBannerSuccess(null)}
          className="mb-5"
        />
      )}

      {formError && (
        <Alert
          variant="error"
          message={formError}
          onDismiss={() => setFormError(null)}
          className="mb-5"
        />
      )}

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          {/* 1. Type selector */}
          <div>
            <label className="block mb-2 text-xs font-medium text-slate-700">
              Transaction type
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFormData((prev) => ({ ...prev, type: 'expense' }))}
                className={`p-3.5 rounded-xl border text-left transition-all flex items-center gap-3 ${
                  formData.type === 'expense'
                    ? 'border-rose-500/70 bg-rose-500/10 text-slate-950 shadow-sm'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-800'
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    formData.type === 'expense'
                      ? 'bg-rose-500/20 text-rose-700'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M17 13l-5 5m0 0l-5-5m5 5V6"
                    />
                  </svg>
                </span>
                <div>
                  <div className="text-sm font-semibold">Expense</div>
                  <div className="text-xs text-slate-600">Money spent</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setFormData((prev) => ({ ...prev, type: 'income' }))}
                className={`p-3.5 rounded-xl border text-left transition-all flex items-center gap-3 ${
                  formData.type === 'income'
                    ? 'border-emerald-500/70 bg-emerald-500/10 text-slate-950 shadow-sm'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-800'
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    formData.type === 'income'
                      ? 'bg-emerald-500/20 text-emerald-700'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M7 11l5-5m0 0l5 5m-5-5v12"
                    />
                  </svg>
                </span>
                <div>
                  <div className="text-sm font-semibold">Income</div>
                  <div className="text-xs text-slate-600">Money received</div>
                </div>
              </button>
            </div>
          </div>

          {/* 2. Amount */}
          <div>
            <label
              htmlFor="amount"
              className="block mb-1.5 text-xs font-medium text-slate-700"
            >
              Amount *
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-semibold text-slate-600">
                $
              </span>
              <input
                ref={amountInputRef}
                id="amount"
                name="amount"
                type="number"
                inputMode="decimal"
                value={formData.amount}
                onChange={handleFieldChange}
                placeholder="0.00"
                step="0.01"
                min="0"
                className={`w-full pl-10 pr-4 py-3.5 text-2xl font-bold tabular-nums bg-white border ${
                  fieldErrors.amount
                    ? 'border-rose-500/70 focus:ring-rose-500/50'
                    : 'border-slate-200 focus:ring-indigo-500/60 focus:border-indigo-500'
                } rounded-xl text-slate-950 placeholder-slate-500 focus:outline-none focus:ring-2 transition-all`}
              />
            </div>
            {fieldErrors.amount && (
              <p className="mt-1 text-xs text-rose-700">{fieldErrors.amount}</p>
            )}
          </div>

          {/* 3. Category chips */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-slate-700">Category *</label>
              {fieldErrors.category && (
                <span className="text-xs text-rose-700">{fieldErrors.category}</span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {availableCategories.map((cat) => {
                const meta = getCategoryMeta(cat);
                const selected = formData.category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setFormData((prev) => ({ ...prev, category: cat }));
                      if (fieldErrors.category) {
                        setFieldErrors((prev) => ({ ...prev, category: undefined }));
                      }
                    }}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left text-xs sm:text-sm font-medium transition-all ${
                      selected
                        ? 'bg-indigo-600/20 border-indigo-500 text-slate-950 shadow-sm'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <span className="text-base flex-shrink-0">{meta.icon}</span>
                    <span className="truncate">{meta.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Date and Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <InputField
              type="date"
              name="date"
              label="Date *"
              value={formData.date}
              onChange={handleFieldChange}
              error={fieldErrors.date}
              required
            />
            <InputField
              type="time"
              name="time"
              label="Time"
              value={formData.time}
              onChange={handleFieldChange}
            />
          </div>

          {/* 5. Note */}
          <div>
            <label
              htmlFor="notes"
              className="block mb-1.5 text-xs font-medium text-slate-700"
            >
              Note <span className="text-slate-500">(optional)</span>
            </label>
            <textarea
              id="notes"
              name="notes"
              rows={3}
              value={formData.notes}
              onChange={handleFieldChange}
              placeholder="What was this for?"
              className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500 transition-all resize-none"
            />
          </div>

          {/* 6. Voice Memo */}
          <div>
            <label className="block mb-1.5 text-xs font-medium text-slate-700">
              Voice memo <span className="text-slate-500">(optional)</span>
            </label>

            <div className="rounded-xl p-4 bg-white border border-slate-200 space-y-3">
              {existingMemoFilename && !audioUrl && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
                  <div className="text-xs text-slate-700">
                    🎙️ Existing voice memo attached.{' '}
                    <span className="text-slate-500">
                      Recording or uploading a new one will replace it.
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {!existingMemoPreviewUrl && (
                      <button
                        type="button"
                        onClick={loadExistingMemoPreview}
                        className={buttonClass('secondary', 'sm')}
                      >
                        Listen
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={removeExistingMemo}
                      className={buttonClass('danger', 'sm')}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              )}

              {existingMemoPreviewUrl && !audioUrl && (
                <audio controls src={existingMemoPreviewUrl} className="w-full h-9" />
              )}

              {!audioUrl ? (
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={isRecording ? stopRecording : startRecording}
                    className={
                      isRecording
                        ? buttonClass('danger', 'sm', '!bg-rose-600 !text-white')
                        : buttonClass('secondary', 'sm')
                    }
                  >
                    {isRecording ? (
                      <>
                        <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                        Stop ({formatDuration(recordingSeconds)})
                      </>
                    ) : (
                      <>
                        <svg className="w-4 h-4 text-indigo-700" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z" />
                        </svg>
                        Record memo
                      </>
                    )}
                  </button>

                  {!isRecording && (
                    <label className={`${buttonClass('outline', 'sm')} cursor-pointer`}>
                      <svg
                        className="w-4 h-4 text-slate-600"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.8}
                          d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                        />
                      </svg>
                      Upload audio
                      <input
                        type="file"
                        accept="audio/*"
                        onChange={handleAudioUpload}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-emerald-700">
                      ✓ Voice memo ready to save
                    </span>
                    <button
                      type="button"
                      onClick={clearNewAudio}
                      className="text-xs text-rose-700 hover:text-rose-700 font-medium"
                    >
                      Remove
                    </button>
                  </div>
                  <audio controls src={audioUrl} className="w-full h-9" />
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => navigate(originPath)}
              disabled={isSubmitting}
              className={buttonClass('ghost', 'md')}
            >
              Cancel
            </button>

            {mode === 'add' && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => saveTransaction(true)}
                className={buttonClass('secondary', 'md')}
              >
                Save &amp; add another
              </button>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className={buttonClass('primary', 'md')}
            >
              {isSubmitting ? (
                <>
                  <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  Saving...
                </>
              ) : mode === 'add' ? (
                'Save transaction'
              ) : (
                'Save changes'
              )}
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export default AddTransaction;
