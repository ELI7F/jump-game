import { useRef, useEffect, useState, useCallback } from 'react'
import { Stage, Layer, Image as KonvaImage } from 'react-konva'
import { useTranslation } from 'react-i18next'
import { ImageIcon, FolderOpenIcon, DownloadIcon, MaximizeIcon, ZoomInIcon, ZoomOutIcon, RotateCcwIcon } from 'lucide-react'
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
  const { currentImageDataUrl, setCurrentImage } = useProjectStore()
  const containerRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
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

  function loadFileAsDataUrl(file: File) {
    const reader = new FileReader()
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string
      if (dataUrl) setCurrentImage(file.name, dataUrl)
    }
    reader.readAsDataURL(file)
  }

  function handleFileInput(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    loadFileAsDataUrl(file)
    e.target.value = ''
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (!file) return
    loadFileAsDataUrl(file)
  }

  function downloadImage() {
    if (!currentImageDataUrl) return
    const a = document.createElement('a')
    a.href = currentImageDataUrl
    a.download = `pixelmuse-${Date.now()}.png`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  function resetZoom() {
    if (image) fitImage(image, size)
  }

  function zoomIn() {
    setTransform((t) => ({ ...t, scale: Math.min(t.scale * 1.3, 20) }))
  }

  function zoomOut() {
    setTransform((t) => ({ ...t, scale: Math.max(t.scale / 1.3, 0.05) }))
  }

  return (
    <div
      ref={containerRef}
      className="w-full h-full relative overflow-hidden bg-[#0f1117] select-none"
      style={{ cursor: isPanning.current ? 'grabbing' : 'default' }}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onDrop={handleDrop}
      onDragOver={(e) => e.preventDefault()}
    >
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
        className="hidden"
        onChange={handleFileInput}
      />

      {!image ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4">
          <ImageIcon size={56} className="text-white opacity-15" />
          <p className="text-sm text-white/40">{t('canvas.dropImage')}</p>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 text-sm font-medium bg-white/10 hover:bg-white/20 border border-white/20 rounded-lg px-4 py-2 text-white transition-colors"
          >
            <FolderOpenIcon size={15} />
            {t('canvas.openFile')}
          </button>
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

      {/* Canvas toolbar — shown when image is loaded */}
      {image && (
        <div className="absolute top-3 start-1/2 -translate-x-1/2 flex items-center gap-1 bg-background/90 backdrop-blur border border-border rounded-xl px-2 py-1.5 shadow-lg">
          {/* Load new image */}
          <button
            onClick={() => fileInputRef.current?.click()}
            title="טען תמונה חדשה"
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-accent px-2 py-1 rounded-lg transition-colors"
          >
            <FolderOpenIcon size={13} />
            <span className="hidden sm:inline">פתח</span>
          </button>

          <div className="w-px h-4 bg-border mx-0.5" />

          {/* Zoom out */}
          <button
            onClick={zoomOut}
            title="הקטן"
            className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition-colors"
          >
            <ZoomOutIcon size={14} />
          </button>

          {/* Zoom % — click to reset */}
          <button
            onClick={resetZoom}
            title="אפס זום"
            className="text-xs text-foreground tabular-nums w-12 text-center hover:bg-accent rounded-lg py-1 transition-colors"
          >
            {Math.round(transform.scale * 100)}%
          </button>

          {/* Zoom in */}
          <button
            onClick={zoomIn}
            title="הגדל"
            className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition-colors"
          >
            <ZoomInIcon size={14} />
          </button>

          {/* Fit to screen */}
          <button
            onClick={resetZoom}
            title="התאם למסך"
            className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition-colors"
          >
            <MaximizeIcon size={14} />
          </button>

          <div className="w-px h-4 bg-border mx-0.5" />

          {/* Download */}
          <button
            onClick={downloadImage}
            title="הורד תמונה"
            className="flex items-center gap-1.5 text-xs font-medium bg-primary hover:bg-primary/90 text-primary-foreground px-3 py-1 rounded-lg transition-colors"
          >
            <DownloadIcon size={13} />
            <span>הורד</span>
          </button>
        </div>
      )}
    </div>
  )
}
