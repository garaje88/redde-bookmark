import { useState } from 'react';
import type { ReactElement } from 'react';
import type { Collection } from '../types';

type SidebarView = 'home' | 'links' | 'pinned' | 'collection' | 'collections' | 'stats';

interface SidebarProps {
  collections: Collection[];
  tags: { name: string; count: number }[];
  collectionCounts?: Record<string, number>;
  totalLinks?: number;
  pinnedCount?: number;
  activeView?: SidebarView;
  activeCollection?: string;
  activeTag?: string;
  onCollectionClick: (id: string) => void;
  onTagClick: (tag: string) => void;
  onHomeClick: () => void;
  onLinksClick: () => void;
  onPinnedClick: () => void;
  onManageCollectionsClick: () => void;
  onStatsClick: () => void;
}

export default function Sidebar({
  collections,
  tags,
  collectionCounts = {},
  totalLinks,
  pinnedCount,
  activeView,
  activeCollection,
  activeTag,
  onCollectionClick,
  onTagClick,
  onHomeClick,
  onLinksClick,
  onPinnedClick,
  onManageCollectionsClick,
  onStatsClick
}: SidebarProps) {
  const [collectionsOpen, setCollectionsOpen] = useState(true);
  const [tagsOpen, setTagsOpen] = useState(true);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [expandedCollections, setExpandedCollections] = useState<Set<string>>(new Set());

  // Construir jerarquía de colecciones
  interface CollectionNode extends Collection {
    children: CollectionNode[];
    level: number;
  }

  const normalizeParent = (value?: string | null) => value ?? null;

  const buildCollectionTree = (): CollectionNode[] => {
    const buildNode = (parentId: string | null = null, level: number = 0): CollectionNode[] => {
      return collections
        .filter(c => normalizeParent(c.parentId) === parentId)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(c => ({
          ...c,
          level,
          children: buildNode(c.id, level + 1)
        }));
    };
    return buildNode(null);
  };

  const collectionTree = buildCollectionTree();

  const toggleCollectionExpand = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newExpanded = new Set(expandedCollections);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedCollections(newExpanded);
  };

  const renderCollectionTree = (nodes: CollectionNode[]): ReactElement[] => {
    return nodes.flatMap(node => {
      const hasChildren = node.children.length > 0;
      const isExpanded = expandedCollections.has(node.id);
      const isActive = activeView === 'collection' && activeCollection === node.id;
      const elements: ReactElement[] = [];

      elements.push(
        <div key={node.id} className="flex items-center" style={{ paddingLeft: `${node.level * 14}px` }}>
          {hasChildren ? (
            <button
              type="button"
              onClick={(e) => toggleCollectionExpand(node.id, e)}
              aria-label={isExpanded ? `Contraer ${node.name}` : `Expandir ${node.name}`}
              aria-expanded={isExpanded}
              className="w-6 h-9 grid place-items-center flex-shrink-0 text-muted hover:text-ink"
            >
              <svg aria-hidden="true" className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-0' : '-rotate-90'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
          ) : (
            <span className="w-6 flex-shrink-0" />
          )}
          <button
            type="button"
            onClick={() => onCollectionClick(node.id)}
            aria-current={isActive ? 'page' : undefined}
            className={`flex-1 min-w-0 flex items-center gap-2.5 min-h-[36px] pl-1.5 pr-2.5 rounded-lg text-sm transition-colors ${
              isActive ? 'bg-accent-soft text-accent-ink font-medium' : 'text-ink hover:bg-raised'
            }`}
          >
            <span className="w-2 h-2 rounded-[2px] flex-shrink-0" style={{ backgroundColor: node.color || '#1E9BEF' }} />
            <span className="truncate flex-1 text-left">{node.name}</span>
            <span className="font-mono text-xs text-muted">{collectionCounts[node.id] || 0}</span>
          </button>
        </div>
      );

      if (hasChildren && isExpanded) {
        elements.push(...renderCollectionTree(node.children));
      }

      return elements;
    });
  };

  const navItems: {
    id: SidebarView;
    label: string;
    onClick: () => void;
    count?: number;
    icon: ReactElement;
  }[] = [
    {
      id: 'stats',
      label: 'Inicio',
      onClick: onStatsClick,
      icon: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />
    },
    {
      id: 'links',
      label: 'Todos los enlaces',
      onClick: onLinksClick,
      count: totalLinks,
      icon: (
        <>
          <path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1" />
          <path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" />
        </>
      )
    },
    {
      id: 'pinned',
      label: 'Fijados',
      onClick: onPinnedClick,
      count: pinnedCount,
      icon: <path d="M6 3h12v18l-6-4-6 4z" />
    },
    {
      id: 'collections',
      label: 'Colecciones',
      onClick: onManageCollectionsClick,
      icon: <path d="M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-6l-2-2H5a2 2 0 0 0-2 2z" />
    },
    {
      id: 'home',
      label: 'Recientes',
      onClick: onHomeClick,
      icon: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>
    }
  ];

  const sectionTitle = 'text-[11px] font-semibold uppercase tracking-[0.08em]';

  return (
    <aside className={`${isCollapsed ? 'w-[72px]' : 'w-[248px]'} bg-side border-r border-line h-screen overflow-y-auto flex-shrink-0 hidden lg:block transition-all duration-300 sticky top-0`}>
      <div className={`${isCollapsed ? 'px-3' : 'px-4'} py-5 h-full flex flex-col gap-7`}>
        {/* Logo & Toggle */}
        <div className={`flex items-center ${isCollapsed ? 'flex-col gap-3' : 'justify-between px-2'}`}>
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/logos/redde 2 logo.png"
              alt="Redde"
              className="w-8 h-8"
            />
            {!isCollapsed && <span className="font-display text-xl font-semibold tracking-tight">redde</span>}
          </div>
          <button
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
            aria-label={isCollapsed ? 'Expandir barra lateral' : 'Contraer barra lateral'}
            className="w-9 h-9 grid place-items-center rounded-lg text-muted hover:text-ink hover:bg-raised transition-colors"
          >
            <svg aria-hidden="true" className={`w-4 h-4 transition-transform ${isCollapsed ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
            </svg>
          </button>
        </div>

        {/* Navigation */}
        <nav aria-label="Principal" className="flex flex-col gap-0.5">
          {navItems.map(item => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                aria-current={isActive ? 'page' : undefined}
                title={isCollapsed ? item.label : undefined}
                className={`w-full flex items-center ${isCollapsed ? 'justify-center' : 'gap-3'} min-h-[40px] px-2.5 rounded-lg text-sm transition-colors ${
                  isActive
                    ? 'bg-accent-soft text-accent-ink font-semibold'
                    : 'text-muted font-medium hover:text-ink hover:bg-raised'
                }`}
              >
                <svg aria-hidden="true" className="w-[18px] h-[18px] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                  {item.icon}
                </svg>
                {!isCollapsed && <span className="truncate">{item.label}</span>}
                {!isCollapsed && item.count !== undefined && (
                  <span className="ml-auto font-mono text-xs">{item.count}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Scrollable content area */}
        {!isCollapsed && (
          <div className="flex-1 overflow-y-auto flex flex-col gap-7 -mx-1 px-1">
            <section className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => setCollectionsOpen(!collectionsOpen)}
                aria-expanded={collectionsOpen}
                className="w-full flex items-center justify-between min-h-[28px] px-2.5 text-muted hover:text-ink transition-colors"
              >
                <span className={sectionTitle}>Colecciones</span>
                <svg aria-hidden="true" className={`w-3 h-3 transition-transform ${collectionsOpen ? 'rotate-0' : '-rotate-90'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              {collectionsOpen && (
                <div className="flex flex-col gap-0.5">
                  {collectionTree.length > 0 ? (
                    renderCollectionTree(collectionTree)
                  ) : (
                    <p className="px-2.5 text-xs text-muted">Aún no tienes colecciones.</p>
                  )}
                </div>
              )}
            </section>

            {tags.length > 0 && (
              <section className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => setTagsOpen(!tagsOpen)}
                  aria-expanded={tagsOpen}
                  className="w-full flex items-center justify-between min-h-[28px] px-2.5 text-muted hover:text-ink transition-colors"
                >
                  <span className={sectionTitle}>Etiquetas</span>
                  <svg aria-hidden="true" className={`w-3 h-3 transition-transform ${tagsOpen ? 'rotate-0' : '-rotate-90'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
                {tagsOpen && (
                  <div className="flex flex-wrap gap-1.5 px-1.5">
                    {tags.map((tag) => {
                      const isActive = activeTag === tag.name;
                      return (
                        <button
                          key={tag.name}
                          type="button"
                          onClick={() => onTagClick(tag.name)}
                          aria-pressed={isActive}
                          title={`${tag.count} enlaces`}
                          className={`inline-flex items-center min-h-[28px] px-2.5 rounded-full font-mono text-xs transition-colors ${
                            isActive
                              ? 'bg-accent-soft text-accent-ink font-medium'
                              : 'border border-line text-muted hover:text-ink hover:border-line-strong'
                          }`}
                        >
                          #{tag.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
