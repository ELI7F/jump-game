import { create } from 'zustand'

export interface Project {
  id: string
  name: string
  createdAt: number
  thumbnailPath?: string | null
}

export interface Version {
  id: string
  projectId: string
  parentVersionId: string | null
  prompt: string
  imagePath: string
  provider: string
  createdAt: number
}

interface ProjectState {
  projects: Project[]
  currentProjectId: string | null
  currentVersionId: string | null
  currentImagePath: string | null
  currentImageDataUrl: string | null
  setProjects: (projects: Project[]) => void
  setCurrentProject: (id: string | null) => void
  setCurrentVersion: (id: string | null) => void
  setCurrentImage: (path: string | null, dataUrl: string | null) => void
  addProject: (project: Project) => void
}

export const useProjectStore = create<ProjectState>((set) => ({
  projects: [],
  currentProjectId: null,
  currentVersionId: null,
  currentImagePath: null,
  currentImageDataUrl: null,
  setProjects: (projects) => set({ projects }),
  setCurrentProject: (id) => set({ currentProjectId: id }),
  setCurrentVersion: (id) => set({ currentVersionId: id }),
  setCurrentImage: (path, dataUrl) =>
    set({ currentImagePath: path, currentImageDataUrl: dataUrl }),
  addProject: (project) =>
    set((state) => ({ projects: [project, ...state.projects] })),
}))
