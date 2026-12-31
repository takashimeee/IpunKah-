import { useEffect, useId } from 'react';
import { CATEGORIES, type CategoryId } from '../lib/categories.ts';
import { CategoryIcon, CheckIcon, CloseIcon } from './Icons.tsx';

type AddCategoryModalProps = {
  selected: readonly CategoryId[];
  onPick: (id: CategoryId) => void;
  onClose: () => void;
};

export function AddCategoryModal({
  selected,
  onPick,
  onClose,
}: AddCategoryModalProps) {
  const headingId = useId();
  const pickedSet = new Set(selected);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className="modal-backdrop animate-panel"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-dialog modal-dialog-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
      >
        <div className="modal-header">
          <div>
            <h2 id={headingId} className="modal-title">
              Add category
            </h2>
            <p className="card-subtitle">
              Pick an expense category to track today. Your picks carry over tomorrow.
            </p>
          </div>
          <button
            type="button"
            className="icon-btn animate-interactive"
            aria-label="Close"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="category-picker-grid" role="list">
          {CATEGORIES.map((cat) => {
            const isAdded = pickedSet.has(cat.id);
            return (
              <button
                key={cat.id}
                type="button"
                role="listitem"
                disabled={isAdded}
                className={`category-picker-btn animate-interactive${isAdded ? ' is-added' : ''}`}
                onClick={() => {
                  onPick(cat.id);
                  onClose();
                }}
              >
                <span
                  className="category-picker-icon"
                  style={{ backgroundColor: cat.softColor, color: cat.color }}
                  aria-hidden="true"
                >
                  <CategoryIcon id={cat.id} />
                </span>
                <span className="category-picker-copy">
                  <strong>{cat.label}</strong>
                  <span>{isAdded ? 'Added' : cat.hint}</span>
                </span>
                {isAdded ? (
                  <span className="category-picker-check" aria-hidden="true">
                    <CheckIcon />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-ghost animate-interactive"
            onClick={onClose}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
