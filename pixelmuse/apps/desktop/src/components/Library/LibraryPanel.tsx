import { useTranslation } from 'react-i18next'
import { PlusIcon, ImageIcon } from 'lucide-react'
import { useProjectStore } from '../../stores/projectStore'
import { createProject, listProjects } from '../../lib/tauri'
import { useEffect } from 'react'

export function LibraryPanel() {
  const { t } = useTranslation()
  const { projects, currentProjectId, setProjects, setCurrentProject, addProject } =
    useProjectStore()

  useEffect(() => {
    listProjects()
      .then((ps) => {
        setProjects(ps)
        if (ps.length > 0 && !currentProjectId) {
          setCurrentProject(ps[0].id)
        }
      })
      .catch(() => {})
  }, [setProjects, currentProjectId, setCurrentProject])

  async function handleNewProject() {
    try {
      const project = await createProject(t('library.untitled'))
      addProject(project)
      setCurrentProject(project.id)
    } catch {
      // Tauri not available in browser preview
    }
  }

  return (
    <div className="flex flex-col h-full bg-[hsl(var(--muted))] border-e border-border">
      <div className="flex items-center justify-between px-3 py-3 border-b border-border">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {t('library.title')}
        </span>
        <button
          onClick={handleNewProject}
          title={t('library.newProject')}
          className="p-1 rounded hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
        >
          <PlusIcon size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 text-muted-foreground text-xs text-center gap-2 px-4">
            <ImageIcon size={24} className="opacity-40" />
            <span>{t('library.noProjects')}</span>
            <span className="opacity-60">{t('library.dropHint')}</span>
          </div>
        ) : (
          projects.map((p) => (
            <button
              key={p.id}
              onClick={() => setCurrentProject(p.id)}
              className={`w-full text-start px-3 py-2 rounded text-sm transition-colors ${
                currentProjectId === p.id
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-accent text-foreground'
              }`}
            >
              <div className="font-medium truncate">{p.name}</div>
              <div className="text-xs opacity-60 mt-0.5">
                {new Date(p.createdAt * 1000).toLocaleDateString()}
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  )
}
