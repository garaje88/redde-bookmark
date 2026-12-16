import { useState } from 'react';
import type { Bookmark, Collection } from '../types';
import { safeHref } from '../utils/url';

interface BookmarkCardProps {
  bookmark: Bookmark;
  collection?: Collection;
  onDelete?: (id: string) => void;
  onPin?: (id: string) => void;
  onEdit?: (bookmark: Bookmark) => void;
}

const DEFAULT_COLOR = '#1E9BEF';

export default function BookmarkCard({ bookmark, collection, onDelete, onPin, onEdit }: BookmarkCardProps) {
  const { id, url, title, faviconUrl, screenshotUrl, tags, pinned, createdAt } = bookmark;
  const [isScreenshotBroken, setIsScreenshotBroken] = useState(false);
  const [copied, setCopied] = useState(false);
  const color = collection?.color || DEFAULT_COLOR;

  const formatDate = (timestamp: any) => {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return new Intl.DateTimeFormat('es', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
  };

  const getDomain = () => {
    try {
      return new URL(url).hostname.replace('www.', '');
    } catch {
      return '';
    }
  };

  const getScreenshot = () => {
    if (isScreenshotBroken) return null;
    if (screenshotUrl) return screenshotUrl;
    // Usar el servicio de screenshot como fallback
    if (url) {
      try {
        new URL(url);
        return `https://image.thum.io/get/width/800/crop/600/${encodeURIComponent(url)}`;
      } catch {
        return null;
      }
    }
    return null;
  };

  const domain = getDomain();
  const screenshot = getScreenshot();
  const initial = (domain.replace(/^(docs|developer|blog|app)\./, '').charAt(0) || '?').toUpperCase();

  // Miniatura sin imagen: tono de la colección mezclado con la superficie del tema
  const tintStyle = {
    background: `color-mix(in srgb, ${color} 16%, rgb(var(--c-surface)))`,
    color: `color-mix(in srgb, ${color} 62%, rgb(var(--c-ink)))`
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // El portapapeles puede no estar disponible (contexto no seguro)
    }
  };

  const actionClass = 'w-9 h-9 grid place-items-center rounded-lg text-muted hover:text-ink hover:bg-raised transition-colors';

  return (
    <article className="group flex flex-col bg-surface rounded-[14px] overflow-hidden border border-line hover:border-line-strong transition-colors">
      {/* Miniatura */}
      <a
        href={safeHref(url)}
        target="_blank"
        rel="noopener noreferrer"
        className="relative block aspect-video overflow-hidden"
        style={screenshot ? undefined : tintStyle}
      >
        {screenshot ? (
          <img
            src={screenshot}
            alt=""
            className="w-full h-full object-cover"
            loading="lazy"
            onError={() => setIsScreenshotBroken(true)}
          />
        ) : (
          <div className="absolute inset-0 flex items-end gap-3 p-4">
            <span className="w-11 h-11 rounded-[10px] bg-surface grid place-items-center font-display text-xl font-semibold" style={{ color: tintStyle.color }}>
              {initial}
            </span>
            <span className="font-mono text-[13px] font-medium opacity-90 truncate">{domain}</span>
          </div>
        )}

        <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
          {collection ? (
            <span className="inline-flex items-center gap-1.5 min-h-[24px] px-2 rounded-md bg-surface text-ink text-xs font-medium max-w-[75%]">
              <span className="w-1.5 h-1.5 rounded-[2px] flex-shrink-0" style={{ backgroundColor: color }} />
              <span className="truncate">{collection.name}</span>
            </span>
          ) : <span />}
          {pinned && (
            <span className="w-7 h-7 grid place-items-center rounded-md bg-surface text-accent" role="img" aria-label="Fijado">
              <svg aria-hidden="true" className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M6 3h12v18l-6-4-6 4z" /></svg>
            </span>
          )}
        </div>
      </a>

      {/* Contenido */}
      <div className="px-4 pt-3.5 pb-1.5 flex flex-col gap-2">
        <a href={safeHref(url)} target="_blank" rel="noopener noreferrer" className="flex items-start gap-2">
          {faviconUrl && (
            <img
              src={faviconUrl}
              alt=""
              className="w-4 h-4 mt-[3px] flex-shrink-0"
              onError={(e) => { e.currentTarget.style.display = 'none'; }}
            />
          )}
          <h3 className="text-[15px] font-semibold leading-snug line-clamp-2">{title || url}</h3>
        </a>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs text-muted">
          {screenshot && <span className="truncate max-w-full">{domain}</span>}
          {tags?.slice(0, 3).map(tag => <span key={tag}>#{tag}</span>)}
        </div>
      </div>

      {/* Pie con acciones */}
      <div className="mt-auto pl-4 pr-2 pb-2 pt-1 flex items-center justify-between gap-2">
        <span className="text-xs text-muted whitespace-nowrap">{formatDate(createdAt)}</span>
        <div className="flex items-center">
          <button type="button" onClick={() => onEdit?.(bookmark)} className={actionClass} aria-label="Editar" title="Editar">
            <svg aria-hidden="true" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z" /></svg>
          </button>
          <button
            type="button"
            onClick={() => onPin?.(id)}
            className={actionClass}
            aria-label={pinned ? 'Quitar de fijados' : 'Fijar'}
            aria-pressed={!!pinned}
            title={pinned ? 'Quitar de fijados' : 'Fijar'}
          >
            <svg aria-hidden="true" className={`w-4 h-4 ${pinned ? 'text-accent' : ''}`} fill={pinned ? 'currentColor' : 'none'} viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round"><path d="M6 3h12v18l-6-4-6 4z" /></svg>
          </button>
          <button type="button" onClick={copyLink} className={actionClass} aria-label={copied ? 'Enlace copiado' : 'Copiar enlace'} title={copied ? 'Copiado' : 'Copiar enlace'}>
            {copied ? (
              <svg aria-hidden="true" className="w-4 h-4 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5 9-10" /></svg>
            ) : (
              <svg aria-hidden="true" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round"><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></svg>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              if (confirm('¿Eliminar este enlace?')) {
                onDelete?.(id);
              }
            }}
            className="w-9 h-9 grid place-items-center rounded-lg text-muted hover:text-danger hover:bg-danger/10 transition-colors"
            aria-label="Eliminar"
            title="Eliminar"
          >
            <svg aria-hidden="true" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3" /></svg>
          </button>
        </div>
      </div>
    </article>
  );
}
