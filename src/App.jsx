import { useEffect, useRef, useState } from 'react'
import Editor from './Editor.jsx'
import { CheckIcon } from './icons.jsx'
import { compress, crop, decode, rotate } from './image.js'

export default function App() {
  const [photo, setPhoto] = useState(null)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const [saved, setSaved] = useState(false)
  const editorRef = useRef(null)
  const requestRef = useRef(0)
  const toastRef = useRef('')
  if (status) toastRef.current = status

  function clear() {
    setStatus('')
    setSaved(false)
  }

  async function open(file) {
    if (!file) return
    const request = ++requestRef.current
    setBusy(true)
    setSaved(false)
    setStatus('Opening…')
    try {
      const image = await decode(file)
      if (request !== requestRef.current) return image.close()
      setPhoto({ id: request, image, name: file.name.replace(/\.[^.]+$/, '') })
      setStatus('')
    } catch {
      if (request !== requestRef.current) return
      setStatus('Couldn’t open that file. Try a JPG, PNG, WebP or HEIC photo.')
    }
    setBusy(false)
  }

  function turn() {
    setPhoto({ ...photo, id: ++requestRef.current, image: rotate(photo.image), turned: true })
    clear()
  }

  async function save() {
    setBusy(true)
    clear()
    try {
      const blob = await compress(crop(photo.image, editorRef.current.rect()))
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = `${photo.name}-4x6.jpg`
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
      setSaved(true)
      setStatus(`${Math.ceil(blob.size / 1000)} KB JPEG`)
      navigator.vibrate?.(10)
    } catch {
      setStatus('Couldn’t save. Please try again.')
    }
    setBusy(false)
  }

  useEffect(() => () => photo?.image.close?.(), [photo])

  useEffect(() => {
    if (!saved) return
    const timer = setTimeout(clear, 2200)
    return () => clearTimeout(timer)
  }, [saved])

  useEffect(() => {
    const paste = (event) => open(event.clipboardData.files[0])
    window.addEventListener('paste', paste)
    return () => window.removeEventListener('paste', paste)
  }, [])

  const picker = (
    <input
      type="file"
      accept="image/*,.heic,.heif"
      onChange={(event) => {
        open(event.target.files[0])
        event.target.value = ''
      }}
    />
  )

  return (
    <main
      className={over ? 'over' : undefined}
      onDragOver={(event) => {
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOver(false)
      }}
      onDrop={(event) => {
        event.preventDefault()
        setOver(false)
        open(event.dataTransfer.files[0])
      }}
    >
      {photo ? (
        <>
          <Editor
            key={photo.id}
            ref={editorRef}
            image={photo.image}
            turned={photo.turned}
            disabled={busy}
            onRotate={turn}
            onChange={clear}
          />
          <header className="glass">
            <label className="button plain">
              New
              {picker}
            </label>
            <h1>4 × 6</h1>
            <button
              className="save"
              onClick={save}
              disabled={busy}
              data-state={saved ? 'saved' : busy ? 'saving' : 'idle'}
              aria-label={saved ? 'Saved' : busy ? 'Saving' : 'Save'}
            >
              <span>Save</span>
              <span className="spinner" />
              <span>
                <CheckIcon />
              </span>
            </button>
          </header>
        </>
      ) : (
        <section className="welcome">
          <div className="glyph" aria-hidden="true" />
          <h1>Perfect 4 × 6.</h1>
          <p>Crop any photo to portrait, under 2 MB.</p>
          <label className="button">
            Choose Photo
            {picker}
          </label>
          <p className="note">Or drop or paste one. It stays on your device.</p>
        </section>
      )}
      <p role="status" className={status ? 'toast glass show' : 'toast glass'}>
        {status || toastRef.current}
      </p>
    </main>
  )
}
