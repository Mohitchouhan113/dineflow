import React, { useRef, useState } from 'react';
import { Upload, X, Loader2, ImageIcon } from 'lucide-react';
import {
  ACCEPTED_IMAGE_TYPES,
  MAX_SOURCE_IMAGE_BYTES,
  compressImage,
  formatFileSize,
} from '../../utils/imageCompress';

/**
 * Drag-and-drop / file-picker image field.
 *
 * The picked file is compressed in the browser (max 800px, quality 0.8) before
 * it reaches the parent, and a thumbnail is shown straight away.
 *
 * Props:
 *  - previewUrl: current image to show (existing URL or local object URL)
 *  - onFileSelected(file, previewUrl): compressed File + local preview URL
 *  - onRemove(): clears the current image
 *  - disabled, error, hint
 */
export default function ImageUploader({
  previewUrl,
  onFileSelected,
  onRemove,
  disabled = false,
  error = '',
  hint = 'JPG, PNG or WEBP — resized to 800px automatically',
}) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [localError, setLocalError] = useState('');
  const [fileMeta, setFileMeta] = useState(null);

  const message = error || localError;

  const processFile = async (file) => {
    if (!file || disabled || isProcessing) return;

    setLocalError('');

    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      setLocalError('Only JPG, PNG or WEBP images are allowed');
      return;
    }

    if (file.size > MAX_SOURCE_IMAGE_BYTES) {
      setLocalError('Image must be smaller than 10MB');
      return;
    }

    try {
      setIsProcessing(true);
      const compressed = await compressImage(file, { maxWidth: 800, quality: 0.8 });
      const preview = URL.createObjectURL(compressed);
      setFileMeta({
        name: compressed.name,
        size: compressed.size,
        originalSize: file.size,
      });
      onFileSelected?.(compressed, preview);
    } catch (err) {
      setLocalError(err?.message || 'Could not process that image');
    } finally {
      setIsProcessing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleInputChange = (e) => processFile(e.target.files?.[0]);

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    processFile(e.dataTransfer?.files?.[0]);
  };

  const handleRemove = () => {
    setFileMeta(null);
    setLocalError('');
    if (inputRef.current) inputRef.current.value = '';
    onRemove?.();
  };

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleInputChange}
        className="hidden"
        disabled={disabled || isProcessing}
      />

      {previewUrl ? (
        <div className="space-y-2">
          <div className="relative h-44 w-full overflow-hidden rounded-xl border border-border bg-surface-elevated">
            <img
              src={previewUrl}
              alt="Selected preview"
              className="h-full w-full object-cover"
            />

            {isProcessing && (
              <div className="absolute inset-0 flex items-center justify-center bg-gray-900/40 text-white">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            )}

            <button
              type="button"
              onClick={handleRemove}
              disabled={disabled || isProcessing}
              className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-gray-900/50 px-2.5 py-1.5 text-[11px] font-semibold text-white backdrop-blur-sm transition-colors hover:bg-gray-900/70 disabled:opacity-60"
              aria-label="Remove image"
            >
              <X className="h-3.5 w-3.5" />
              Remove
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11.5px] text-text-muted">
              {fileMeta
                ? `${fileMeta.name} · ${formatFileSize(fileMeta.size)} (from ${formatFileSize(
                    fileMeta.originalSize
                  )})`
                : 'Current image'}
            </p>

            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={disabled || isProcessing}
              className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-primary transition-colors hover:text-primary-hover disabled:opacity-60"
            >
              <Upload className="h-3 w-3" />
              Change image
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          disabled={disabled || isProcessing}
          className={`flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-all disabled:opacity-60 ${
            isDragging
              ? 'border-primary bg-primary/10'
              : 'border-border bg-surface hover:border-primary/50 hover:bg-primary/5'
          }`}
        >
          {isProcessing ? (
            <>
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <span className="text-sm font-medium text-text-primary">
                Optimising image…
              </span>
            </>
          ) : (
            <>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-soft text-primary">
                <Upload className="h-5 w-5" />
              </div>
              <span className="text-sm font-semibold text-text-primary">
                📁 Upload Image from Device
              </span>
              <span className="text-[11.5px] text-text-muted">
                Drag &amp; drop here, or click to browse
              </span>
              <span className="text-[11px] text-text-muted">{hint}</span>
            </>
          )}
        </button>
      )}

      {message && (
        <p className="text-[11.5px] font-medium text-danger">{message}</p>
      )}

      {!previewUrl && !message && (
        <p className="flex items-center gap-1.5 text-[11px] text-text-muted">
          <ImageIcon className="h-3 w-3" />
          Optional — a default picture is used when no image is set.
        </p>
      )}
    </div>
  );
}
