import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  Focus,
  Hash,
  Mail,
  Phone,
  User,
  Users,
} from 'lucide-react';
import { CATEGORY_META } from '../data/hierarchy';
import { OrgNode, StaffMember } from '../types/org';
import { TreeNodeIcon } from './OrgNodeCard';

export interface AnchorRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface NodeSpotlightOverlayProps {
  node: OrgNode;
  anchorRect: AnchorRect;
  viewportSize: { width: number; height: number };
  directCount: number;
  subtreeCount: number;
  directStaff?: StaffMember[];
  isClosing: boolean;
  isFocused: boolean;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onSelect: (nodeId: string) => void;
  onFocusNode?: (nodeId: string) => void;
}

/**
 * Renders a 2.1x–2.3x enlarged spotlight preview that smoothly glides between
 * hovered organisational cards, measures its actual rendered height so it never
 * clips off the top or bottom of the viewport, and keeps Expand buttons clear.
 */
export const NodeSpotlightOverlay: React.FC<NodeSpotlightOverlayProps> = ({
  node,
  anchorRect,
  viewportSize,
  directCount,
  subtreeCount,
  directStaff = [],
  isClosing,
  isFocused,
  onMouseEnter,
  onMouseLeave,
  onSelect,
  onFocusNode,
}) => {
  const cat = CATEGORY_META[node.category];
  const hasChildren = node.children.length > 0;
  const cardRef = useRef<HTMLDivElement>(null);
  const [measuredHeight, setMeasuredHeight] = useState(420);

  useLayoutEffect(() => {
    if (cardRef.current) {
      const h = cardRef.current.offsetHeight;
      if (h > 0 && h !== measuredHeight) {
        setMeasuredHeight(h);
      }
    }
  }, [node.id, directStaff.length, viewportSize.width, viewportSize.height, measuredHeight]);

  const targetWidth = Math.min(580, Math.max(360, viewportSize.width - 32));
  const edgePad = 16;
  const actualHeight = Math.min(
    measuredHeight,
    Math.max(220, viewportSize.height - edgePad * 2)
  );

  const anchorCenterX = anchorRect.left + anchorRect.width / 2;
  const anchorCenterY = anchorRect.top + anchorRect.height / 2;

  // Horizontal placement: centered on card, clamped inside viewport
  let clampedLeft = Math.max(
    edgePad,
    Math.min(
      anchorCenterX - targetWidth / 2,
      Math.max(edgePad, viewportSize.width - targetWidth - edgePad)
    )
  );

  // Vertical placement: keep bottom Expand button clear & never clip bottom edge
  let clampedTop: number;
  if (hasChildren) {
    const expandSafeTop = anchorRect.top + anchorRect.height - 20;
    const expandSafeBottom = anchorRect.top + anchorRect.height + 20;

    if (expandSafeTop - actualHeight >= edgePad) {
      // Room above the Expand button
      clampedTop = expandSafeTop - actualHeight;
    } else if (expandSafeBottom + actualHeight <= viewportSize.height - edgePad) {
      // Room cleanly below the Expand button
      clampedTop = expandSafeBottom;
    } else {
      // Place beside the card (right or left) so neither Expand button nor bottom clips
      clampedTop = anchorCenterY - actualHeight / 2;
      if (anchorRect.left + anchorRect.width + 16 + targetWidth <= viewportSize.width - edgePad) {
        clampedLeft = anchorRect.left + anchorRect.width + 16;
      } else if (anchorRect.left - 16 - targetWidth >= edgePad) {
        clampedLeft = anchorRect.left - 16 - targetWidth;
      }
    }
  } else {
    clampedTop = anchorCenterY - actualHeight / 2;
  }

  // Final strict viewport clamp: guarantees spotlight never overflows top or bottom
  const maxAllowedTop = Math.max(edgePad, viewportSize.height - actualHeight - edgePad);
  clampedTop = Math.max(edgePad, Math.min(clampedTop, maxAllowedTop));

  const originX = Math.max(24, Math.min(targetWidth - 24, anchorCenterX - clampedLeft));
  const originY = Math.max(24, Math.min(actualHeight - 24, anchorCenterY - clampedTop));

  return (
    <div
      ref={cardRef}
      role="dialog"
      aria-label={`${node.title} spotlight details`}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(node.id);
      }}
      style={{
        left: clampedLeft,
        top: clampedTop,
        width: targetWidth,
        maxHeight: Math.max(220, viewportSize.height - edgePad * 2),
        transformOrigin: `${originX}px ${originY}px`,
      }}
      className={`org-spotlight-card absolute z-50 rounded-2xl border-2 border-sky-500/80 dark:border-sky-400/80 bg-white dark:bg-slate-900 overflow-y-auto overflow-x-hidden cursor-pointer select-none ${
        isClosing ? 'org-spotlight-exit' : 'org-spotlight-enter'
      }`}
    >
      <div key={node.id} className="org-spotlight-content">
        {/* Top Category Accent Bar */}
        <div className={`h-2.5 w-full ${cat.accentBg}`} />

        <div className="p-4 sm:p-5 space-y-3">
          {/* Code, Category & Cadre Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[15px] font-semibold ${cat.badgeBg} ${cat.accentText} ${cat.accentBorder}`}
              >
                <TreeNodeIcon node={node} size="sm" />
                {cat.label}
              </span>
              <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono text-[15px] font-semibold text-slate-600 dark:text-slate-300">
                {node.code}
              </span>
            </div>

            {node.approvedCadre > 0 && (
              <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[15px] font-semibold text-slate-600 dark:text-slate-300">
                Approved Cadre: {node.approvedCadre}
              </span>
            )}
          </div>

          {/* Title */}
          <div>
            <h3 className="text-xl sm:text-[22px] font-bold tracking-tight text-slate-900 dark:text-white leading-snug">
              {node.title}
            </h3>
          </div>

          {/* Assigned Staff Details */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800 p-3 space-y-2.5">
            <div className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <User className="h-3.5 w-3.5 text-sky-500" />
              Staff Details
            </div>

            {directStaff.length === 0 ? (
              <p className="text-base text-slate-500 dark:text-slate-400">
                No staff assigned directly to this level.
              </p>
            ) : (
              <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                {directStaff.map((member) => {
                  const phoneTrimmed = member.phone.trim();
                  const hasPhone =
                    phoneTrimmed.length > 0 && phoneTrimmed !== 'N/A';
                  const emailTrimmed = member.email?.trim() ?? '';

                  return (
                    <div
                      key={member.id}
                      className="rounded-lg border border-slate-200/80 dark:border-slate-700/70 bg-white dark:bg-slate-900/80 px-3 py-2 space-y-1 text-[15px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {member.fullName}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 font-mono text-sm font-medium text-sky-700 dark:text-sky-300">
                          <Hash className="h-3 w-3" />
                          {member.empNo}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1.5 font-mono">
                          <Phone className="h-3 w-3 text-slate-400" />
                          {hasPhone ? phoneTrimmed : 'Not provided'}
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-mono truncate">
                          <Mail className="h-3 w-3 text-slate-400 shrink-0" />
                          <span className="truncate">
                            {emailTrimmed || 'Not provided'}
                          </span>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Metrics & Staff Preview */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3 py-1.5">
              <div className="text-sm font-medium text-slate-500 dark:text-slate-400">
                Direct Staff
              </div>
              <div className="text-xl font-bold font-display text-slate-900 dark:text-white">
                {directCount}
              </div>
            </div>

            <div className="rounded-xl border border-sky-200/80 dark:border-sky-900/60 bg-sky-50/70 dark:bg-sky-950/40 px-3 py-1.5">
              <div className="text-sm font-medium text-sky-700 dark:text-sky-300">
                Total Subtree
              </div>
              <div className="text-xl font-bold font-display text-sky-700 dark:text-sky-300">
                {subtreeCount}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3 py-1.5">
              <div className="text-sm font-medium text-slate-500 dark:text-slate-400">
                Sub-Units
              </div>
              <div className="text-xl font-bold font-display text-slate-900 dark:text-white">
                {node.children.length}
              </div>
            </div>
          </div>

          {/* Footer Quick Actions */}
          <div className="flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-2 text-base">
            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
              <Users className="h-3.5 w-3.5 text-sky-500" />
              Click card to inspect full roster
            </span>

            {hasChildren && onFocusNode && !isFocused && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onFocusNode(node.id);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-[15px] font-semibold text-white shadow-xs hover:bg-sky-700 cursor-pointer"
              >
                <Focus className="h-3 w-3" />
                Focus Branch
                <ChevronRight className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
