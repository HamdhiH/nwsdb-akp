import React from 'react';
import {
  Building2,
  ChevronDown,
  ChevronRight,
  Droplets,
  FolderPlus,
  Pencil,
  Plus,
  ShieldCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { CATEGORY_META } from '../data/hierarchy';
import { OrgNode } from '../types/org';

interface OrgNodeCardProps {
  node: OrgNode;
  variant?: 'large' | 'compact';
  directCount: number;
  subtreeCount: number;
  isSelected: boolean;
  isExpanded: boolean;
  isFocused?: boolean;
  isHighlighted?: boolean;
  isSearchMatch?: boolean;
  isEntering?: boolean;
  dimmed?: boolean;
  editMode?: boolean;
  style?: React.CSSProperties;
  onSelect: (nodeId: string) => void;
  onToggleExpand: (nodeId: string) => void;
  onEditLevel?: (nodeId: string) => void;
  onAddSubLevel?: (parentNodeId: string) => void;
  onMouseEnter?: (nodeId: string, element: HTMLDivElement) => void;
  onMouseLeave?: () => void;
  onExpandControlEnter?: () => void;
}

export function TreeNodeIcon({
  node,
  size = 'md',
}: {
  node: OrgNode;
  size?: 'sm' | 'md';
}) {
  const cat = CATEGORY_META[node.category];
  const iconCls = size === 'sm' ? 'h-3.5 w-3.5 shrink-0' : 'h-4 w-4 shrink-0';

  if (node.kind === 'executive') {
    return <ShieldCheck className={`${iconCls} ${cat.accentText}`} />;
  }
  if (node.kind === 'wss') {
    return <Droplets className={`${iconCls} ${cat.accentText}`} />;
  }
  if (node.kind === 'facility') {
    return <Wrench className={`${iconCls} ${cat.accentText}`} />;
  }
  if (node.kind === 'field_group') {
    return <Users className={`${iconCls} ${cat.accentText}`} />;
  }
  if (node.kind === 'division_head') {
    return <Building2 className={`${iconCls} ${cat.accentText}`} />;
  }
  return (
    <span
      className={`${
        size === 'sm' ? 'h-2 w-2' : 'h-2.5 w-2.5'
      } rounded-full shrink-0 ${cat.dotColor}`}
    />
  );
}

/**
 * Reusable organisational position card.
 * Separates the hover-sensitive card surface (.org-node-card) from the interactive
 * Expand button (.org-expand-btn) so hovering or clicking Expand never triggers
 * or gets blocked by the hover enlargement / spotlight effect.
 */
export const OrgNodeCard: React.FC<OrgNodeCardProps> = ({
  node,
  variant = 'large',
  directCount,
  subtreeCount,
  isSelected,
  isExpanded,
  isFocused = false,
  isHighlighted = false,
  isSearchMatch = false,
  isEntering = false,
  dimmed = false,
  editMode = false,
  style,
  onSelect,
  onToggleExpand,
  onEditLevel,
  onAddSubLevel,
  onMouseEnter,
  onMouseLeave,
  onExpandControlEnter,
}) => {
  const cat = CATEGORY_META[node.category];
  const hasChildren = node.children.length > 0;

  const handleSurfaceMouseEnter = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, a, [data-no-spotlight]')) {
      return;
    }
    onMouseEnter?.(node.id, e.currentTarget);
  };

  const handleSurfaceMouseLeave = () => {
    onMouseLeave?.();
  };

  const handleExpandMouseEnter = (e: React.MouseEvent<HTMLElement>) => {
    e.stopPropagation();
    onExpandControlEnter?.();
  };

  if (variant === 'compact') {
    return (
      <div
        data-node-card
        style={style}
        className={`org-node-wrapper relative w-56 select-none ${
          isSelected ? 'z-10' : ''
        } ${dimmed ? 'opacity-35' : 'opacity-100'}`}
      >
        {/* Floating Edit Hierarchy Controls when Edit Mode is enabled */}
      {editMode && (
        <div
          data-no-spotlight
          onMouseEnter={handleExpandMouseEnter}
          onClick={(e) => e.stopPropagation()}
          className="absolute -top-3 right-2.5 z-30 flex items-center gap-1 rounded-full border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-1.5 py-0.5 shadow-md"
        >
          {onAddSubLevel && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAddSubLevel(node.id);
              }}
              title={`Add sub-level under ${node.title}`}
              className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/60 cursor-pointer"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span>Sub</span>
            </button>
          )}
          {onEditLevel && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEditLevel(node.id);
              }}
              title={`Edit, move or remove ${node.title}`}
              className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/60 cursor-pointer"
            >
              <Pencil className="h-3 w-3" />
              <span>Edit</span>
            </button>
          )}
        </div>
      )}

      {/* Hover-sensitive Card Content Surface ONLY */}
        <div
          onClick={() => onSelect(node.id)}
          onMouseEnter={handleSurfaceMouseEnter}
          onMouseLeave={handleSurfaceMouseLeave}
          className={`org-node-card rounded-xl border bg-white dark:bg-slate-900 cursor-pointer ${
            isSelected
              ? 'border-sky-500 ring-2 ring-sky-500/30 shadow-lg'
              : 'border-slate-200 dark:border-slate-700 shadow-sm hover:border-sky-500 dark:hover:border-sky-400'
          }`}
        >
          <div className={`h-1.5 w-full rounded-t-xl ${cat.accentBg}`} />
          <div className="p-3">
            <div className="flex items-center justify-between gap-1.5">
              <span className="font-mono text-sm font-semibold text-slate-400">
                {node.code}
              </span>
              {node.kind === 'wss' && (
                <Droplets className={`h-3.5 w-3.5 ${cat.accentText}`} />
              )}
            </div>

            <div className="mt-1 text-base font-bold leading-snug text-slate-900 dark:text-white line-clamp-2">
              {node.title}
            </div>

            {node.subtitle && (
              <div className="mt-0.5 text-sm text-slate-500 dark:text-slate-400 truncate">
                {node.subtitle}
              </div>
            )}

            <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-2 text-sm">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${cat.badgeBg} ${cat.accentText}`}
              >
                <Users className="h-3 w-3" />
                {directCount} direct
              </span>
              {hasChildren && (
                <span className="font-mono text-slate-500 dark:text-slate-400">
                  Σ {subtreeCount}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Independent Expand Button — fixed scale & outside hover surface */}
        {hasChildren && (
          <button
            type="button"
            data-no-spotlight
            onMouseEnter={handleExpandMouseEnter}
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand(node.id);
            }}
            title={isExpanded ? 'Collapse sub-levels' : 'Expand sub-levels'}
            className="org-expand-btn absolute -bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-0.5 rounded-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-0.5 text-sm font-semibold text-slate-700 dark:text-slate-200 shadow-xs hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400 cursor-pointer z-30"
          >
            {isExpanded ? (
              <ChevronDown className="h-3 w-3" />
            ) : (
              <ChevronRight className="h-3 w-3" />
            )}
            <span>{node.children.length}</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      data-tree-node
      style={style}
      className={`org-node-wrapper absolute select-none ${
        isEntering ? 'org-node-enter' : ''
      } ${
        isFocused || isSelected || isSearchMatch
          ? 'z-10'
          : isHighlighted
          ? 'z-[5]'
          : ''
      } ${dimmed ? 'opacity-30' : 'opacity-100'}`}
    >
      {/* Floating Edit Hierarchy Controls when Edit Mode is enabled */}
      {editMode && (
        <div
          data-no-spotlight
          onMouseEnter={handleExpandMouseEnter}
          onClick={(e) => e.stopPropagation()}
          className="absolute -top-3 right-2.5 z-30 flex items-center gap-1 rounded-full border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-1.5 py-0.5 shadow-md"
        >
          {onAddSubLevel && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAddSubLevel(node.id);
              }}
              title={`Add sub-level under ${node.title}`}
              className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/60 cursor-pointer"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span>Sub</span>
            </button>
          )}
          {onEditLevel && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEditLevel(node.id);
              }}
              title={`Edit, move or remove ${node.title}`}
              className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/60 cursor-pointer"
            >
              <Pencil className="h-3 w-3" />
              <span>Edit</span>
            </button>
          )}
        </div>
      )}

      {/* Hover-sensitive Card Content Surface ONLY */}
      <div
        onClick={() => onSelect(node.id)}
        onMouseEnter={handleSurfaceMouseEnter}
        onMouseLeave={handleSurfaceMouseLeave}
        className={`org-node-card flex h-full w-full flex-col justify-between rounded-2xl border bg-white dark:bg-slate-900 cursor-pointer ${
          isFocused
            ? 'border-sky-600 ring-3 ring-sky-500/35 shadow-xl'
            : isSelected
            ? 'border-sky-500 ring-3 ring-sky-500/30 shadow-xl'
            : isSearchMatch
            ? 'border-amber-500 ring-3 ring-amber-400/40 shadow-lg'
            : isHighlighted
            ? 'border-sky-400 dark:border-sky-500 shadow-md'
            : 'border-slate-200 dark:border-slate-700/90 shadow-sm hover:border-sky-500 dark:hover:border-sky-400'
        }`}
      >
        {/* Top Category Accent Bar */}
        <div className={`h-2 w-full rounded-t-2xl ${cat.accentBg}`} />

        <div className="flex flex-1 flex-col justify-between px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[15px] font-semibold text-slate-400">
              <TreeNodeIcon node={node} />
              {node.code}
            </span>
            {isFocused ? (
              <span className="rounded-full bg-sky-100 dark:bg-sky-950 px-2 py-0.5 text-sm font-bold text-sky-700 dark:text-sky-300">
                Focused
              </span>
            ) : (
              node.approvedCadre > 0 && (
                <span className="text-sm font-medium text-slate-400">
                  Cadre: {node.approvedCadre}
                </span>
              )
            )}
          </div>

          <div className="my-0.5">
            <div
              className="truncate text-[17px] font-bold leading-snug text-slate-900 dark:text-white"
              title={node.title}
            >
              {node.title}
            </div>
            {node.subtitle && (
              <div
                className="truncate text-[15px] text-slate-500 dark:text-slate-400"
                title={node.subtitle}
              >
                {node.subtitle}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-1.5 text-[15px]">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${cat.badgeBg} ${cat.accentText}`}
            >
              <Users className="h-3 w-3" />
              {directCount} direct
            </span>
            {hasChildren ? (
              <span className="font-mono text-[15px] font-semibold text-slate-500 dark:text-slate-400">
                Total: {subtreeCount}
              </span>
            ) : (
              <span className="text-sm text-slate-400">Unit leaf</span>
            )}
          </div>
        </div>
      </div>

      {/* Independent Expand Button — fixed scale & outside hover surface */}
      {hasChildren && (
        <button
          type="button"
          data-no-spotlight
          onMouseEnter={handleExpandMouseEnter}
          onClick={(e) => {
            e.stopPropagation();
            onToggleExpand(node.id);
          }}
          title={
            isFocused
              ? 'Go back up one level'
              : isExpanded
              ? 'Focus this branch / Collapse'
              : `Focus & expand next level (${node.children.length} sub-unit${
                  node.children.length > 1 ? 's' : ''
                })`
          }
          className={`org-expand-btn absolute -bottom-3.5 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[15px] font-semibold shadow-sm cursor-pointer z-30 ${
            isFocused || isExpanded
              ? 'border-sky-400 bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300 hover:bg-sky-100'
              : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400'
          }`}
        >
          {isFocused ? (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>Focused ({node.children.length})</span>
            </>
          ) : isExpanded ? (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>Collapse</span>
            </>
          ) : (
            <>
              <Plus className="h-3 w-3" />
              <span>
                {node.children.length} Next Level
                {node.children.length > 1 ? 's' : ''}
              </span>
            </>
          )}
        </button>
      )}
    </div>
  );
};
