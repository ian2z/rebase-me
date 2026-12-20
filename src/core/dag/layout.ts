import type { RepoState } from '../types';
import { getAncestors } from './helpers';

export interface GraphNode {
  id: string;
  shortId: string;
  message: string;
  parents: string[];
  lane: number;
  row: number;
  x: number;
  y: number;
  color: string;
  branches: string[];
  isHead: boolean;
  isDetachedHead: boolean;
  isMerge: boolean;
}

export interface GraphEdge {
  id: string;
  fromId: string;
  toId: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  path: string;
}

export interface GraphLayout {
  nodes: GraphNode[];
  edges: GraphEdge[];
  width: number;
  height: number;
  laneCount: number;
}

const LANE_COLORS = [
  '#58a6ff', // main / blue
  '#3fb950', // feat / green
  '#a371f7', // develop / purple
  '#d29922', // fix / amber
  '#f778ba', // extra / pink
];

export const ROW_HEIGHT = 64;
export const LANE_WIDTH = 34;
export const PADDING_LEFT = 28;
export const PADDING_TOP = 36;

function colorForBranch(branchName: string, lane: number): string {
  if (branchName === 'main' || branchName === 'master') return '#58a6ff';
  if (branchName === 'develop') return '#a371f7';
  if (branchName.startsWith('feat/')) return '#3fb950';
  if (branchName.startsWith('fix/') || branchName.startsWith('hotfix/')) {
    return '#d29922';
  }
  return LANE_COLORS[lane % LANE_COLORS.length];
}

/**
 * Pure DAG layout calculator for the SVG GitGraph component.
 * Orders commits reverse-topologically (newest at top), assigns fixed lanes
 * (main always on lane 0), and computes cubic Bézier paths for cross-lane edges.
 */
export function computeGraphLayout(state: RepoState): GraphLayout {
  const commits = state.commits;
  const allIds = Object.keys(commits);
  if (allIds.length === 0) {
    return { nodes: [], edges: [], width: 200, height: 120, laneCount: 1 };
  }

  // Build reverse-topological order (children before parents, newest timestamp first)
  const inDegree = new Map<string, number>();
  const children = new Map<string, string[]>();
  for (const id of allIds) {
    inDegree.set(id, 0);
    children.set(id, []);
  }
  for (const id of allIds) {
    for (const parentId of commits[id].parents) {
      if (commits[parentId]) {
        inDegree.set(parentId, (inDegree.get(parentId) ?? 0) + 1);
        children.get(parentId)!.push(id);
      }
    }
  }

  const ready: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) ready.push(id);
  }

  const orderedIds: string[] = [];
  while (ready.length > 0) {
    ready.sort(
      (a, b) => (commits[b]?.timestamp ?? 0) - (commits[a]?.timestamp ?? 0)
    );
    const current = ready.shift()!;
    orderedIds.push(current);
    for (const parentId of commits[current].parents) {
      if (!commits[parentId]) continue;
      const nextDeg = (inDegree.get(parentId) ?? 1) - 1;
      inDegree.set(parentId, nextDeg);
      if (nextDeg === 0) ready.push(parentId);
    }
  }

  // Append any remaining commits defensively
  for (const id of allIds) {
    if (!orderedIds.includes(id)) orderedIds.push(id);
  }

  // Assign lanes: main/master always lane 0
  const branchLane = new Map<string, number>();
  const branchOrder = Object.keys(state.branches).sort((a, b) => {
    if (a === 'main' || a === 'master') return -1;
    if (b === 'main' || b === 'master') return 1;
    if (a === 'develop') return -1;
    if (b === 'develop') return 1;
    return a.localeCompare(b);
  });

  let nextLane = 0;
  for (const br of branchOrder) {
    if (br === 'main' || br === 'master') {
      branchLane.set(br, 0);
      if (nextLane === 0) nextLane = 1;
    } else {
      if (nextLane === 0) nextLane = 1;
      branchLane.set(br, nextLane++);
    }
  }
  if (nextLane === 0) nextLane = 1;

  // Map commits to lanes prioritizing main first, then branch ancestry
  const commitLane = new Map<string, number>();
  const commitColor = new Map<string, string>();

  const mainTip = state.branches['main'] ?? state.branches['master'];
  if (mainTip && commits[mainTip]) {
    const mainAncestors = getAncestors(commits, mainTip);
    for (const id of mainAncestors.keys()) {
      commitLane.set(id, 0);
      commitColor.set(id, '#58a6ff');
    }
  }

  for (const br of branchOrder) {
    const tip = state.branches[br];
    const lane = branchLane.get(br) ?? 0;
    const color = colorForBranch(br, lane);
    if (!tip || !commits[tip]) continue;
    const anc = getAncestors(commits, tip);
    for (const id of anc.keys()) {
      if (!commitLane.has(id)) {
        commitLane.set(id, lane);
        commitColor.set(id, color);
      }
    }
  }

  // Map orphaned/detached commits to first parent's lane or a new lane
  for (const id of orderedIds) {
    if (!commitLane.has(id)) {
      const lane = nextLane++;
      commitLane.set(id, lane);
      commitColor.set(id, LANE_COLORS[lane % LANE_COLORS.length]);
    }
  }

  const headCommitId =
    state.head.type === 'detached'
      ? state.head.commitId
      : state.branches[state.head.ref];

  const branchesByCommit = new Map<string, string[]>();
  for (const [br, cid] of Object.entries(state.branches).sort()) {
    const list = branchesByCommit.get(cid) ?? [];
    list.push(br);
    branchesByCommit.set(cid, list);
  }

  const nodeMap = new Map<string, GraphNode>();
  const nodes: GraphNode[] = orderedIds.map((id, row) => {
    const commit = commits[id];
    const lane = commitLane.get(id) ?? 0;
    const x = PADDING_LEFT + lane * LANE_WIDTH;
    const y = PADDING_TOP + row * ROW_HEIGHT;
    const color = commitColor.get(id) ?? LANE_COLORS[lane % LANE_COLORS.length];
    const node: GraphNode = {
      id,
      shortId: id.slice(0, 7),
      message: commit.message,
      parents: commit.parents,
      lane,
      row,
      x,
      y,
      color,
      branches: branchesByCommit.get(id) ?? [],
      isHead: id === headCommitId,
      isDetachedHead: state.head.type === 'detached' && id === headCommitId,
      isMerge: commit.parents.length > 1,
    };
    nodeMap.set(id, node);
    return node;
  });

  const edges: GraphEdge[] = [];
  for (const node of nodes) {
    node.parents.forEach((parentId, pIdx) => {
      const parent = nodeMap.get(parentId);
      if (!parent) return;

      const isCrossLane = node.lane !== parent.lane;
      const edgeColor =
        pIdx > 0 ? parent.color : isCrossLane ? node.color : node.color;

      let path: string;
      if (!isCrossLane) {
        path = `M ${node.x} ${node.y} L ${parent.x} ${parent.y}`;
      } else {
        const midY = (node.y + parent.y) / 2;
        path = `M ${node.x} ${node.y} C ${node.x} ${midY}, ${parent.x} ${midY}, ${parent.x} ${parent.y}`;
      }

      edges.push({
        id: `${node.id}->${parent.id}`,
        fromId: node.id,
        toId: parent.id,
        fromX: node.x,
        fromY: node.y,
        toX: parent.x,
        toY: parent.y,
        color: edgeColor,
        path,
      });
    });
  }

  const maxLane = Math.max(...nodes.map((n) => n.lane), 0);
  const laneCount = maxLane + 1;

  return {
    nodes,
    edges,
    width: PADDING_LEFT * 2 + maxLane * LANE_WIDTH + 20,
    height: PADDING_TOP * 2 + Math.max(nodes.length - 1, 0) * ROW_HEIGHT,
    laneCount,
  };
}
