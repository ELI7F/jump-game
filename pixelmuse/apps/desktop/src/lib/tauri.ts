import { invoke } from '@tauri-apps/api/core'
import type { Project, Version } from '../stores/projectStore'
import type { VersionNode } from '../stores/historyStore'
import type { RoutingMode } from '../stores/settingsStore'

export interface EditRequest {
  prompt: string
  imageB64: string
  projectId: string
  parentVersionId: string | null
  maskB64?: string | null
}

export interface EditResult {
  version: Version
  imageB64: string
  provider: string
  latencyMs: number
}

export async function createProject(name: string): Promise<Project> {
  return invoke<Project>('create_project', { name })
}

export async function listProjects(): Promise<Project[]> {
  return invoke<Project[]>('list_projects')
}

export async function addVersion(
  projectId: string,
  parentVersionId: string | null,
  prompt: string,
  imagePath: string,
  provider: string,
): Promise<Version> {
  return invoke<Version>('add_version', {
    projectId,
    parentVersionId,
    prompt,
    imagePath,
    provider,
  })
}

export async function getVersionTree(projectId: string): Promise<VersionNode[]> {
  return invoke<VersionNode[]>('get_version_tree', { projectId })
}

export async function editImage(req: EditRequest & { provider?: string }): Promise<EditResult> {
  return invoke<EditResult>('edit_image', {
    prompt: req.prompt,
    imageB64: req.imageB64,
    projectId: req.projectId,
    parentVersionId: req.parentVersionId,
    maskB64: req.maskB64 ?? null,
    forceProvider: req.provider ?? null,
  })
}

export async function setApiKey(provider: string, key: string): Promise<void> {
  return invoke<void>('set_api_key', { provider, key })
}

export async function getApiKey(provider: string): Promise<string | null> {
  return invoke<string | null>('get_api_key', { provider })
}

export async function setRoutingMode(mode: RoutingMode): Promise<void> {
  return invoke<void>('set_routing_mode', { mode })
}

export async function exportImage(
  imagePath: string,
  format: 'png' | 'jpg' | 'webp',
  scale: number,
): Promise<string> {
  return invoke<string>('export_image', { imagePath, format, scale })
}

export async function wipeAllData(): Promise<void> {
  return invoke<void>('wipe_all_data')
}
