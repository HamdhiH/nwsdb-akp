import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Droplets,
  Focus,
  FolderPlus,
  GitBranch,
  MapPin,
  Maximize,
  Minus,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Plus,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  CATEGORY_META,
  FlatOrgNode,
  getSubtreeNodeIds,
} from '../data/hierarchy';
import { OrgNode, StaffMember } from '../types/org';
import { AnchorRect, NodeSpotlightOverlay } from './NodeSpotlightOverlay';
import { OrgNodeCard } from './OrgNodeCard';
import { StaffDetailCard } from './StaffDetailCard';

interface DashboardViewProps {
  hierarchyRoot: OrgNode;
  flatNodes: FlatOrgNode[];
  nodeMap: Record<string, FlatOrgNode>;
  selectedNodeId: string;
  onSelectNode: (nodeId: string) => void;
  onAddStaff: (nodeId: string) => void;
  onEditStaff: (member: StaffMember) => void;
  onAddLevel: (parentId: string) => void;
  onEditLevel: (nodeId: string) => void;
  staff: StaffMember[];
  jumpRequest?: { nodeId: string; nonce: number } | null;
}

interface LayoutNode {
  node: OrgNode;
  parentId: string | null;
  depth: number;
  x: number;
  y: number;
  hasChildren: boolean;
  isExpanded: boolean;
}

interface LayoutEdge {
  id: string;
  fromId: string;
  toId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const NODE_W = 308;
const NODE_H = 148;
const COL_GAP = 32;
const ROW_GAP = 86;
const PAD_X = 64;
const PAD_Y = 48;

/**
 * Computes a deterministic top-to-bottom tree layout.
 * In Full Mode (focusedNodeId === null), displays nodes expanded via expandedIds.
 * In Focused Mode (focusedNodeId !== null), starts directly at the focused node
 * (hiding all previous/ancestor levels) and displays it with its immediate next level.
 */
function computeVerticalTreeLayout(
  root: OrgNode,
  expandedIds: Set<string>,
  focusedNodeId: string | null,
  nodeMap: Record<string, FlatOrgNode>
): {
  nodes: LayoutNode[];
  edges: LayoutEdge[];
  width: number;
  height: number;
} {
  const nodes: LayoutNode[] = [];
  const edges: LayoutEdge[] = [];
  let nextX = PAD_X;
  let maxDepth = 0;

  const focusedRoot = focusedNodeId ? nodeMap[focusedNodeId]?.node ?? null : null;

  function place(node: OrgNode, parentId: string | null, depth: number): LayoutNode {
    if (depth > maxDepth) maxDepth = depth;
    const y = PAD_Y + depth * (NODE_H + ROW_GAP);
    const hasChildren = node.children.length > 0;

    let visibleChildren: OrgNode[] = [];
    let isExpanded = false;

    if (focusedRoot) {
      if (node.id === focusedRoot.id) {
        visibleChildren = node.children;
        isExpanded = hasChildren;
      } else {
        visibleChildren = [];
        isExpanded = false;
      }
    } else {
      isExpanded = hasChildren && expandedIds.has(node.id);
      visibleChildren = isExpanded ? node.children : [];
    }

    let x: number;
    if (visibleChildren.length === 0) {
      x = nextX;
      nextX += NODE_W + COL_GAP;
    } else {
      const placedChildren = visibleChildren.map((child) =>
        place(child, node.id, depth + 1)
      );
      x = (placedChildren[0].x + placedChildren[placedChildren.length - 1].x) / 2;

      for (const childPlaced of placedChildren) {
        edges.push({
          id: `${node.id}->${childPlaced.node.id}`,
          fromId: node.id,
          toId: childPlaced.node.id,
          x1: x + NODE_W / 2,
          y1: y + NODE_H,
          x2: childPlaced.x + NODE_W / 2,
          y2: childPlaced.y,
        });
      }
    }

    const item: LayoutNode = {
      node,
      parentId,
      depth,
      x,
      y,
      hasChildren,
      isExpanded,
    };
    nodes.push(item);
    return item;
  }

  place(focusedRoot ?? root, null, 0);

  const width = Math.max(960, nextX - COL_GAP + PAD_X);
  const height = Math.max(
    560,
    PAD_Y * 2 + (maxDepth + 1) * NODE_H + maxDepth * ROW_GAP
  );

  return { nodes, edges, width, height };
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  hierarchyRoot,
  flatNodes,
  nodeMap,
  selectedNodeId,
  onSelectNode,
  onAddStaff,
  onEditStaff,
  onAddLevel,
  onEditLevel,
  staff,
  jumpRequest,
}) => {
  // Full mode expanded set + Focused mode active node
  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    () => new Set(['rm-om'])
  );
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);
  const [editHierarchyMode, setEditHierarchyMode] = useState<boolean>(false);

  // Track entering/exiting nodes & cohesive stage transitions across levels
  const prevNodesMapRef = useRef<Map<string, LayoutNode>>(new Map());
  const [enteringNodeIds, setEnteringNodeIds] = useState<Set<string>>(
    () => new Set()
  );
  const [exitingNodes, setExitingNodes] = useState<LayoutNode[]>([]);
  const exitTimerRef = useRef<number | null>(null);

  const prevFocusKeyRef = useRef<string>(focusedNodeId ?? 'full');
  const prevStageSnapshotRef = useRef<{
    layout: ReturnType<typeof computeVerticalTreeLayout>;
    pan: { x: number; y: number };
    zoom: number;
  } | null>(null);
  const [exitingStage, setExitingStage] = useState<{
    key: number;
    direction: 'down' | 'up';
    layout: ReturnType<typeof computeVerticalTreeLayout>;
    pan: { x: number; y: number };
    zoom: number;
  } | null>(null);
  const [stageEnter, setStageEnter] = useState<{
    key: number;
    direction: 'down' | 'up';
  } | null>(null);
  const stageAnimSeqRef = useRef(0);
  const stageExitTimerRef = useRef<number | null>(null);
  const suppressTransformTransitionRef = useRef(false);

  // Hover spotlight state
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [spotlightState, setSpotlightState] = useState<{
    nodeId: string;
    anchorRect: AnchorRect;
    isClosing: boolean;
  } | null>(null);
  const spotlightCloseTimerRef = useRef<number | null>(null);
  const spotlightExitUnmountRef = useRef<number | null>(null);
  const hoverIntentTimerRef = useRef<number | null>(null);
  const spotlightActiveRef = useRef(false);
  const canHoverRef = useRef(true);

  const [treeSearch, setTreeSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(0);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const suggestionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [inspectorOpen, setInspectorOpen] = useState(false);

  const viewportRef = useRef<HTMLDivElement>(null);
  const [viewportSize, setViewportSize] = useState({ width: 960, height: 640 });
  const [zoom, setZoom] = useState(0.88);
  const [pan, setPan] = useState({ x: 24, y: 16 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const userOverrodeViewportRef = useRef(false);

  // Detect hover capability & viewport dimensions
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

  const layout = useMemo(
    () =>
      computeVerticalTreeLayout(
        hierarchyRoot,
        expandedIds,
        focusedNodeId,
        nodeMap
      ),
    [hierarchyRoot, expandedIds, focusedNodeId, nodeMap]
  );

  // Detect level switches (focusedNodeId changes) vs in-place tree expands
  useLayoutEffect(() => {
    const currentFocusKey = focusedNodeId ?? 'full';
    const prevFocusKey = prevFocusKeyRef.current;

    if (prevFocusKey !== currentFocusKey) {
      const prevDepth =
        prevFocusKey === 'full' ? 0 : nodeMap[prevFocusKey]?.depth ?? 0;
      const nextDepth =
        currentFocusKey === 'full' ? 0 : nodeMap[currentFocusKey]?.depth ?? 0;
      const direction: 'down' | 'up' =
        currentFocusKey !== 'full' && nextDepth >= prevDepth ? 'down' : 'up';

      const prevSnap = prevStageSnapshotRef.current;
      const seq = ++stageAnimSeqRef.current;
      if (prevSnap) {
        if (stageExitTimerRef.current) {
          window.clearTimeout(stageExitTimerRef.current);
        }
        setExitingStage({
          key: seq,
          direction,
          layout: prevSnap.layout,
          pan: prevSnap.pan,
          zoom: prevSnap.zoom,
        });
        stageExitTimerRef.current = window.setTimeout(() => {
          setExitingStage(null);
          stageExitTimerRef.current = null;
        }, 260);
      }

      setStageEnter({ key: seq, direction });
      suppressTransformTransitionRef.current = true;
      prevFocusKeyRef.current = currentFocusKey;

      // Reset node-level diffing so stage animation runs cleanly without per-card double-fades
      const nextMap = new Map<string, LayoutNode>();
      for (const ln of layout.nodes) nextMap.set(ln.node.id, ln);
      prevNodesMapRef.current = nextMap;
      setEnteringNodeIds(new Set());
      setExitingNodes([]);
      return;
    }

    const prevMap = prevNodesMapRef.current;
    const nextMap = new Map<string, LayoutNode>();
    const newlyAdded = new Set<string>();

    for (const ln of layout.nodes) {
      nextMap.set(ln.node.id, ln);
      if (prevMap.size > 0 && !prevMap.has(ln.node.id)) {
        newlyAdded.add(ln.node.id);
      }
    }

    const removed: LayoutNode[] = [];
    for (const [id, oldItem] of prevMap.entries()) {
      if (!nextMap.has(id)) {
        removed.push(oldItem);
      }
    }

    prevNodesMapRef.current = nextMap;

    if (newlyAdded.size > 0) {
      setEnteringNodeIds(newlyAdded);
    } else {
      setEnteringNodeIds(new Set());
    }

    if (removed.length > 0) {
      if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
      setExitingNodes(removed);
      exitTimerRef.current = window.setTimeout(() => {
        setExitingNodes([]);
      }, 300);
    }
  }, [layout, focusedNodeId]);

  useEffect(() => {
    return () => {
      if (stageExitTimerRef.current) window.clearTimeout(stageExitTimerRef.current);
      if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
    };
  }, []);

  const dismissSpotlightImmediate = useCallback(() => {
    if (hoverIntentTimerRef.current) {
      window.clearTimeout(hoverIntentTimerRef.current);
      hoverIntentTimerRef.current = null;
    }
    if (spotlightCloseTimerRef.current) {
      window.clearTimeout(spotlightCloseTimerRef.current);
      spotlightCloseTimerRef.current = null;
    }
    if (spotlightExitUnmountRef.current) {
      window.clearTimeout(spotlightExitUnmountRef.current);
      spotlightExitUnmountRef.current = null;
    }
    spotlightActiveRef.current = false;
    setHoveredNodeId(null);
    setSpotlightState(null);
  }, []);

  // Fit and center any computed tree layout cleanly inside the available viewport
  const centerLayoutInView = useCallback(
    (
      targetLayout: ReturnType<typeof computeVerticalTreeLayout>,
      maxZoom = 0.96
    ) => {
      const el = viewportRef.current;
      if (!el) return;
      const vw = el.clientWidth;
      const vh = el.clientHeight;
      if (vw <= 0 || vh <= 0) return;

      const padX = 24;
      const padTop = 58;
      const padBottom = 42;
      const availW = Math.max(240, vw - padX * 2);
      const availH = Math.max(200, vh - padTop - padBottom);
      const fitScale = Math.min(
        availW / targetLayout.width,
        availH / targetLayout.height
      );

      const nextZoom = Math.min(maxZoom, Math.max(0.15, +fitScale.toFixed(3)));
      const scaledW = targetLayout.width * nextZoom;
      const scaledH = targetLayout.height * nextZoom;
      const nextX = Math.round((vw - scaledW) / 2);
      const nextY = Math.round(padTop + Math.max(0, (availH - scaledH) / 2));

      setZoom((prev) => (prev === nextZoom ? prev : nextZoom));
      setPan((prev) =>
        prev.x === nextX && prev.y === nextY ? prev : { x: nextX, y: nextY }
      );
    },
    []
  );

  // Center the root node at 100% scale when user explicitly clicks "100%"
  const centerTopRoot = useCallback(
    (targetZoom = 1.0) => {
      userOverrodeViewportRef.current = true;
      const el = viewportRef.current;
      const rootItem = layout.nodes.find((n) => n.node.id === 'rm-om');
      if (!el || !rootItem) return;
      const vw = el.clientWidth;
      const rootCenterX = (rootItem.x + NODE_W / 2) * targetZoom;
      setZoom(targetZoom);
      setPan({
        x: Math.round(vw / 2 - rootCenterX),
        y: 24,
      });
    },
    [layout.nodes]
  );

  const fitCurrentTree = useCallback(() => {
    userOverrodeViewportRef.current = false;
    centerLayoutInView(layout);
  }, [centerLayoutInView, layout]);

  // Re-fit & center synchronously before paint whenever the hierarchy layout changes
  useLayoutEffect(() => {
    userOverrodeViewportRef.current = false;
    centerLayoutInView(layout);
    if (suppressTransformTransitionRef.current) {
      const raf = requestAnimationFrame(() => {
        suppressTransformTransitionRef.current = false;
      });
      return () => cancelAnimationFrame(raf);
    }
  }, [layout, centerLayoutInView]);

  // Keep latest rendered stage snapshot for smooth exit animations
  useEffect(() => {
    prevStageSnapshotRef.current = { layout, pan, zoom };
  }, [layout, pan, zoom]);

  // Re-fit & center on window or panel resize when not manually zoomed/panned
  useEffect(() => {
    if (userOverrodeViewportRef.current) return;
    const raf = requestAnimationFrame(() => centerLayoutInView(layout));
    return () => cancelAnimationFrame(raf);
  }, [viewportSize, layout, centerLayoutInView]);

  // Enter Focused Hierarchy Mode for any node with children
  const enterFocusedMode = useCallback(
    (nodeId: string) => {
      dismissSpotlightImmediate();
      onSelectNode(nodeId);
      userOverrodeViewportRef.current = false;

      if (nodeId === 'rm-om') {
        setFocusedNodeId(null);
        setExpandedIds(new Set(['rm-om']));
        return;
      }

      setFocusedNodeId(nodeId);
    },
    [dismissSpotlightImmediate, onSelectNode]
  );

  // Recover gracefully if a focused or hovered level is deleted/moved away
  useEffect(() => {
    if (focusedNodeId && !nodeMap[focusedNodeId]) {
      setFocusedNodeId(null);
      setExitingStage(null);
    }
    if (spotlightState && !nodeMap[spotlightState.nodeId]) {
      dismissSpotlightImmediate();
    }
  }, [focusedNodeId, nodeMap, spotlightState, dismissSpotlightImmediate]);

  // Sync external node jump requests (e.g., from DirectoryView "Open" button)
  useEffect(() => {
    if (!jumpRequest || !nodeMap[jumpRequest.nodeId]) return;
    enterFocusedMode(jumpRequest.nodeId);
  }, [jumpRequest, nodeMap, enterFocusedMode]);

  const handleReturnFullHierarchy = useCallback(() => {
    dismissSpotlightImmediate();
    userOverrodeViewportRef.current = false;
    setFocusedNodeId(null);
    setExpandedIds(new Set(['rm-om']));
  }, [dismissSpotlightImmediate]);

  const handleStepBackFocus = useCallback(() => {
    if (!focusedNodeId) return;
    const parentId = nodeMap[focusedNodeId]?.parentId;
    if (!parentId || parentId === 'rm-om') {
      handleReturnFullHierarchy();
    } else {
      enterFocusedMode(parentId);
    }
  }, [enterFocusedMode, focusedNodeId, handleReturnFullHierarchy, nodeMap]);

  // Expand/Collapse handler: in Focused/Full mode transitions cleanly
  const toggleExpandNode = useCallback(
    (nodeId: string) => {
      dismissSpotlightImmediate();
      const target = nodeMap[nodeId]?.node;
      if (!target || target.children.length === 0) return;

      if (nodeId === 'rm-om') {
        if (focusedNodeId !== null) {
          handleReturnFullHierarchy();
          return;
        }
        setExpandedIds((prev) => {
          const next = new Set(prev);
          if (next.has('rm-om')) next.delete('rm-om');
          else next.add('rm-om');
          return next;
        });
        return;
      }

      // If clicking the currently focused node's bottom button -> step back 1 level
      if (focusedNodeId === nodeId) {
        handleStepBackFocus();
        return;
      }

      // Clicking expand on any division/sub-unit enters Focused Hierarchy Mode on it!
      enterFocusedMode(nodeId);
    },
    [
      dismissSpotlightImmediate,
      enterFocusedMode,
      focusedNodeId,
      handleReturnFullHierarchy,
      handleStepBackFocus,
      nodeMap,
    ]
  );

  // Hover spotlight pointer handlers (160ms hover intent + smooth node-to-node glide)
  const handleNodeMouseEnter = useCallback(
    (nodeId: string, element: HTMLDivElement) => {
      if (isDragging) return;
      if (hoverIntentTimerRef.current) {
        window.clearTimeout(hoverIntentTimerRef.current);
        hoverIntentTimerRef.current = null;
      }
      if (spotlightCloseTimerRef.current) {
        window.clearTimeout(spotlightCloseTimerRef.current);
        spotlightCloseTimerRef.current = null;
      }
      if (spotlightExitUnmountRef.current) {
        window.clearTimeout(spotlightExitUnmountRef.current);
        spotlightExitUnmountRef.current = null;
      }

      setHoveredNodeId(nodeId);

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

      // Cold hover activation delay (160ms) to avoid accidental flashes across cards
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
    if (spotlightCloseTimerRef.current) {
      window.clearTimeout(spotlightCloseTimerRef.current);
    }
    spotlightCloseTimerRef.current = window.setTimeout(() => {
      setHoveredNodeId(null);
      spotlightActiveRef.current = false;
      setSpotlightState((prev) => (prev ? { ...prev, isClosing: true } : null));
      spotlightExitUnmountRef.current = window.setTimeout(() => {
        setSpotlightState(null);
      }, 220);
    }, 120);
  }, []);

  const handleExpandControlEnter = useCallback(() => {
    if (hoverIntentTimerRef.current) {
      window.clearTimeout(hoverIntentTimerRef.current);
      hoverIntentTimerRef.current = null;
    }
    if (spotlightCloseTimerRef.current) {
      window.clearTimeout(spotlightCloseTimerRef.current);
      spotlightCloseTimerRef.current = null;
    }
    setHoveredNodeId(null);
    if (spotlightActiveRef.current) {
      spotlightActiveRef.current = false;
      setSpotlightState((prev) => (prev ? { ...prev, isClosing: true } : null));
      if (spotlightExitUnmountRef.current) {
        window.clearTimeout(spotlightExitUnmountRef.current);
      }
      spotlightExitUnmountRef.current = window.setTimeout(() => {
        setSpotlightState(null);
      }, 220);
    }
  }, []);

  const handleSpotlightMouseEnter = useCallback(() => {
    if (hoverIntentTimerRef.current) {
      window.clearTimeout(hoverIntentTimerRef.current);
      hoverIntentTimerRef.current = null;
    }
    if (spotlightCloseTimerRef.current) {
      window.clearTimeout(spotlightCloseTimerRef.current);
      spotlightCloseTimerRef.current = null;
    }
    if (spotlightExitUnmountRef.current) {
      window.clearTimeout(spotlightExitUnmountRef.current);
      spotlightExitUnmountRef.current = null;
    }
    spotlightActiveRef.current = true;
    setSpotlightState((prev) => (prev ? { ...prev, isClosing: false } : null));
  }, []);

  // Staff counts per node
  const counts = useMemo(() => {
    const direct: Record<string, number> = {};
    for (const s of staff) {
      direct[s.nodeId] = (direct[s.nodeId] ?? 0) + 1;
    }
    const subtree: Record<string, number> = {};
    for (const id of Object.keys(nodeMap)) {
      const ids = getSubtreeNodeIds(id, nodeMap);
      subtree[id] = ids.reduce((acc, nid) => acc + (direct[nid] ?? 0), 0);
    }
    return { direct, subtree };
  }, [staff, nodeMap]);

  // Summary metrics
  const kpiStats = useMemo(() => {
    let active = 0;
    let fieldDuty = 0;
    for (const s of staff) {
      if (s.status === 'Active') active++;
      else if (s.status === 'Field Duty') fieldDuty++;
    }
    const wssCount = flatNodes.filter((f) => f.node.kind === 'wss').length;
    return {
      totalStaff: staff.length,
      active,
      fieldDuty,
      wssCount,
      totalLevels: flatNodes.length,
    };
  }, [staff, flatNodes]);

  // Active lineage highlight
  const highlightedIds = useMemo(() => {
    const activeId = hoveredNodeId ?? focusedNodeId ?? selectedNodeId;
    const set = new Set<string>();
    const flat = nodeMap[activeId];
    if (flat) {
      for (const pid of flat.pathIds) set.add(pid);
      for (const child of flat.node.children) set.add(child.id);
    }
    return set;
  }, [hoveredNodeId, focusedNodeId, selectedNodeId, nodeMap]);

  // Search suggestions sorted and grouped by hierarchical level (depth)
  const searchSuggestions = useMemo(() => {
    const q = treeSearch.trim().toLowerCase();
    if (!q) return [];

    type SearchSuggestion =
      | {
        kind: 'level';
        id: string;
        nodeId: string;
        depth: number;
        treeIndex: number;
        title: string;
        subtitle: string;
        badge: string;
        dotColor: string;
      }
      | {
        kind: 'staff';
        id: string;
        nodeId: string;
        depth: number;
        treeIndex: number;
        title: string;
        subtitle: string;
        badge: string;
      };

    const nodeOrderMap = new Map<string, number>();
    flatNodes.forEach((flat, index) => {
      nodeOrderMap.set(flat.node.id, index);
    });

    const matches: SearchSuggestion[] = [];

    for (let i = 0; i < flatNodes.length; i++) {
      const flat = flatNodes[i];
      const n = flat.node;
      if (
        n.title.toLowerCase().includes(q) ||
        n.code.toLowerCase().includes(q) ||
        (n.subtitle?.toLowerCase().includes(q) ?? false) ||
        (n.location?.toLowerCase().includes(q) ?? false)
      ) {
        const cat = CATEGORY_META[n.category];
        matches.push({
          kind: 'level',
          id: `level-${n.id}`,
          nodeId: n.id,
          depth: flat.depth,
          treeIndex: i,
          title: n.title,
          subtitle:
            flat.pathTitles.length > 1
              ? flat.pathTitles.slice(0, -1).join(' › ')
              : n.subtitle ?? 'Regional HQ',
          badge: n.code,
          dotColor: cat.dotColor,
        });
      }
    }

    for (const s of staff) {
      if (
        s.fullName.toLowerCase().includes(q) ||
        s.empNo.toLowerCase().includes(q) ||
        s.designation.toLowerCase().includes(q) ||
        s.grade.toLowerCase().includes(q) ||
        s.station.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.employmentType.toLowerCase().includes(q) ||
        s.status.toLowerCase().includes(q) ||
        (s.email?.toLowerCase().includes(q) ?? false) ||
        (s.nic?.toLowerCase().includes(q) ?? false) ||
        (s.homeAddress?.toLowerCase().includes(q) ?? false) ||
        (s.whatsappNumber?.toLowerCase().includes(q) ?? false) ||
        (s.emergencyContact?.toLowerCase().includes(q) ?? false) ||
        (s.shiftOrRoute?.toLowerCase().includes(q) ?? false) ||
        (s.notes?.toLowerCase().includes(q) ?? false)
      ) {
        const flat = nodeMap[s.nodeId];
        const pathLabel =
          flat?.pathTitles.join(' › ') ?? flat?.node.title ?? s.nodeId;
        matches.push({
          kind: 'staff',
          id: `staff-${s.id}`,
          nodeId: s.nodeId,
          depth: flat?.depth ?? 99,
          treeIndex: nodeOrderMap.get(s.nodeId) ?? 9999,
          title: s.fullName,
          subtitle: `${s.designation} • ${pathLabel}`,
          badge: s.empNo,
        });
      }
    }

    matches.sort((a, b) => {
      if (a.depth !== b.depth) return a.depth - b.depth;
      if (a.treeIndex !== b.treeIndex) return a.treeIndex - b.treeIndex;
      if (a.kind !== b.kind) return a.kind === 'level' ? -1 : 1;
      return a.title.localeCompare(b.title);
    });

    return matches.slice(0, 14);
  }, [treeSearch, staff, flatNodes, nodeMap]);

  useEffect(() => {
    setActiveSuggestionIdx(0);
  }, [treeSearch]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleSelectSuggestion = useCallback(
    (nodeId: string) => {
      enterFocusedMode(nodeId);
      setSearchOpen(false);
    },
    [enterFocusedMode]
  );

  const expandAll = () => {
    dismissSpotlightImmediate();
    userOverrodeViewportRef.current = false;
    setFocusedNodeId(null);
    setExpandedIds(new Set(flatNodes.map((f) => f.node.id)));
  };

  // Pan & zoom handlers
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (
      (e.target as HTMLElement).closest(
        'button, a, input, [data-tree-node], .org-spotlight-card'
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

  // Attach non-passive wheel listener so Ctrl/Cmd+Scroll prevents browser page zoom
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        dismissSpotlightImmediate();
        userOverrodeViewportRef.current = true;
        const delta = e.deltaY < 0 ? 0.08 : -0.08;
        setZoom((z) => Math.min(1.5, Math.max(0.15, +(z + delta).toFixed(2))));
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [dismissSpotlightImmediate]);

  // Spotlight node & direct staff lookup
  const spotlightNode = spotlightState
    ? nodeMap[spotlightState.nodeId]?.node ?? null
    : null;
  const spotlightDirectStaff = useMemo(
    () =>
      spotlightState
        ? staff.filter((s) => s.nodeId === spotlightState.nodeId)
        : [],
    [staff, spotlightState]
  );

  const isSpotlightDimmingActive = Boolean(
    spotlightState && !spotlightState.isClosing
  );

  // Focused breadcrumb path
  const focusedFlat = focusedNodeId ? nodeMap[focusedNodeId] : null;

  // Inspector data
  const selectedFlat = nodeMap[selectedNodeId] ?? nodeMap['rm-om'];
  const selectedNode = selectedFlat.node;
  const selectedCat = CATEGORY_META[selectedNode.category];
  const directStaff = useMemo(
    () => staff.filter((s) => s.nodeId === selectedNode.id),
    [staff, selectedNode.id]
  );

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-slate-50 dark:bg-slate-950">
      {/* Top Executive KPI + Full Hierarchy Control Bar */}
      <div className="shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5">
              <Users className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              <div>
                <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 leading-none">
                  Regional Staff
                </div>
                <div className="text-sm font-bold font-display text-slate-900 dark:text-white">
                  {kpiStats.totalStaff}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/30 px-3 py-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <div>
                <div className="text-[10px] font-medium text-emerald-700 dark:text-emerald-300 leading-none">
                  Active / Field
                </div>
                <div className="text-sm font-bold font-display text-emerald-800 dark:text-emerald-200">
                  {kpiStats.active + kpiStats.fieldDuty}{' '}
                  <span className="text-[10px] font-normal">
                    ({kpiStats.fieldDuty} field)
                  </span>
                </div>
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5">
              <Droplets className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
              <div>
                <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 leading-none">
                  WSS & Facilities
                </div>
                <div className="text-sm font-bold font-display text-slate-900 dark:text-white">
                  {kpiStats.wssCount} WSS + WTP
                </div>
              </div>
            </div>

            <div className="hidden md:flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5">
              <Building2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <div>
                <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 leading-none">
                  {focusedNodeId ? 'Focused View' : 'Visible / Total'}
                </div>
                <div className="text-sm font-bold font-display text-slate-900 dark:text-white">
                  {layout.nodes.length} / {kpiStats.totalLevels} Levels
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleReturnFullHierarchy}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${focusedNodeId === null
              ? 'border-sky-500 bg-sky-600 text-white shadow-xs'
              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-sky-400'
              }`}
          >
            <GitBranch className="h-3.5 w-3.5" />
            Full Hierarchy
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <div ref={searchContainerRef} className="relative w-52 sm:w-72">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={treeSearch}
                onFocus={() => {
                  if (treeSearch.trim().length > 0) setSearchOpen(true);
                }}
                onChange={(e) => {
                  const val = e.target.value;
                  setTreeSearch(val);
                  setSearchOpen(val.trim().length > 0);
                }}
                onKeyDown={(e) => {
                  if (!searchOpen || searchSuggestions.length === 0) {
                    if (e.key === 'Escape') setSearchOpen(false);
                    return;
                  }
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    const nextIdx =
                      (activeSuggestionIdx + 1) % searchSuggestions.length;
                    setActiveSuggestionIdx(nextIdx);
                    suggestionRefs.current[nextIdx]?.scrollIntoView({
                      block: 'nearest',
                    });
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    const nextIdx =
                      (activeSuggestionIdx - 1 + searchSuggestions.length) %
                      searchSuggestions.length;
                    setActiveSuggestionIdx(nextIdx);
                    suggestionRefs.current[nextIdx]?.scrollIntoView({
                      block: 'nearest',
                    });
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    const picked =
                      searchSuggestions[activeSuggestionIdx] ??
                      searchSuggestions[0];
                    if (picked) handleSelectSuggestion(picked.nodeId);
                  } else if (e.key === 'Escape') {
                    setSearchOpen(false);
                  }
                }}
                placeholder="Search level or staff..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 py-1.5 pl-8 pr-7 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
              />
              {treeSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setTreeSearch('');
                    setSearchOpen(false);
                  }}
                  className="absolute right-2 top-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}

              {/* Search Suggestions Dropdown */}
              {searchOpen && treeSearch.trim().length > 0 && (
                <div className="absolute right-0 top-full mt-1.5 w-80 sm:w-[440px] max-h-88 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl z-50 p-1.5">
                  {searchSuggestions.length === 0 ? (
                    <div className="px-3 py-4 text-center text-base text-slate-500 dark:text-slate-400">
                      No matching levels or staff for &quot;{treeSearch.trim()}&quot;
                    </div>
                  ) : (
                    <div className="space-y-0.5">
                      {searchSuggestions.map((item, idx) => {
                        const isActive = idx === activeSuggestionIdx;
                        const prevDepth =
                          idx > 0 ? searchSuggestions[idx - 1].depth : null;
                        const showLevelHeader = item.depth !== prevDepth;
                        const levelLabels: Record<number, string> = {
                          0: 'Level 0 • Regional Executive',
                          1: 'Level 1 • Divisions',
                          2: 'Level 2 • Sections & Area Units',
                          3: 'Level 3 • WSS & Sub-Units',
                          4: 'Level 4 • Facilities & Field Groups',
                        };
                        const levelHeaderText =
                          levelLabels[item.depth] ??
                          `Level ${item.depth} • Sub-Units`;

                        return (
                          <React.Fragment key={item.id}>
                            {showLevelHeader && (
                              <div className="px-2.5 pt-2 pb-1 text-sm font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 border-t border-slate-100 dark:border-slate-800 first:border-t-0 first:pt-1">
                                {levelHeaderText}
                              </div>
                            )}
                            <button
                              ref={(el) => {
                                suggestionRefs.current[idx] = el;
                              }}
                              type="button"
                              onMouseEnter={() => setActiveSuggestionIdx(idx)}
                              onClick={() => handleSelectSuggestion(item.nodeId)}
                              className={`w-full flex items-start justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer ${isActive
                                ? 'bg-sky-50 dark:bg-sky-950/60'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                                }`}
                            >
                              <div className="flex items-start gap-2 min-w-0">
                                {item.kind === 'level' ? (
                                  <span
                                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.dotColor}`}
                                  />
                                ) : (
                                  <Users className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                                )}
                                <div className="min-w-0">
                                  <div className="truncate text-base font-semibold text-slate-900 dark:text-white">
                                    {item.title}
                                  </div>
                                  <div className="truncate text-[15px] text-slate-500 dark:text-slate-400">
                                    {item.subtitle}
                                  </div>
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-1.5">
                                <span
                                  className={`rounded-md px-1.5 py-0.5 text-sm font-semibold ${item.kind === 'level'
                                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                                    : 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                                    }`}
                                >
                                  {item.kind === 'level' ? 'Level' : 'Staff'}
                                </span>
                                <span className="font-mono text-sm text-slate-400">
                                  {item.badge}
                                </span>
                              </div>
                            </button>
                          </React.Fragment>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setEditHierarchyMode((v) => !v)}
              title="Toggle Edit Hierarchy Mode to add, edit, move, or remove levels"
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${editHierarchyMode
                ? 'border-amber-500 bg-amber-500 text-white shadow-xs hover:bg-amber-600'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-amber-400 hover:bg-amber-50/60 dark:hover:bg-slate-700'
                }`}
            >
              <Pencil className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {editHierarchyMode ? 'Done Editing' : 'Edit Hierarchy'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onAddStaff(selectedNode.id)}
              title={`Add staff member to ${selectedNode.title}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 shadow-xs cursor-pointer transition-colors"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Add Staff</span>
            </button>

            <button
              type="button"
              onClick={() => setInspectorOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
            >
              {inspectorOpen ? (
                <>
                  <PanelRightClose className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Hide Panel</span>
                </>
              ) : (
                <>
                  <PanelRightOpen className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Inspect Node</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Focused Mode Navigation Bar (Breadcrumb + Back + Show Full Hierarchy) */}
      {focusedFlat && (
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-sky-200 dark:border-sky-900/60 bg-sky-50/80 dark:bg-sky-950/40 px-4 py-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={handleStepBackFocus}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-300 dark:border-sky-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-base font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/60 shadow-2xs cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>

            <span className="inline-flex items-center gap-1 rounded-full bg-sky-600 px-2 py-0.5 text-sm font-bold uppercase tracking-wider text-white">
              <Focus className="h-3 w-3" />
              Focused Branch
            </span>

            <nav
              aria-label="Focused Hierarchy Breadcrumb"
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
                      className={`rounded-md px-2 py-0.5 transition-colors cursor-pointer ${isLast
                        ? 'bg-sky-600 text-white font-semibold shadow-2xs'
                        : 'text-sky-800 dark:text-sky-200 hover:bg-sky-200/60 dark:hover:bg-sky-900/60 font-medium'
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
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-white px-3 py-1.5 text-base font-semibold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 shadow-xs cursor-pointer"
          >
            <GitBranch className="h-3.5 w-3.5" />
            Show Full Hierarchy
          </button>
        </div>
      )}

      {/* Main Workspace: Top-to-Bottom Large-Scale Interactive Tree Chart + Inspector */}
      <div className="relative flex flex-1 overflow-hidden">
        <div
          ref={viewportRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={() => {
            handleMouseUp();
            scheduleSpotlightClose();
          }}
          className={`relative flex-1 overflow-hidden org-canvas-grid ${isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
        >
          {/* Floating Tree Controls */}
          <div className="absolute left-3 top-3 z-20 flex flex-wrap items-center gap-2">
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
              <span className="min-w-[44px] text-center font-mono text-base font-semibold text-slate-700 dark:text-slate-200">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => {
                  dismissSpotlightImmediate();
                  userOverrodeViewportRef.current = true;
                  setZoom((z) => Math.min(1.5, +(z + 0.1).toFixed(2)));
                }}
                title="Zoom In"
                className="rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
              </button>
              <div className="mx-0.5 h-4 w-px bg-slate-200 dark:bg-slate-700" />
              <button
                type="button"
                onClick={() => centerTopRoot(1.0)}
                title="100% Large Scale Centered View"
                className="rounded-lg px-2 py-1 text-base font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/60 cursor-pointer"
              >
                100%
              </button>
              <button
                type="button"
                onClick={fitCurrentTree}
                title="Fit Current Tree in View"
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-base font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Maximize className="h-3.5 w-3.5" />
                Fit
              </button>
            </div>

            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 p-1 shadow-md backdrop-blur">
              <button
                type="button"
                onClick={expandAll}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-base font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronsUpDown className="h-3.5 w-3.5" />
                Expand All
              </button>
              <button
                type="button"
                onClick={handleReturnFullHierarchy}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-base font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronsDownUp className="h-3.5 w-3.5" />
                Top 9 Levels
              </button>
            </div>
          </div>

          {/* Exiting Level Snapshot Stage (GPU-composited slide/fade out) */}
          {exitingStage && (
            <div
              key={`exit-stage-${exitingStage.key}`}
              className={`pointer-events-none absolute inset-0 ${
                exitingStage.direction === 'down'
                  ? 'org-stage-exit-down'
                  : 'org-stage-exit-up'
              }`}
            >
              <div
                className="relative origin-top-left"
                style={{
                  width: exitingStage.layout.width,
                  height: exitingStage.layout.height,
                  transform: `translate(${exitingStage.pan.x}px, ${exitingStage.pan.y}px) scale(${exitingStage.zoom})`,
                }}
              >
                <svg
                  width={exitingStage.layout.width}
                  height={exitingStage.layout.height}
                  className="pointer-events-none absolute inset-0"
                >
                  {exitingStage.layout.edges.map((edge) => {
                    const cy = (edge.y1 + edge.y2) / 2;
                    const d = `M ${edge.x1} ${edge.y1} C ${edge.x1} ${cy}, ${edge.x2} ${cy}, ${edge.x2} ${edge.y2}`;
                    return (
                      <path
                        key={edge.id}
                        d={d}
                        fill="none"
                        className="stroke-slate-300 dark:stroke-slate-700"
                        strokeWidth={2}
                      />
                    );
                  })}
                </svg>

                {exitingStage.layout.nodes.map((item) => {
                  const cat = CATEGORY_META[item.node.category];
                  return (
                    <div
                      key={item.node.id}
                      style={{
                        left: item.x,
                        top: item.y,
                        width: NODE_W,
                        height: NODE_H,
                      }}
                      className="absolute flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-700/90 bg-white dark:bg-slate-900 shadow-sm"
                    >
                      <div className={`h-2 w-full rounded-t-2xl ${cat.accentBg}`} />
                      <div className="flex flex-1 flex-col justify-between px-3.5 py-2.5">
                        <div className="font-mono text-[15px] font-semibold text-slate-400">
                          {item.node.code}
                        </div>
                        <div className="truncate text-[17px] font-bold text-slate-900 dark:text-white">
                          {item.node.title}
                        </div>
                        <div className="text-[15px] text-slate-400">
                          {item.node.subtitle ?? ''}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Transformed Top-to-Bottom SVG + Large Node Layer */}
          <div
            key={stageEnter ? `stage-${stageEnter.key}` : 'stage-initial'}
            className={`absolute inset-0 ${
              stageEnter
                ? stageEnter.direction === 'down'
                  ? 'org-stage-enter-down'
                  : 'org-stage-enter-up'
                : ''
            }`}
          >
            <div
              className={`relative origin-top-left ${
                isDragging || suppressTransformTransitionRef.current
                  ? ''
                  : 'transition-transform duration-400 ease-[cubic-bezier(0.22,1,0.36,1)]'
              }`}
              style={{
                width: layout.width,
                height: layout.height,
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              }}
            >
            {/* Top-to-Bottom Smooth Cubic-Bezier SVG Edges */}
            <svg
              width={layout.width}
              height={layout.height}
              className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${isSpotlightDimmingActive ? 'opacity-30' : 'opacity-100'
                }`}
            >
              {layout.edges.map((edge) => {
                const isLit =
                  highlightedIds.has(edge.fromId) &&
                  highlightedIds.has(edge.toId);
                const cy = (edge.y1 + edge.y2) / 2;
                const d = `M ${edge.x1} ${edge.y1} C ${edge.x1} ${cy}, ${edge.x2} ${cy}, ${edge.x2} ${edge.y2}`;

                return (
                  <path
                    key={edge.id}
                    d={d}
                    fill="none"
                    className={
                      isLit
                        ? 'stroke-sky-500 dark:stroke-sky-400 transition-all duration-300'
                        : 'stroke-slate-300 dark:stroke-slate-700 transition-all duration-300'
                    }
                    strokeWidth={isLit ? 3 : 2}
                  />
                );
              })}
            </svg>

            {/* Exiting Unrelated Branch Nodes (Fade Out Smoothly) */}
            {exitingNodes.map((item) => (
              <div
                key={`exit-${item.node.id}`}
                style={{
                  left: item.x,
                  top: item.y,
                  width: NODE_W,
                  height: NODE_H,
                }}
                className="org-node-exit absolute rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 p-3 shadow-sm"
              >
                <div className="truncate text-base font-bold text-slate-600 dark:text-slate-300">
                  {item.node.title}
                </div>
              </div>
            ))}

            {/* Active Large-Scale Interactive Node Cards */}
            {layout.nodes.map((item) => {
              const { node, x, y, isExpanded } = item;
              const isSelected = selectedNodeId === node.id;
              const isFocused = focusedNodeId === node.id;
              const isHighlighted = highlightedIds.has(node.id);
              const directCount = counts.direct[node.id] ?? 0;
              const subtreeCount = counts.subtree[node.id] ?? 0;
              const spotlightDimmed =
                isSpotlightDimmingActive && spotlightState?.nodeId !== node.id;

              return (
                <OrgNodeCard
                  key={node.id}
                  node={node}
                  variant="large"
                  directCount={directCount}
                  subtreeCount={subtreeCount}
                  isSelected={isSelected}
                  isExpanded={isExpanded}
                  isFocused={isFocused}
                  isHighlighted={isHighlighted}
                  isEntering={enteringNodeIds.has(node.id)}
                  dimmed={spotlightDimmed}
                  editMode={editHierarchyMode}
                  style={{
                    left: x,
                    top: y,
                    width: NODE_W,
                    height: NODE_H,
                  }}
                  onSelect={(id) => {
                    dismissSpotlightImmediate();
                    onSelectNode(id);
                    setInspectorOpen(true);
                  }}
                  onToggleExpand={toggleExpandNode}
                  onEditLevel={(id) => {
                    dismissSpotlightImmediate();
                    onSelectNode(id);
                    onEditLevel(id);
                  }}
                  onAddSubLevel={(id) => {
                    dismissSpotlightImmediate();
                    onSelectNode(id);
                    onAddLevel(id);
                  }}
                  onMouseEnter={handleNodeMouseEnter}
                  onMouseLeave={scheduleSpotlightClose}
                  onExpandControlEnter={handleExpandControlEnter}
                />
              );
            })}
            </div>
          </div>

          {/* 2.1x-2.3x Unclipped Viewport-Clamped Hover Spotlight Overlay */}
          {spotlightState && spotlightNode && (
            <NodeSpotlightOverlay
              node={spotlightNode}
              anchorRect={spotlightState.anchorRect}
              viewportSize={viewportSize}
              directCount={counts.direct[spotlightNode.id] ?? 0}
              subtreeCount={counts.subtree[spotlightNode.id] ?? 0}
              directStaff={spotlightDirectStaff}
              isClosing={spotlightState.isClosing}
              isFocused={focusedNodeId === spotlightNode.id}
              onMouseEnter={handleSpotlightMouseEnter}
              onMouseLeave={scheduleSpotlightClose}
              onSelect={(id) => {
                dismissSpotlightImmediate();
                onSelectNode(id);
                setInspectorOpen(true);
              }}
              onFocusNode={(id) => enterFocusedMode(id)}
            />
          )}
        </div>

        {/* Right Node & Staff Inspector Drawer */}
        {inspectorOpen && (
          <aside className="w-full sm:w-[440px] shrink-0 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col z-30 shadow-xl">
            <div className="border-b border-slate-200 dark:border-slate-800 p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-block h-2 w-2 rounded-full ${selectedCat.dotColor}`}
                    />
                    <span className="font-mono text-sm font-semibold text-slate-500 dark:text-slate-400">
                      {selectedNode.code}
                    </span>
                  </div>
                  <h2 className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white leading-snug">
                    {selectedNode.title}
                  </h2>
                  {selectedNode.subtitle && (
                    <p className="text-base text-slate-500 dark:text-slate-400">
                      {selectedNode.subtitle}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setInspectorOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {selectedNode.location && (
                <div className="flex items-center gap-1 text-[15px] text-slate-500 dark:text-slate-400">
                  <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                  <span className="truncate">{selectedNode.location}</span>
                </div>
              )}

              {/* Clickable Mini Breadcrumb */}
              <div className="flex flex-wrap items-center gap-1 text-sm text-slate-400">
                {selectedFlat.pathIds.map((pid, i) => (
                  <React.Fragment key={pid}>
                    {i > 0 && <ChevronRight className="h-3 w-3" />}
                    <button
                      type="button"
                      onClick={() =>
                        pid === 'rm-om'
                          ? handleReturnFullHierarchy()
                          : enterFocusedMode(pid)
                      }
                      className={`hover:text-sky-600 cursor-pointer ${pid === selectedNode.id
                        ? 'font-semibold text-sky-600 dark:text-sky-400'
                        : ''
                        }`}
                    >
                      {selectedFlat.pathTitles[i]}
                    </button>
                  </React.Fragment>
                ))}
              </div>

              {/* Hierarchy Level Actions */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onAddLevel(selectedNode.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/40 px-2.5 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/60 cursor-pointer transition-colors"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  + Sub-Level
                </button>
                <button
                  type="button"
                  onClick={() => onEditLevel(selectedNode.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-amber-400 hover:text-amber-700 dark:hover:text-amber-300 cursor-pointer transition-colors"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit / Move Level
                </button>
              </div>
            </div>

            {/* Inspector Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-[15px] font-semibold uppercase tracking-wider text-slate-500">
                    Staff Details ({directStaff.length})
                  </h3>
                  {directStaff.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onAddStaff(selectedNode.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-0.5 text-sm font-semibold text-sky-600 dark:text-sky-400 hover:border-sky-400 cursor-pointer transition-colors"
                    >
                      <UserPlus className="h-3 w-3" />
                      Add
                    </button>
                  )}
                </div>
                {directStaff.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-4 text-center space-y-2.5">
                    <div className="text-base text-slate-500">
                      No staff assigned directly to this level.
                    </div>
                    <button
                      type="button"
                      onClick={() => onAddStaff(selectedNode.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-base font-semibold text-white hover:bg-sky-700 shadow-xs cursor-pointer transition-colors"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Add Staff to This Level
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {directStaff.map((member) => (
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
