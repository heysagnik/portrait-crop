import { useEffect, useImperativeHandle, useRef } from 'react'
import { RotateIcon, ResetIcon } from './icons.jsx'
import { drawPreview } from './image.js'
import { project, rubberband, spring } from './motion.js'

const MAX_ZOOM = 4
const HOME = { x: 0, y: 0, scale: 1 }
const ARROWS = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

const zoomAround = (view, scale, from, to = from) => ({
  x: to.x - ((from.x - view.x) * scale) / view.scale,
  y: to.y - ((from.y - view.y) * scale) / view.scale,
  scale,
})

export default function Editor({ image, turned, disabled, onRotate, onChange, start, end, ref }) {
  const stageRef = useRef(null)
  const windowRef = useRef(null)
  const holderRef = useRef(null)
  const canvasRef = useRef(null)
  const sliderRef = useRef(null)
  const badgeRef = useRef(null)
  const resetRef = useRef(null)
  const rotateRef = useRef(null)
  const viewRef = useRef(HOME)
  const sizeRef = useRef({ width: 0, height: 0, fit: 1 })
  const stopRef = useRef(() => {})
  const gestureRef = useRef({ pointers: new Map(), raw: HOME, samples: [], tap: 0, moved: 0 })

  function apply(view) {
    viewRef.current = view
    holderRef.current.style.transform = `translate(-50%, -50%) translate(${view.x}px, ${view.y}px) scale(${view.scale})`
    sliderRef.current.value = view.scale
    sliderRef.current.style.setProperty('--fill', `${((view.scale - 1) / (MAX_ZOOM - 1)) * 100}%`)
    badgeRef.current.textContent = `${clamp(view.scale, 1, MAX_ZOOM).toFixed(1)}×`
    badgeRef.current.classList.toggle('show', view.scale > 1.05)
    resetRef.current.classList.toggle('idle', Math.abs(view.x) < 1 && Math.abs(view.y) < 1 && Math.abs(view.scale - 1) < 0.01)
  }

  function bounds(scale) {
    const { width, height, fit } = sizeRef.current
    return {
      x: Math.max(0, (image.width * fit * scale - width) / 2),
      y: Math.max(0, (image.height * fit * scale - height) / 2),
    }
  }

  function settle(view) {
    const scale = clamp(view.scale, 1, MAX_ZOOM)
    const centered = scale === view.scale ? view : zoomAround(view, scale, { x: 0, y: 0 })
    const max = bounds(scale)
    return { x: clamp(centered.x, -max.x, max.x), y: clamp(centered.y, -max.y, max.y), scale }
  }

  function animate(target, velocity = {}) {
    stopRef.current()
    stopRef.current = spring(viewRef.current, settle(target), velocity, apply)
  }

  function jump(view) {
    stopRef.current()
    apply(settle(view))
    onChange()
  }

  function resist(view) {
    const scale =
      view.scale > MAX_ZOOM
        ? MAX_ZOOM * (view.scale / MAX_ZOOM) ** 0.2
        : view.scale < 1
          ? view.scale ** 0.3
          : view.scale
    const max = bounds(scale)
    const soften = (value, limit, size) =>
      Math.abs(value) <= limit ? value : Math.sign(value) * (limit + rubberband(Math.abs(value) - limit, size))
    const { width, height } = sizeRef.current
    return { x: soften(view.x, max.x, width), y: soften(view.y, max.y, height), scale }
  }

  function point(event) {
    const box = windowRef.current.getBoundingClientRect()
    return { x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2 }
  }

  function press(event) {
    if (disabled || event.button) return
    const gesture = gestureRef.current
    event.currentTarget.setPointerCapture(event.pointerId)
    stopRef.current()
    if (!gesture.pointers.size) {
      gesture.raw = viewRef.current
      gesture.moved = 0
    }
    gesture.pointers.set(event.pointerId, point(event))
    gesture.samples = []
    stageRef.current.classList.add('active')
  }

  function drag(event) {
    const gesture = gestureRef.current
    const last = gesture.pointers.get(event.pointerId)
    if (!last) return
    const next = point(event)
    const other = [...gesture.pointers].find(([id]) => id !== event.pointerId)?.[1]
    gesture.pointers.set(event.pointerId, next)
    gesture.moved += Math.hypot(next.x - last.x, next.y - last.y)
    if (other) {
      const middle = (a) => ({ x: (a.x + other.x) / 2, y: (a.y + other.y) / 2 })
      const distance = (a) => Math.hypot(a.x - other.x, a.y - other.y) || 1
      const scale = (gesture.raw.scale * distance(next)) / distance(last)
      gesture.raw = zoomAround(gesture.raw, scale, middle(last), middle(next))
      gesture.moved = Infinity
    } else {
      const { x, y, scale } = gesture.raw
      gesture.raw = { x: x + next.x - last.x, y: y + next.y - last.y, scale }
      gesture.samples.push({ ...next, time: event.timeStamp })
      gesture.samples = gesture.samples.filter((sample) => event.timeStamp - sample.time < 100)
    }
    apply(resist(gesture.raw))
    onChange()
  }

  function release(event) {
    const gesture = gestureRef.current
    if (!gesture.pointers.delete(event.pointerId) || gesture.pointers.size) return
    stageRef.current.classList.remove('active')

    if (gesture.moved < 8) {
      if (event.timeStamp - gesture.tap < 300) {
        gesture.tap = 0
        onChange()
        return animate(viewRef.current.scale > 1.05 ? HOME : zoomAround(viewRef.current, 2.5, point(event)))
      }
      gesture.tap = event.timeStamp
    }

    const first = gesture.samples[0]
    const last = gesture.samples.at(-1)
    const seconds = first && event.timeStamp - last.time < 60 ? (last.time - first.time) / 1000 : 0
    const velocity = seconds ? { x: (last.x - first.x) / seconds, y: (last.y - first.y) / seconds } : { x: 0, y: 0 }
    const { x, y, scale } = viewRef.current
    animate({ x: x + project(velocity.x), y: y + project(velocity.y), scale }, velocity)
  }

  function keyDown(event) {
    if (disabled) return
    const arrow = ARROWS[event.key]
    const step = { '+': 1.2, '=': 1.2, '-': 1 / 1.2 }[event.key]
    if (!arrow && !step) return
    event.preventDefault()
    const { x, y, scale } = viewRef.current
    onChange()
    if (arrow) jump({ x: x + arrow[0] * 30, y: y + arrow[1] * 30, scale })
    else jump(zoomAround(viewRef.current, scale * step, { x: 0, y: 0 }))
  }

  useImperativeHandle(ref, () => ({
    rect() {
      const { x, y, scale } = settle(viewRef.current)
      const { width, height, fit } = sizeRef.current
      const ratio = fit * scale
      return {
        x: image.width / 2 - (width / 2 + x) / ratio,
        y: image.height / 2 - (height / 2 + y) / ratio,
        width: width / ratio,
      }
    },
  }))

  useEffect(() => {
    const stage = stageRef.current
    drawPreview(canvasRef.current, image)

    const observer = new ResizeObserver(() => {
      const width = Math.max(100, Math.min(stage.clientWidth, stage.clientHeight / 1.5))
      const height = width * 1.5
      const fit = Math.max(width / image.width, height / image.height)
      const ratio = sizeRef.current.width ? width / sizeRef.current.width : 1
      const { x, y, scale } = viewRef.current
      sizeRef.current = { width, height, fit }
      stage.style.setProperty('--width', `${width}px`)
      canvasRef.current.style.width = `${image.width * fit}px`
      canvasRef.current.style.height = `${image.height * fit}px`
      apply(settle({ x: x * ratio, y: y * ratio, scale }))
    })
    observer.observe(stage)

    const wheel = (event) => {
      event.preventDefault()
      const view = viewRef.current
      const scale = clamp(view.scale * Math.exp(-event.deltaY * 0.002), 1, MAX_ZOOM)
      jump(zoomAround(view, scale, point(event)))
    }
    stage.addEventListener('wheel', wheel, { passive: false })

    if (turned && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const timing = { duration: 300, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }
      for (const element of [holderRef.current.parentElement, rotateRef.current.firstChild]) {
        element.animate([{ rotate: '-90deg' }, { rotate: '0deg' }], timing)
      }
    }

    return () => {
      observer.disconnect()
      stage.removeEventListener('wheel', wheel)
      stopRef.current()
    }
  }, [])

  return (
    <>
      <div
        ref={stageRef}
        className={turned ? 'stage' : 'stage enter'}
        tabIndex={0}
        role="application"
        aria-label="Crop area. Drag or use arrow keys to move, pinch, scroll or plus and minus to zoom."
        onPointerDown={press}
        onPointerMove={drag}
        onLostPointerCapture={release}
        onKeyDown={keyDown}
      >
        <div className="pivot">
          <div ref={holderRef} className="holder">
            <canvas ref={canvasRef} />
          </div>
        </div>
        <div ref={windowRef} className="window">
          <output ref={badgeRef} className="badge surface" />
        </div>
      </div>

      <div className={turned ? 'toolbar' : 'toolbar enter'}>
        {start}
        <button ref={rotateRef} className="icon" onClick={onRotate} disabled={disabled} aria-label="Rotate" title="Rotate">
          <RotateIcon />
        </button>
        <input
          ref={sliderRef}
          type="range"
          aria-label="Zoom"
          min="1"
          max={MAX_ZOOM}
          step="0.01"
          defaultValue="1"
          disabled={disabled}
          onInput={(event) => jump(zoomAround(viewRef.current, Number(event.target.value), { x: 0, y: 0 }))}
        />
        <button
          ref={resetRef}
          className="icon"
          aria-label="Reset"
          title="Reset"
          onClick={() => {
            animate(HOME)
            onChange()
          }}
          disabled={disabled}
        >
          <ResetIcon />
        </button>
        {end}
      </div>
    </>
  )
}
