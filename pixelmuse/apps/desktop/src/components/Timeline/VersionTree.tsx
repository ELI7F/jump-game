import { useTranslation } from 'react-i18next'
import { GitBranchIcon } from 'lucide-react'
import type { VersionNode } from '../../stores/historyStore'
import { useHistoryStore } from '../../stores/historyStore'
import { useProjectStore } from '../../stores/projectStore'

interface NodeProps {
  node: VersionNode
  depth: number
}

function VersionNodeItem({ node, depth }: NodeProps) {
  const { t } = useTranslation()
  const { currentVersionId, setCurrentVersionId } = useHistoryStore()
  const { setCurrentImage } = useProjectStore()
  const isCurrent = node.id === currentVersionId

  function handleClick() {
    setCurrentVersionId(node.id)
    setCurrentImage(node.imagePath, null)
  }

  return (
    <div style={{ paddingInlineStart: `${depth * 12}px` }}>
      <button
        onClick={handleClick}
        className={`w-full text-start px-2 py-1.5 rounded text-xs transition-colors flex items-start gap-2 ${
          isCurrent
            ? 'bg-primary text-primary-foreground'
            : 'hover:bg-accent text-foreground'
        }`}
      >
        <span className="mt-0.5 shrink-0">
          {node.children.length > 1 ? (
            <GitBranchIcon size={12} />
          ) : (
            <span className="inline-block w-3 h-3 rounded-full border-2 border-current opacity-60" />
          )}
        </span>
        <span className="flex-1 min-w-0">
          <span className="block truncate">
            {node.prompt || t('timeline.root')}
          </span>
          {isCurrent && (
            <span className="text-[10px] opacity-70">{t('timeline.current')}</span>
          )}
          <span className="text-[10px] opacity-50 block">{node.provider}</span>
        </span>
      </button>
      {node.children.map((child) => (
        <VersionNodeItem key={child.id} node={child} depth={depth + 1} />
      ))}
    </div>
  )
}

export function VersionTree() {
  const { t } = useTranslation()
  const { versionTree } = useHistoryStore()

  if (versionTree.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-muted-foreground text-xs opacity-60 text-center px-4">
        {t('timeline.title')} — {t('canvas.noImage')}
      </div>
    )
  }

  return (
    <div className="p-2 space-y-0.5 overflow-y-auto h-full">
      {versionTree.map((node) => (
        <VersionNodeItem key={node.id} node={node} depth={0} />
      ))}
    </div>
  )
}
