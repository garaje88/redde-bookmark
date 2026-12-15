import { useState, useEffect } from 'react';
import type { Collection, Bookmark } from '../types';

interface EditLinkModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    url: string;
    name: string;
    description: string;
    collectionId: string;
    tags: string[];
  }) => Promise<void>;
  bookmark: Bookmark | null;
  collections: Collection[];
  existingTags: string[];
}

export default function EditLinkModal({
  isOpen,
  onClose,
  onSubmit,
  bookmark,
  collections,
  existingTags
}: EditLinkModalProps) {
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [collectionId, setCollectionId] = useState('inbox');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [showTagDropdown, setShowTagDropdown] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Initialize form with bookmark data
  useEffect(() => {
    if (isOpen && bookmark) {
      setUrl(bookmark.url || '');
      setName(bookmark.title || '');
      setDescription(bookmark.description || '');
      setCollectionId(bookmark.collectionId || 'inbox');
      setSelectedTags(bookmark.tags || []);
      setTagInput('');
    }
  }, [isOpen, bookmark]);

  if (!isOpen || !bookmark) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url) return;

    setIsSubmitting(true);
    try {
      await onSubmit({
        url,
        name: name || url,
        description,
        collectionId,
        tags: selectedTags
      });
      onClose();
    } catch (error) {
      console.error('Error updating bookmark:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const addTag = (tag: string) => {
    const trimmedTag = tag.trim().toLowerCase();
    if (trimmedTag && !selectedTags.includes(trimmedTag)) {
      setSelectedTags([...selectedTags, trimmedTag]);
    }
    setTagInput('');
    setShowTagDropdown(false);
  };

  const removeTag = (tagToRemove: string) => {
    setSelectedTags(selectedTags.filter(t => t !== tagToRemove));
  };

  const filteredTags = existingTags.filter(tag =>
    tag.toLowerCase().includes(tagInput.toLowerCase()) &&
    !selectedTags.includes(tag)
  );

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
        onClick={onClose}
        style={{ animation: 'fadeIn 0.2s ease-out' }}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div
          className="bg-surface rounded-lg border border-line w-full max-w-2xl shadow-2xl max-h-[90vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
          style={{ animation: 'slideUp 0.3s ease-out' }}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-5 border-b border-line sticky top-0 bg-surface z-10">
            <h2 className="text-lg font-semibold text-ink">Edit Link</h2>
            <button
              onClick={onClose}
              className="p-1 text-muted hover:text-ink-2 transition-colors rounded hover:bg-raised"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            {/* URL */}
            <div>
              <label className="block text-sm font-medium text-muted mb-1.5">
                URL *
              </label>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com"
                className="w-full px-3 py-2 bg-surface border border-line rounded-md text-ink placeholder-muted focus:outline-none focus:border-signal focus:ring-1 focus:ring-signal transition-colors"
                required
                autoFocus
              />
            </div>

            {/* Name */}
            <div>
              <label className="block text-sm font-medium text-muted mb-1.5">
                Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Bookmark name"
                className="w-full px-3 py-2 bg-surface border border-line rounded-md text-ink placeholder-muted focus:outline-none focus:border-signal focus:ring-1 focus:ring-signal transition-colors"
              />
            </div>

            {/* Collection */}
            <div>
              <label className="block text-sm font-medium text-muted mb-1.5">
                Collection
              </label>
              <select
                value={collectionId}
                onChange={(e) => setCollectionId(e.target.value)}
                className="w-full px-3 py-2 bg-surface border border-line rounded-md text-ink focus:outline-none focus:border-signal focus:ring-1 focus:ring-signal transition-colors"
              >
                <option value="inbox">Inbox</option>
                {collections.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Tags */}
            <div>
              <label className="block text-sm font-medium text-muted mb-1.5">
                Tags
              </label>

              {/* Selected Tags */}
              {selectedTags.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-2">
                  {selectedTags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-2 py-1 bg-accent/20 text-accent-ink text-sm rounded-md border border-accent/30"
                    >
                      #{tag}
                      <button
                        type="button"
                        onClick={() => removeTag(tag)}
                        className="hover:text-accent-ink"
                      >
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {/* Tag Input */}
              <div className="relative">
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => {
                    setTagInput(e.target.value);
                    setShowTagDropdown(e.target.value.length > 0);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (tagInput.trim()) {
                        addTag(tagInput);
                      }
                    }
                  }}
                  placeholder="Add tags..."
                  className="w-full px-3 py-2 bg-surface border border-line rounded-md text-ink placeholder-muted focus:outline-none focus:border-signal focus:ring-1 focus:ring-signal transition-colors"
                />

                {/* Tag Dropdown */}
                {showTagDropdown && filteredTags.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-surface border border-line rounded-md shadow-lg max-h-40 overflow-y-auto z-20">
                    {filteredTags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => addTag(tag)}
                        className="w-full px-3 py-2 text-left text-sm text-ink-2 hover:bg-raised transition-colors"
                      >
                        #{tag}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-muted mb-1.5">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional description..."
                rows={3}
                className="w-full px-3 py-2 bg-surface border border-line rounded-md text-ink placeholder-muted focus:outline-none focus:border-signal focus:ring-1 focus:ring-signal resize-none transition-colors"
              />
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="flex-1 px-4 py-2.5 bg-raised hover:bg-line text-ink-2 font-medium rounded-md transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!url.trim() || isSubmitting}
                className="flex-1 px-4 py-2.5 bg-accent hover:bg-accent-hover text-on-accent font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(20px) scale(0.95);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>
    </>
  );
}
