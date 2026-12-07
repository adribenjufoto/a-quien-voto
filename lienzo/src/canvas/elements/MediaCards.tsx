import { useState } from 'react'
import { ArrowUpRight, Download, FileText, Image as ImageIcon, ImageOff, Play, Repeat } from 'lucide-react'
import { useAssetUrl, useOnline } from '../../lib/hooks'
import { updateData } from '../../store/actions'
import { useApp } from '../../store/appStore'
import { useBoard } from '../../store/boardStore'
import { formatBytes, hostOf } from '../../lib/text'
import { fetchYouTubeTitle, parseYouTubeId, youTubeThumb, youTubeWatch } from '../../lib/youtube'
import { AutoText, ColorTab } from './TextCards'
import type { CardProps } from './types'
import { PdfCard } from './PdfCard'
import { isPdf } from '../../lib/pdf'

const stopEditing = () => useBoard.getState().setEditing(null)
const openExternal = (url: string) => void useApp.getState().platform?.openExternal(url)

function Caption({ id, value, editing, field = 'caption' }: { id: string; value: string; editing: boolean; field?: string }) {
  if (editing)
    return (
      <div className="px-3 pt-2 pb-2.5">
        <AutoText value={value} placeholder="Pie de foto" onChange={(v) => updateData(id, { [field]: v }, field)} onEnter={stopEditing} className="text-[13.5px] text-ink-2" />
      </div>
    )
  if (!value) return null
  return <div className="px-3 pt-2 pb-2.5 text-[13.5px] leading-snug text-ink-2">{value}</div>
}

export function ImageCard({ el, editing }: CardProps<'image'>) {
  const { url, missing } = useAssetUrl(el.data.assetId)
  const ratio = el.data.naturalW && el.data.naturalH ? el.data.naturalH / el.data.naturalW : 0.66
  return (
    <div className="card relative overflow-hidden">
      <ColorTab color={el.color} />
      <div className="relative w-full bg-paper-2" style={{ aspectRatio: `${1} / ${ratio}` }}>
        {url && <img src={url} alt={el.data.caption} draggable={false} className="absolute inset-0 h-full w-full object-cover" />}
        {missing && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-ink-3">
            <ImageOff size={20} />
            <span className="meta">Archivo no encontrado</span>
          </div>
        )}
      </div>
      <Caption id={el.id} value={el.data.caption} editing={editing} />
    </div>
  )
}

export function VideoCard({ el, editing }: CardProps<'video'>) {
  const { url, missing } = useAssetUrl(el.data.assetId)
  const loop = !!el.data.loop
  return (
    <div className="card relative overflow-hidden">
      <ColorTab color={el.color} />
      <div className="group/vid relative aspect-video w-full bg-black" data-no-drag={loop ? undefined : true}>
        {url &&
          (loop ? (
            // GIF-like: muted, looping, no controls (the card can be dragged from the video)
            <video key="loop" src={url} autoPlay muted loop playsInline preload="auto" className="pointer-events-none h-full w-full object-cover" />
          ) : (
            // `#t=0.1` makes every engine (also WebKit on macOS) paint a frame instead of black
            <video key="ctl" src={`${url}#t=0.1`} controls playsInline preload="metadata" className="h-full w-full" />
          ))}
        {missing && <div className="meta flex h-full items-center justify-center text-white/60">Vídeo no encontrado</div>}
        {url && (
          <button
            data-no-drag
            title={loop ? 'Mostrar un fotograma con controles' : 'Reproducir en bucle (sin sonido)'}
            onClick={() => updateData(el.id, { loop: !loop })}
            className="absolute top-2 right-2 flex h-7 items-center gap-1.5 rounded-full bg-black/60 px-2.5 text-[12px] text-white opacity-0 transition group-hover/vid:opacity-100 hover:bg-black/80"
          >
            {loop ? <ImageIcon size={13} /> : <Repeat size={13} />}
            {loop ? 'Fotograma' : 'En bucle'}
          </button>
        )}
      </div>
      <Caption id={el.id} value={el.data.caption} editing={editing} />
    </div>
  )
}

export function FileCard(props: CardProps<'file'>) {
  const { el } = props
  if (isPdf(el.data.name, el.data.mime)) return <PdfCard {...props} />
  const ext = el.data.name.split('.').pop()?.toUpperCase().slice(0, 4) ?? 'FILE'
  const app = useApp.getState
  return (
    <div className="card relative flex items-center gap-3 p-3">
      <ColorTab color={el.color} />
      <div className="relative flex h-12 w-10 shrink-0 items-end justify-center rounded-none border border-rule-2 bg-surface-2 pb-1">
        <FileText size={14} className="absolute top-2 text-ink-3" />
        <span className="font-sans tabular-nums text-[8px] font-semibold text-ink-2">{ext}</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[14.5px] font-medium">{el.data.name || 'Archivo'}</div>
        <div className="meta mt-0.5">{formatBytes(el.data.size)}</div>
      </div>
      <div className="flex gap-0.5">
        <button
          data-no-drag
          title="Abrir"
          className="flex h-7 w-7 items-center justify-center rounded-none text-ink-3 hover:bg-ink/[0.06] hover:text-ink"
          onClick={() => void app().platform?.openAsset(el.data.assetId, el.data.mime)}
        >
          <ArrowUpRight size={14} />
        </button>
        <button
          data-no-drag
          title="Guardar una copia"
          className="flex h-7 w-7 items-center justify-center rounded-none text-ink-3 hover:bg-ink/[0.06] hover:text-ink"
          onClick={async () => {
            const p = app().platform
            const bytes = await p?.assets.get(el.data.assetId)
            if (p && bytes) await p.saveFile(el.data.name, bytes)
          }}
        >
          <Download size={14} />
        </button>
      </div>
    </div>
  )
}

export function LinkCard({ el, editing }: CardProps<'link'>) {
  const host = el.data.url ? hostOf(el.data.url) : ''
  if (editing || !el.data.url)
    return (
      <div className="card relative space-y-2 p-3.5">
        <ColorTab color={el.color} />
        <div className="meta">Enlace</div>
        <input
          autoFocus={!el.data.url}
          data-no-drag
          className="field text-[14.5px]"
          placeholder="https://…"
          value={el.data.url}
          onChange={(e) => updateData<'link'>(el.id, { url: e.target.value.trim() }, 'url')}
          onKeyDown={(e) => e.key === 'Enter' && stopEditing()}
        />
        <input data-no-drag className="field text-[14.5px] font-medium" placeholder="Título" value={el.data.title} onChange={(e) => updateData<'link'>(el.id, { title: e.target.value }, 'title')} onKeyDown={(e) => e.key === 'Enter' && stopEditing()} />
        <AutoText value={el.data.description} placeholder="Notas sobre este enlace" onChange={(v) => updateData<'link'>(el.id, { description: v }, 'description')} className="text-[13.5px] text-ink-2" />
      </div>
    )
  return (
    <div className="card group/link relative p-3.5">
      <ColorTab color={el.color} />
      <div className="flex items-center gap-2">
        <div className="flex h-5 w-5 items-center justify-center rounded-none bg-ink font-sans tabular-nums text-[11.5px] font-semibold text-paper uppercase">{host[0] ?? '·'}</div>
        <span className="meta flex-1 truncate">{host}</span>
        <button data-no-drag title="Abrir en el navegador" onClick={() => openExternal(el.data.url)} className="flex h-6 w-6 items-center justify-center rounded-none text-ink-3 hover:bg-ink/[0.06] hover:text-ink">
          <ArrowUpRight size={14} />
        </button>
      </div>
      <div className="mt-2 text-[16.5px] leading-snug font-medium break-words">{el.data.title || el.data.url}</div>
      {el.data.description && <div className="mt-1.5 text-[13.5px] leading-relaxed text-ink-2">{el.data.description}</div>}
    </div>
  )
}

export function YouTubeCard({ el, editing }: CardProps<'youtube'>) {
  const online = useOnline()
  const [failed, setFailed] = useState(false)
  const [playing, setPlaying] = useState(false)
  const vid = el.data.videoId
  if (editing || !vid)
    return (
      <div className="card relative space-y-2 p-3.5">
        <ColorTab color={el.color} />
        <div className="meta">Referencia de YouTube</div>
        <input
          autoFocus={!vid}
          data-no-drag
          className="field text-[14.5px]"
          placeholder="Pega la URL del vídeo"
          value={el.data.url}
          onChange={(e) => {
            const url = e.target.value.trim()
            const videoId = parseYouTubeId(url) ?? ''
            updateData<'youtube'>(el.id, { url, videoId }, 'url')
            if (videoId && !el.data.title) void fetchYouTubeTitle(videoId).then((title) => title && updateData<'youtube'>(el.id, { title }))
          }}
          onKeyDown={(e) => e.key === 'Enter' && stopEditing()}
        />
        {el.data.url && !vid && <div className="text-[12.5px] text-signal">No parece una URL de YouTube válida.</div>}
        <input data-no-drag className="field text-[14.5px] font-medium" placeholder="Título" value={el.data.title} onChange={(e) => updateData<'youtube'>(el.id, { title: e.target.value }, 'title')} />
        <AutoText value={el.data.notes} placeholder="¿Qué te interesa de esta referencia?" onChange={(v) => updateData<'youtube'>(el.id, { notes: v }, 'notes')} className="text-[13.5px] text-ink-2" />
      </div>
    )
  return (
    <div className="card relative overflow-hidden">
      <ColorTab color={el.color} />
      <div className="relative aspect-video w-full bg-ink">
        {playing && online ? (
          <iframe
            data-no-drag
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${vid}?autoplay=1`}
            title={el.data.title || 'YouTube'}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <>
            {online && !failed && <img src={youTubeThumb(vid)} alt="" draggable={false} onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover" />}
            {(!online || failed) && <div className="meta absolute inset-0 flex items-center justify-center text-paper/60">Sin conexión · miniatura no disponible</div>}
            <button
              data-no-drag
              title={!online ? 'Abrir en YouTube' : useApp.getState().platform?.kind === 'desktop' ? 'Reproducir en una ventana' : 'Reproducir aquí'}
              onClick={async () => {
                if (!online) return openExternal(youTubeWatch(vid))
                const inWindow = await useApp.getState().platform?.playYouTube(vid, el.data.title)
                if (!inWindow) setPlaying(true)
              }}
              className="absolute bottom-2.5 left-2.5 flex h-8 items-center gap-1.5 rounded-full bg-black/70 px-3 text-[12.5px] font-medium text-white backdrop-blur-sm transition hover:bg-[#e4572e]"
            >
              <Play size={12} fill="currentColor" /> YouTube
            </button>
          </>
        )}
      </div>
      <div className="p-3">
        <div className="flex items-start gap-2">
          <div className="flex-1 text-[15.5px] leading-snug font-medium">{el.data.title || youTubeWatch(vid)}</div>
          <button data-no-drag title="Abrir en YouTube" onClick={() => openExternal(youTubeWatch(vid))} className="flex h-6 w-6 shrink-0 items-center justify-center rounded-none text-ink-3 hover:bg-ink/[0.06] hover:text-ink">
            <ArrowUpRight size={14} />
          </button>
        </div>
        {el.data.notes && <div className="mt-1.5 text-[13.5px] leading-relaxed whitespace-pre-wrap text-ink-2">{el.data.notes}</div>}
      </div>
    </div>
  )
}

export function SwatchCard({ el, editing }: CardProps<'swatch'>) {
  const hex = el.data.hex
  return (
    <div className="card overflow-hidden">
      <label className="relative block aspect-square w-full" style={{ background: hex }} data-no-drag={editing || undefined}>
        {editing && <input type="color" value={hex} onChange={(e) => updateData<'swatch'>(el.id, { hex: e.target.value }, 'hex')} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />}
      </label>
      <div className="px-2.5 py-2">
        {editing ? (
          <input data-no-drag value={el.data.name} placeholder="Nombre" onChange={(e) => updateData<'swatch'>(el.id, { name: e.target.value }, 'name')} onKeyDown={(e) => e.key === 'Enter' && stopEditing()} className="w-full bg-transparent text-[13.5px] font-medium outline-none" />
        ) : (
          el.data.name && <div className="truncate text-[13.5px] font-medium">{el.data.name}</div>
        )}
        <div className="meta">{hex.toUpperCase()}</div>
      </div>
    </div>
  )
}
