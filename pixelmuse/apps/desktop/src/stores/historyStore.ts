import { create } from 'zustand'
import type { Version } from './projectStore'

export interface VersionNode extends Version {
  children: VersionNode[]
}

interface HistoryState {
  versionTree: VersionNode[]
  currentVersionId: string | null
  setVersionTree: (tree: VersionNode[]) => void
  setCurrentVersionId: (id: string | null) => void
  addVersion: (version: Version) => void
}

function insertVersion(tree: VersionNode[], version: Version): VersionNode[] {
  if (!version.parentVersionId) {
    return [...tree, { ...version, children: [] }]
  }
  return tree.map((node) => {
    if (node.id === version.parentVersionId) {
      return { ...node, children: [...node.children, { ...version, children: [] }] }
    }
    return { ...node, children: insertVersion(node.children, version) }
  })
}

export const useHistoryStore = create<HistoryState>((set) => ({
  versionTree: [],
  currentVersionId: null,
  setVersionTree: (tree) => set({ versionTree: tree }),
  setCurrentVersionId: (id) => set({ currentVersionId: id }),
  addVersion: (version) =>
    set((state) => ({
      versionTree: insertVersion(state.versionTree, version),
      currentVersionId: version.id,
    })),
}))
