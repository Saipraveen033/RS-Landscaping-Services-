import React, { useRef, useState } from 'react';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { ImagePlus, Link as LinkIcon, Loader2, Trash2, UploadCloud } from 'lucide-react';
import { storage } from '../lib/firebase';
import { STUDIO_IMAGE_LIBRARY } from '../types/crm';
import { cn, compressImageFile, isSafeUrl } from '../lib/utils';
import { MediaImage } from './MediaImage';
import { useToast } from './Toast';

interface ImageUploaderProps {
  folder: 'plants' | 'products' | 'services' | 'projects' | 'banners' | 'booking_photos';
  images: string[];
  onChange: (next: string[]) => void;
  maxImages?: number;
  label?: string;
}

export function ImageUploader({
  folder,
  images,
  onChange,
  maxImages = 6,
  label = 'Images',
}: ImageUploaderProps) {
  const { notify } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [showLibrary, setShowLibrary] = useState(false);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const remaining = maxImages - images.length;
    if (remaining <= 0) {
      notify(`Maximum ${maxImages} images allowed.`, 'info');
      return;
    }

    const files = Array.from(fileList).slice(0, remaining);
    setUploading(true);
    const uploadedUrls: string[] = [];

    try {
      for (const file of files) {
        const compressed = await compressImageFile(file);
        try {
          const storageRef = ref(storage, `${folder}/${compressed.fileName}`);
          await uploadBytes(storageRef, compressed.blob, { contentType: 'image/webp' });
          const downloadUrl = await getDownloadURL(storageRef);
          uploadedUrls.push(downloadUrl);
          notify(
            `Uploaded ${compressed.fileName} (compressed ${compressed.originalSizeKb}KB → ${compressed.compressedSizeKb}KB)`,
            'success'
          );
        } catch (storageErr) {
          console.error('Storage upload error:', storageErr);
          notify(
            'Cloud storage rules are not active for direct upload yet. Paste a hosted image URL or select from the Studio Library below.',
            'error'
          );
        } finally {
          URL.revokeObjectURL(compressed.previewUrl);
        }
      }
      if (uploadedUrls.length > 0) {
        onChange([...images, ...uploadedUrls].slice(0, maxImages));
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to process image.', 'error');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const addUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!isSafeUrl(trimmed)) {
      notify('Enter a valid http:// or https:// image URL.', 'error');
      return;
    }
    if (images.length >= maxImages) {
      notify(`Maximum ${maxImages} images allowed.`, 'info');
      return;
    }
    onChange([...images, trimmed]);
    setUrlInput('');
  };

  const removeAt = (idx: number) => {
    onChange(images.filter((_, i) => i !== idx));
  };

  const replaceAt = (idx: number, newUrl: string) => {
    onChange(images.map((u, i) => (i === idx ? newUrl : u)));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-[#142019]">
          {label} <span className="text-xs font-normal text-[#5A6B60] tabular-nums">({images.length}/{maxImages})</span>
        </span>
        <button
          type="button"
          onClick={() => setShowLibrary((v) => !v)}
          className="text-xs font-medium text-[#143A28] hover:underline cursor-pointer whitespace-nowrap"
        >
          {showLibrary ? 'Hide Studio Library' : 'Pick from Studio Library'}
        </button>
      </div>

      {/* Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={cn(
          'border border-dashed rounded-lg p-5 text-center transition-colors',
          dragging ? 'border-[#143A28] bg-[#E7F0EA]/60' : 'border-[#C2D1C6] bg-[#F8FAF8]'
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple={maxImages > 1}
          onChange={(e) => void handleFiles(e.target.files)}
          className="hidden"
        />
        <div className="flex flex-col items-center gap-2">
          {uploading ? (
            <Loader2 className="w-6 h-6 text-[#143A28] animate-spin" />
          ) : (
            <UploadCloud className="w-6 h-6 text-[#143A28]" />
          )}
          <div className="text-sm text-[#142019]">
            Drag and drop images here, or{' '}
            <button
              type="button"
              disabled={uploading || images.length >= maxImages}
              onClick={() => fileInputRef.current?.click()}
              className="font-semibold text-[#143A28] hover:underline cursor-pointer disabled:opacity-50"
            >
              browse files
            </button>
          </div>
          <p className="text-xs text-[#5A6B60]">
            Auto-compressed to WebP (max 1400px) · Mobile camera uploads supported
          </p>
        </div>
      </div>

      {/* Paste external image URL */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <LinkIcon className="w-4 h-4 text-[#5A6B60] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addUrl();
              }
            }}
            placeholder="Or paste hosted image URL (https://...)"
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
          />
        </div>
        <button
          type="button"
          onClick={addUrl}
          className="px-4 py-2 text-sm font-medium rounded-lg border border-[#D8E2DB] bg-white text-[#142019] hover:bg-[#F2F7F3] transition-colors cursor-pointer whitespace-nowrap"
        >
          Add URL
        </button>
      </div>

      {/* Studio Library Quick Picker */}
      {showLibrary && (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 p-3 rounded-lg bg-[#F2F7F3] border border-[#D8E2DB]">
          {STUDIO_IMAGE_LIBRARY.map((item) => (
            <button
              key={item.url}
              type="button"
              onClick={() => {
                if (images.length >= maxImages && maxImages === 1) {
                  replaceAt(0, item.url);
                } else if (images.length < maxImages) {
                  onChange([...images, item.url]);
                } else {
                  notify(`Remove an image first (max ${maxImages}).`, 'info');
                }
              }}
              className="group relative aspect-square rounded-md overflow-hidden border border-transparent hover:border-[#143A28] cursor-pointer text-left"
              title={item.label}
            >
              <MediaImage src={item.url} alt={item.label} className="w-full h-full" />
              <div className="absolute inset-x-0 bottom-0 bg-black/60 text-white text-[10px] px-1.5 py-0.5 truncate">
                {item.label}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Previews */}
      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {images.map((url, idx) => (
            <div key={`${url}-${idx}`} className="group relative aspect-[4/3] rounded-lg overflow-hidden border border-[#D8E2DB] bg-white">
              <MediaImage src={url} alt={`${label} ${idx + 1}`} className="w-full h-full" />
              <div className="absolute top-1.5 right-1.5 flex gap-1">
                <button
                  type="button"
                  onClick={() => removeAt(idx)}
                  aria-label="Remove image"
                  className="p-1.5 rounded-md bg-white/90 text-red-700 hover:bg-red-50 border border-[#D8E2DB] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              {idx === 0 && (
                <div className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded bg-[#143A28]/85 text-white text-[10px] font-medium flex items-center gap-1">
                  <ImagePlus className="w-3 h-3" /> Primary
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
