import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Crosshair,
  Focus,
  GitBranch,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  X,
} from 'lucide-react';
import {
  NODE_MAP,
  ORG_HIERARCHY,
  getSubtreeNodeIds,
} from '../data/hierarchy';
import { OrgNode, StaffMember } from '../types/org';
import { AnchorRect, NodeSpotlightOverlay } from './NodeSpotlightOverlay';
import { OrgNodeCard } from './OrgNodeCard';
import { StaffDetailCard } from './StaffDetailCard';

interface OrgChartCanvasProps {
  selectedNodeId: string;
  onSelectNode: (nodeId: string) => void;
  onEditStaff: (member: StaffMember) => void;
  staff: StaffMember[];
}

export const OrgChartCanvas: React.FC<OrgChartCanvasProps> = ({
  selectedNodeId,
  onSelectNode,
  onEditStaff,
  staff,
}) => {
  const [zoom, setZoom] = useState(0.78);
  const [pan, setPan] = useState({ x: 32, y: 24 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const [drawerOpen, setDrawerOpen] = useState(false);

  const viewportRef = useRef<HTMLDivElement>(null);
  const treeWrapperRef = useRef<HTMLDivElement>(null);
  const userOverrodeViewportRef = useRef(false);
  const [viewportSize, setViewportSize] = useState({ width: 960, height: 640 });
  const canHoverRef = useRef(true);

  // Full mode expanded nodes + Focused Hierarchy Mode state
  const [chartExpanded, setChartExpanded] = useState<Set<string>>(
    () => new Set(['rm-om'])
  );
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);

  // Spotlight state
  const [spotlightState, setSpotlightState] = useState<{
    nodeId: string;
    anchorRect: AnchorRect;
    isClosing: boolean;
  } | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const unmountTimerRef = useRef<number | null>(null);
  const hoverIntentTimerRef = useRef<number | null>(null);
  const spotlightActiveRef = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    canHoverRef.current = mq.matches;
    const onMqChange = (e: MediaQueryListEvent) => {
      canHoverRef.current = e.matches;
    };
    mq.addEventListener('change', onMqChange);

    const updateSize = () => {
      if (viewportRef.current) {
        setViewportSize({
          width: viewportRef.current.clientWidth,
          height: viewportRef.current.clientHeight,
        });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    if (viewportRef.current) ro.observe(viewportRef.current);

    return () => {
      mq.removeEventListener('change', onMqChange);
      ro.disconnect();
    };
  }, []);

  const dismissSpotlightImmediate = useCallback(() => {
    if (hoverIntentTimerRef.current) {
      window.clearTimeout(hoverIntentTimerRef.current);
      hoverIntentTimerRef.current = null;
    }
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (unmountTimerRef.current) {
      window.clearTimeout(unmountTimerRef.current);
      unmountTimerRef.current = null;
    }
    spotlightActiveRef.current = false;
    setSpotlightState(null);
  }, []);

  const counts = useMemo(() => {
    const direct: Record<string, number> = {};
    for (const s of staff) {
      direct[s.nodeId] = (direct[s.nodeId] ?? 0) + 1;
    }
    const subtree: Record<string, number> = {};
    for (const id of Object.keys(NODE_MAP)) {
      const ids = getSubtreeNodeIds(id);
      subtree[id] = ids.reduce((sum, nid) => sum + (direct[nid] ?? 0), 0);
    }
    return { direct, subtree };
  }, [staff]);

  const fitAndCenterTree = useCallback(() => {
    const vp = viewportRef.current;
    const tree = treeWrapperRef.current;
    if (!vp || !tree) return;
    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    const tw = tree.offsetWidth;
    const th = tree.offsetHeight;
    if (vw <= 0 || vh <= 0 || tw <= 0 || th <= 0) return;

    const padX = 24;
    const padTop = 58;
    const padBottom = 42;
    const availW = Math.max(240, vw - padX * 2);
    const availH = Math.max(200, vh - padTop - padBottom);
    const nextZoom = Math.min(
      0.96,
      Math.max(0.15, +Math.min(availW / tw, availH / th).toFixed(3))
    );
    const scaledW = tw * nextZoom;
    const scaledH = th * nextZoom;

    setZoom(nextZoom);
    setPan({
      x: Math.round((vw - scaledW) / 2),
      y: Math.round(padTop + Math.max(0, (availH - scaledH) / 2)),
    });
  }, []);

  // Auto-fit & center whenever expanded tree or focused branch changes
  useEffect(() => {
    userOverrodeViewportRef.current = false;
    const raf = requestAnimationFrame(() => fitAndCenterTree());
    return () => cancelAnimationFrame(raf);
  }, [chartExpanded, focusedNodeId, fitAndCenterTree]);

  // Re-fit & center on viewport/drawer resize when not manually overridden
  useEffect(() => {
    if (userOverrodeViewportRef.current) return;
    const raf = requestAnimationFrame(() => fitAndCenterTree());
    return () => cancelAnimationFrame(raf);
  }, [viewportSize, drawerOpen, fitAndCenterTree]);

  const enterFocusedMode = useCallback(
    (nodeId: string) => {
      dismissSpotlightImmediate();
      onSelectNode(nodeId);
      userOverrodeViewportRef.current = false;
      if (nodeId === 'rm-om') {
        setFocusedNodeId(null);
        setChartExpanded(new Set(['rm-om']));
        return;
      }
      setFocusedNodeId(nodeId);
    },
    [dismissSpotlightImmediate, onSelectNode]
  );

  const handleReturnFullHierarchy = useCallback(() => {
    dismissSpotlightImmediate();
    userOverrodeViewportRef.current = false;
    setFocusedNodeId(null);
    setChartExpanded(new Set(['rm-om']));
  }, [dismissSpotlightImmediate]);

  const handleStepBackFocus = useCallback(() => {
    if (!focusedNodeId) return;
    const parentId = NODE_MAP[focusedNodeId]?.parentId;
    if (!parentId || parentId === 'rm-om') {
      handleReturnFullHierarchy();
    } else {
      enterFocusedMode(parentId);
    }
  }, [enterFocusedMode, focusedNodeId, handleReturnFullHierarchy]);

  const toggleChartExpand = (id: string) => {
    dismissSpotlightImmediate();
    userOverrodeViewportRef.current = false;
    if (id === 'rm-om') {
      if (focusedNodeId !== null) {
        handleReturnFullHierarchy();
        return;
      }
      setChartExpanded((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
      return;
    }

    if (focusedNodeId === id) {
      handleStepBackFocus();
      return;
    }

    enterFocusedMode(id);
  };

  const expandAll = () => {
    dismissSpotlightImmediate();
    userOverrodeViewportRef.current = false;
    setFocusedNodeId(null);
    setChartExpanded(new Set(Object.keys(NODE_MAP)));
  };

  const collapseToDivisions = () => {
    userOverrodeViewportRef.current = false;
    if (focusedNodeId === null && chartExpanded.size === 1 && chartExpanded.has('rm-om')) {
      fitAndCenterTree();
    } else {
      handleReturnFullHierarchy();
    }
  };

  const handleNodeMouseEnter = useCallback(
    (nodeId: string, element: HTMLDivElement) => {
      if (isDragging) return;
      if (hoverIntentTimerRef.current) {
        window.clearTimeout(hoverIntentTimerRef.current);
        hoverIntentTimerRef.current = null;
      }
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      if (unmountTimerRef.current) {
        window.clearTimeout(unmountTimerRef.current);
        unmountTimerRef.current = null;
      }
      if (!canHoverRef.current || !viewportRef.current) return;

      const vpRect = viewportRef.current.getBoundingClientRect();
      const cardRect = element.getBoundingClientRect();
      const nextAnchor: AnchorRect = {
        left: cardRect.left - vpRect.left,
        top: cardRect.top - vpRect.top,
        width: cardRect.width,
        height: cardRect.height,
      };

      // Warm node-to-node transition: glide smoothly without closing/reopening
      if (spotlightActiveRef.current) {
        setSpotlightState({
          nodeId,
          anchorRect: nextAnchor,
          isClosing: false,
        });
        return;
      }

      // Cold hover activation delay (160ms)
      hoverIntentTimerRef.current = window.setTimeout(() => {
        hoverIntentTimerRef.current = null;
        spotlightActiveRef.current = true;
        setSpotlightState({
          nodeId,
          anchorRect: nextAnchor,
          isClosing: false,
        });
      }, 160);
    },
    [isDragging]
  );

  const scheduleSpotlightClose = useCallback(() => {
    if (hoverIntentTimerRef.current) {
      window.clearTimeout(hoverIntentTimerRef.current);
      hoverIntentTimerRef.current = null;
    }
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => {
      spotlightActiveRef.current = false;
      setSpotlightState((prev) => (prev ? { ...prev, isClosing: true } : null));
      unmountTimerRef.current = window.setTimeout(() => {
        setSpotlightState(null);
      }, 220);
    }, 120);
  }, []);

  const handleExpandControlEnter = useCallback(() => {
    if (hoverIntentTimerRef.current) {
      window.clearTimeout(hoverIntentTimerRef.current);
      hoverIntentTimerRef.current = null;
    }
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (spotlightActiveRef.current) {
      spotlightActiveRef.current = false;
      setSpotlightState((prev) => (prev ? { ...prev, isClosing: true } : null));
      if (unmountTimerRef.current) {
        window.clearTimeout(unmountTimerRef.current);
      }
      unmountTimerRef.current = window.setTimeout(() => {
        setSpotlightState(null);
      }, 220);
    }
  }, []);

  const handleSpotlightMouseEnter = useCallback(() => {
    if (hoverIntentTimerRef.current) {
      window.clearTimeout(hoverIntentTimerRef.current);
      hoverIntentTimerRef.current = null;
    }
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (unmountTimerRef.current) {
      window.clearTimeout(unmountTimerRef.current);
      unmountTimerRef.current = null;
    }
    spotlightActiveRef.current = true;
    setSpotlightState((prev) => (prev ? { ...prev, isClosing: false } : null));
  }, []);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (
      (e.target as HTMLElement).closest(
        'button, a, [data-node-card], .org-spotlight-card'
      )
    ) {
      return;
    }
    dismissSpotlightImmediate();
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    userOverrodeViewportRef.current = true;
    setPan({
      x: dragStartRef.current.panX + (e.clientX - dragStartRef.current.x),
      y: dragStartRef.current.panY + (e.clientY - dragStartRef.current.y),
    });
  };

  const handleMouseUp = () => setIsDragging(false);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      dismissSpotlightImmediate();
      userOverrodeViewportRef.current = true;
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      setZoom((z) => Math.min(1.4, Math.max(0.15, +(z + delta).toFixed(2))));
    }
  };

  const focusedPathSet = useMemo(
    () =>
      focusedNodeId ? new Set(NODE_MAP[focusedNodeId]?.pathIds ?? []) : null,
    [focusedNodeId]
  );

  const focusedFlat = focusedNodeId ? NODE_MAP[focusedNodeId] : null;
  const isSpotlightDimmingActive = Boolean(
    spotlightState && !spotlightState.isClosing
  );

  // Selected node drawer data
  const selectedFlat = NODE_MAP[selectedNodeId] ?? NODE_MAP['rm-om'];
  const selectedNode = selectedFlat.node;
  const selectedDirectStaff = useMemo(
    () => staff.filter((s) => s.nodeId === selectedNode.id),
    [staff, selectedNode.id]
  );

  const spotlightNode = spotlightState
    ? NODE_MAP[spotlightState.nodeId]?.node ?? null
    : null;

  const renderTreeBranch = (node: OrgNode): React.ReactNode => {
    const hasChildren = node.children.length > 0;
    const directCount = counts.direct[node.id] ?? 0;
    const totalCount = counts.subtree[node.id] ?? 0;
    const isSelected = selectedNodeId === node.id;

    let visibleChildren: OrgNode[] = [];
    let isExpanded = false;

    if (focusedNodeId && focusedPathSet) {
      if (node.id === focusedNodeId) {
        visibleChildren = node.children;
        isExpanded = hasChildren;
      } else if (focusedPathSet.has(node.id)) {
        visibleChildren = node.children.filter((c) => focusedPathSet.has(c.id));
        isExpanded = visibleChildren.length > 0;
      }
    } else {
      isExpanded = chartExpanded.has(node.id);
      visibleChildren = isExpanded ? node.children : [];
    }

    const dimmed =
      isSpotlightDimmingActive && spotlightState?.nodeId !== node.id;

    return (
      <div key={node.id} className="flex flex-col items-center org-node-enter">
        {/* Node Card */}
        <OrgNodeCard
          node={node}
          variant="compact"
          directCount={directCount}
          subtreeCount={totalCount}
          isSelected={isSelected}
          isExpanded={isExpanded}
          isFocused={focusedNodeId === node.id}
          dimmed={dimmed}
          onSelect={(id) => {
            onSelectNode(id);
            setDrawerOpen(true);
          }}
          onToggleExpand={toggleChartExpand}
          onMouseEnter={handleNodeMouseEnter}
          onMouseLeave={scheduleSpotlightClose}
          onExpandControlEnter={handleExpandControlEnter}
        />

        {/* Connector & Children */}
        {visibleChildren.length > 0 && (
          <div className="flex flex-col items-center">
            {/* Vertical stem from parent */}
            <div
              className={`h-7 w-px bg-slate-300 dark:bg-slate-600 transition-opacity duration-300 ${
                isSpotlightDimmingActive ? 'opacity-30' : 'opacity-100'
              }`}
            />

            <div className="flex items-start">
              {visibleChildren.map((child, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === visibleChildren.length - 1;
                const isSingle = visibleChildren.length === 1;

                return (
                  <div
                    key={child.id}
                    className="relative flex flex-col items-center px-2.5"
                  >
                    {/* Top horizontal connector */}
                    {!isSingle && (
                      <div
                        className={`absolute top-0 h-px bg-slate-300 dark:bg-slate-600 transition-opacity duration-300 ${
                          isSpotlightDimmingActive ? 'opacity-30' : 'opacity-100'
                        }`}
                        style={{
                          left: isFirst ? '50%' : 0,
                          right: isLast ? '50%' : 0,
                        }}
                      />
                    )}
                    {/* Vertical stem down to child */}
                    <div
                      className={`h-5 w-px bg-slate-300 dark:bg-slate-600 transition-opacity duration-300 ${
                        isSpotlightDimmingActive ? 'opacity-30' : 'opacity-100'
                      }`}
                    />
                    {renderTreeBranch(child)}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-slate-100/80 dark:bg-slate-950">
      {/* Focused Mode Breadcrumb Bar */}
      {focusedFlat && (
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-sky-200 dark:border-sky-900/60 bg-sky-50/90 dark:bg-sky-950/40 px-4 py-2 z-30">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={handleStepBackFocus}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-300 dark:border-sky-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-base font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-100 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>

            <span className="inline-flex items-center gap-1 rounded-full bg-sky-600 px-2 py-0.5 text-sm font-bold uppercase tracking-wider text-white">
              <Focus className="h-3 w-3" />
              Focused Branch
            </span>

            <nav
              aria-label="Org Chart Focused Breadcrumb"
              className="flex flex-wrap items-center gap-1 text-base"
            >
              {focusedFlat.pathIds.map((pid, idx) => {
                const isLast = idx === focusedFlat.pathIds.length - 1;
                const title = focusedFlat.pathTitles[idx];
                return (
                  <React.Fragment key={pid}>
                    {idx > 0 && (
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        pid === 'rm-om'
                          ? handleReturnFullHierarchy()
                          : enterFocusedMode(pid)
                      }
                      className={`rounded-md px-2 py-0.5 transition-colors cursor-pointer ${
                        isLast
                          ? 'bg-sky-600 text-white font-semibold'
                          : 'text-sky-800 dark:text-sky-200 hover:bg-sky-200/60 font-medium'
                      }`}
                    >
                      {title}
                    </button>
                  </React.Fragment>
                );
              })}
            </nav>
          </div>

          <button
            type="button"
            onClick={handleReturnFullHierarchy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-white px-3 py-1.5 text-base font-semibold text-white dark:text-slate-900 hover:bg-slate-800 cursor-pointer"
          >
            <GitBranch className="h-3.5 w-3.5" />
            Show Full Hierarchy
          </button>
        </div>
      )}

      <div className="relative flex flex-1 w-full overflow-hidden">
        {/* Interactive Pan/Zoom Canvas */}
        <div
          ref={viewportRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={() => {
            handleMouseUp();
            scheduleSpotlightClose();
          }}
          onWheel={handleWheel}
          className={`relative flex-1 overflow-hidden org-canvas-grid ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {/* Top-left Toolbar */}
          <div className="absolute left-4 top-4 z-20 flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 p-1 shadow-md backdrop-blur">
              <button
                type="button"
                onClick={() => {
                  dismissSpotlightImmediate();
                  userOverrodeViewportRef.current = true;
                  setZoom((z) => Math.max(0.15, +(z - 0.1).toFixed(2)));
                }}
                title="Zoom Out"
                className="rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="min-w-[46px] text-center font-mono text-base font-semibold text-slate-700 dark:text-slate-200">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => {
                  dismissSpotlightImmediate();
                  userOverrodeViewportRef.current = true;
                  setZoom((z) => Math.min(1.4, +(z + 0.1).toFixed(2)));
                }}
                title="Zoom In"
                className="rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
              </button>
              <div className="mx-0.5 h-4 w-px bg-slate-200 dark:bg-slate-700" />
              <button
                type="button"
                onClick={() => {
                  userOverrodeViewportRef.current = false;
                  fitAndCenterTree();
                }}
                title="Fit & Center Tree in View"
                className="rounded-lg px-2 py-1 text-base font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/60 inline-flex items-center gap-1 cursor-pointer"
              >
                <Crosshair className="h-3.5 w-3.5" />
                Fit
              </button>
            </div>

            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 p-1 shadow-md backdrop-blur">
              <button
                type="button"
                onClick={expandAll}
                className="rounded-lg px-2.5 py-1 text-base font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                Expand All
              </button>
              <button
                type="button"
                onClick={collapseToDivisions}
                className="rounded-lg px-2.5 py-1 text-base font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
              >
                <Minimize2 className="h-3.5 w-3.5" />
                9 Divisions
              </button>
            </div>
          </div>

          {/* Hint Pill */}
          <div className="pointer-events-none absolute bottom-4 left-4 z-20 hidden sm:flex items-center gap-2 rounded-full border border-slate-200/80 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/90 px-3 py-1.5 text-[15px] text-slate-500 dark:text-slate-400 shadow-sm backdrop-blur">
            <span>Hover any box for 2.2x Spotlight</span>
            <span>•</span>
            <span>Click branch toggle to focus</span>
            <span>•</span>
            <span>Drag to pan • Ctrl + Scroll to zoom</span>
          </div>

          {/* Transformed Tree */}
          <div
            ref={treeWrapperRef}
            className={`w-max origin-top-left p-12 ${
              isDragging
                ? ''
                : 'transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
            }`}
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            }}
          >
            {renderTreeBranch(ORG_HIERARCHY)}
          </div>

          {/* 2.1x-2.3x Hover Spotlight Overlay */}
          {spotlightState && spotlightNode && (
            <NodeSpotlightOverlay
              node={spotlightNode}
              anchorRect={spotlightState.anchorRect}
              viewportSize={viewportSize}
              directCount={counts.direct[spotlightNode.id] ?? 0}
              subtreeCount={counts.subtree[spotlightNode.id] ?? 0}
              isClosing={spotlightState.isClosing}
              isFocused={focusedNodeId === spotlightNode.id}
              onMouseEnter={handleSpotlightMouseEnter}
              onMouseLeave={scheduleSpotlightClose}
              onSelect={(id) => {
                onSelectNode(id);
                setDrawerOpen(true);
              }}
              onFocusNode={(id) => enterFocusedMode(id)}
            />
          )}
        </div>

        {/* Right Slide-Over Level Inspector */}
        {drawerOpen && (
          <aside className="w-full sm:w-96 shrink-0 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col z-30 shadow-xl">
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 dark:border-slate-800 p-4">
              <div className="min-w-0">
                <span className="font-mono text-sm font-semibold text-sky-600 dark:text-sky-400">
                  {selectedNode.code}
                </span>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white truncate">
                  {selectedNode.title}
                </h3>
                {selectedNode.subtitle && (
                  <p className="text-base text-slate-500 dark:text-slate-400 truncate">
                    {selectedNode.subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div>
                <h4 className="mb-2 text-[15px] font-semibold uppercase tracking-wider text-slate-500">
                  Staff Details ({selectedDirectStaff.length})
                </h4>
                {selectedDirectStaff.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-4 text-center text-base text-slate-500">
                    No staff assigned directly to this level.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {selectedDirectStaff.map((member) => (
                      <StaffDetailCard
                        key={member.id}
                        member={member}
                        onEdit={onEditStaff}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
