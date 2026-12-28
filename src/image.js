const MAX_WIDTH = 2000
const MAX_PREVIEW = 2048
const MAX_BYTES = 2_000_000

export async function decode(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch (error) {
    if (!/\.hei[cf]$/i.test(file.name) && !/hei[cf]/.test(file.type)) throw error
    const { heicTo } = await import('heic-to')
    return heicTo({ blob: file, type: 'bitmap' })
  }
}

function render(width, height, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  context.imageSmoothingQuality = 'high'
  paint(context)
  return canvas
}

export function drawPreview(canvas, image) {
  const scale = Math.min(1, MAX_PREVIEW / Math.max(image.width, image.height))
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
}

export function crop(image, rect) {
  const width = Math.max(2, Math.floor(Math.min(rect.width, MAX_WIDTH) / 2) * 2)
  const height = width * 1.5
  return render(width, height, (context) => {
    context.fillStyle = '#fff'
    context.fillRect(0, 0, width, height)
    context.drawImage(image, rect.x, rect.y, rect.width, rect.width * 1.5, 0, 0, width, height)
  })
}

export function rotate(image) {
  return render(image.height, image.width, (context) => {
    context.translate(image.height, 0)
    context.rotate(Math.PI / 2)
    context.drawImage(image, 0, 0)
  })
}

const toJpeg = (canvas, quality) =>
  new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Export failed'))), 'image/jpeg', quality),
  )

export async function compress(source) {
  let canvas = source
  while (true) {
    for (const quality of [0.92, 0.82, 0.72]) {
      const blob = await toJpeg(canvas, quality)
      if (blob.size < MAX_BYTES) return blob
    }
    const width = Math.floor((canvas.width * 0.8) / 2) * 2
    const previous = canvas
    canvas = render(width, width * 1.5, (context) => context.drawImage(previous, 0, 0, width, width * 1.5))
  }
}
