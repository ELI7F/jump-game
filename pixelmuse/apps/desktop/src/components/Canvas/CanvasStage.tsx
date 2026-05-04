import { useRef, useEffect, useState, useCallback } from 'react'
import { Stage, Layer, Image as KonvaImage } from 'react-konva'
import { useTranslation } from 'react-i18next'
import { ImageIcon } from 'lucide-react'
import { useProjectStore } from '../../stores/projectStore'

interface StageSize {
  width: number
  height: number
}

interface Transform {
  x: number
  y: number
  scale: number
}

export function CanvasStage() {
  const { t } = useTranslation()
  const { currentImageDataUrl } = useProjectStore()
  const containerRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<StageSize>({ width: 800, height: 600 })
  const [transform, setTransform] = useState<Transform>({ x: 0, y: 0, scale: 1 })
  const [image, setImage] = useState<HTMLImageElement | null>(null)
  const isPanning = useRef(false)
  const lastPointer = useRef({ x: 0, y: 0 })

  useEffect(() => {
    if (!containerRef.current) return
    const ro = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect
      setSize({ width, height })
    })
    ro.observe(containerRef.current)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (!currentImageDataUrl) {
      setImage(null)
      return
    }
    const img = new window.Image()
    img.src = currentImageDataUrl
    img.onload = () => {
      setImage(img)
      fitImage(img, size)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentImageDataUrl])

  const fitImage = useCallback(
    (img: HTMLImageElement, stageSize: StageSize) => {
      const scaleX = stageSize.width / img.width
      const scaleY = stageSize.height / img.height
      const scale = Math.min(scaleX, scaleY) * 0.9
      setTransform({
        x: (stageSize.width - img.width * scale) / 2,
        y: (stageSize.height - img.height * scale) / 2,
        scale,
      })
    },
    [],
  )

  function handleWheel(e: React.WheelEvent) {
    e.preventDefault()
    const scaleBy = 1.08
    const stage = e.currentTarget.getBoundingClientRect()
    const pointerX = e.clientX - stage.left
    const pointerY = e.clientY - stage.top
    const newScale =
      e.deltaY < 0
        ? transform.scale * scaleBy
        : transform.scale / scaleBy
    const clamped = Math.min(Math.max(newScale, 0.05), 20)
    setTransform((t) => ({
      scale: clamped,
      x: pointerX - (pointerX - t.x) * (clamped / t.scale),
      y: pointerY - (pointerY - t.y) * (clamped / t.scale),
    }))
  }

  function handleMouseDown(e: React.MouseEvent) {
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      isPanning.current = true
      lastPointer.current = { x: e.clientX, y: e.clientY }
    }
  }

  function handleMouseMove(e: React.MouseEvent) {
    if (!isPanning.current) return
    const dx = e.clientX - lastPointer.current.x
    const dy = e.clientY - lastPointer.current.y
    lastPointer.current = { x: e.clientX, y: e.clientY }
    setTransform((t) => ({ ...t, x: t.x + dx, y: t.y + dy }))
  }

  function handleMouseUp() {
    isPanning.current = false
  }

  return (
    <div
      ref={containerRef}
      className="flex-1 relative overflow-hidden bg-[#0f1117] select-none"
      style={{ cursor: isPanning.current ? 'grabbing' : 'default' }}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {!image ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground gap-3">
          <ImageIcon size={48} className="opacity-20" />
          <span className="text-sm opacity-60">{t('canvas.dropImage')}</span>
        </div>
      ) : (
        <Stage width={size.width} height={size.height}>
          <Layer>
            <KonvaImage
              image={image}
              x={transform.x}
              y={transform.y}
              scaleX={transform.scale}
              scaleY={transform.scale}
            />
          </Layer>
        </Stage>
      )}

      {image && (
        <div className="absolute bottom-3 end-3 bg-background/80 text-xs px-2 py-1 rounded border border-border text-muted-foreground backdrop-blur">
          {Math.round(transform.scale * 100)}%
        </div>
      )}
    </div>
  )
}
