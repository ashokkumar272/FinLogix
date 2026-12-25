import React, { useEffect, useRef, useState } from 'react';
import { Transaction } from '../types/transaction';
import { transactionService } from '../services/transactionService';
import {
  formatSignedAmount,
  formatTime,
  getCategoryMeta,
  parseServerDate,
} from '../utils/format';

interface TransactionItemProps {
  transaction: Transaction;
  onEdit: (transaction: Transaction) => void;
  onDelete?: (id: string) => void;
  compact?: boolean;
}

const TransactionItem: React.FC<TransactionItemProps> = ({
  transaction,
  onEdit,
  onDelete,
  compact = false,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const meta = getCategoryMeta(transaction.category);
  const createdDate = parseServerDate(transaction.createdAt || transaction.date);
  const timeLabel = formatTime(createdDate);

  const toggleAudio = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      if (isPlaying && audioRef.current) {
        audioRef.current.pause();
        setIsPlaying(false);
        return;
      }
      if (!audioUrl) {
        const url = await transactionService.getAudioMemo(transaction.id);
        setAudioUrl(url);
        setTimeout(() => {
          if (audioRef.current) {
            audioRef.current.play();
            setIsPlaying(true);
          }
        }, 60);
      } else if (audioRef.current) {
        audioRef.current.play();
        setIsPlaying(true);
      }
    } catch (err) {
      console.error('Error playing audio:', err);
    }
  };

  const handleEditClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onEdit(transaction);
  };

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onDelete) return;
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    setConfirmingDelete(false);
    onDelete(transaction.id);
  };

  const cancelDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    setConfirmingDelete(false);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onEdit(transaction)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onEdit(transaction);
        }
      }}
      className={`group flex items-center justify-between gap-3 ${
        compact ? 'px-3 py-2.5' : 'px-4 py-3.5'
      } rounded-xl bg-white hover:bg-slate-100 border border-slate-200 hover:border-slate-300 transition-all cursor-pointer`}
    >
      {/* Left: Category icon + label + note */}
      <div className="flex items-center gap-3.5 min-w-0 flex-1">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center text-lg flex-shrink-0 border border-slate-200"
          style={{ backgroundColor: `${meta.color}18` }}
          aria-hidden="true"
        >
          {meta.icon}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium text-slate-900 truncate">{meta.label}</p>
            {transaction.audio_memo_filename && (
              <span
                className="inline-flex items-center gap-1 text-[11px] text-indigo-700 bg-indigo-500/10 border border-indigo-500/20 px-1.5 py-0.5 rounded-md"
                title="Voice memo attached"
              >
                🎙️
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600 mt-0.5">
            {transaction.notes ? (
              <>
                <span className="truncate max-w-[220px] sm:max-w-xs text-slate-600">
                  {transaction.notes}
                </span>
                <span className="text-slate-500">•</span>
              </>
            ) : null}
            <span className="flex-shrink-0 text-slate-500">{timeLabel}</span>
          </div>
        </div>
      </div>

      {/* Right: Amount + subtle actions */}
      <div className="flex items-center gap-3 flex-shrink-0">
        <span
          className={`text-sm sm:text-base font-semibold tabular-nums ${
            transaction.type === 'income' ? 'text-emerald-700' : 'text-rose-700'
          }`}
        >
          {formatSignedAmount(transaction.amount, transaction.type)}
        </span>

        {!compact && (
          <div className="flex items-center gap-1">
            {transaction.audio_memo_filename && (
              <button
                type="button"
                onClick={toggleAudio}
                title={isPlaying ? 'Pause voice memo' : 'Play voice memo'}
                className={`p-1.5 rounded-lg transition-colors ${
                  isPlaying
                    ? 'text-emerald-700 bg-emerald-500/15'
                    : 'text-slate-500 hover:text-emerald-700 hover:bg-emerald-500/10'
                }`}
              >
                {isPlaying ? (
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                )}
              </button>
            )}

            {confirmingDelete ? (
              <div className="flex items-center gap-1 bg-rose-50 border border-rose-500/40 rounded-lg px-1.5 py-0.5">
                <button
                  type="button"
                  onClick={handleDeleteClick}
                  className="text-xs font-medium text-rose-700 hover:text-slate-950 px-1.5 py-0.5"
                >
                  Delete
                </button>
                <button
                  type="button"
                  onClick={cancelDelete}
                  className="text-xs text-slate-600 hover:text-slate-800 px-1 py-0.5"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleEditClick}
                  title="Edit transaction"
                  className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-700 hover:bg-indigo-500/10 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.8}
                      d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                    />
                  </svg>
                </button>
                {onDelete && (
                  <button
                    type="button"
                    onClick={handleDeleteClick}
                    title="Delete transaction"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-500/10 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.8}
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                      />
                    </svg>
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          onEnded={() => setIsPlaying(false)}
          onPause={() => setIsPlaying(false)}
          className="hidden"
        />
      )}
    </div>
  );
};

export default TransactionItem;
