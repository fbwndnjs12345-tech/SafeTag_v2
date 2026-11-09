import QRCode from "qrcode"
import { jsPDF } from "jspdf"
import { QR_BASE_URL } from "@/constants"

export type QrDesign = "basic" | "rounded" | "dots"

/** The URL a finder lands on after scanning an item's QR code. */
export function qrTokenToUrl(qrToken: string) {
  return `${QR_BASE_URL}/${encodeURIComponent(qrToken)}`
}

/** Builds the owner-registration URL on the same canonical origin encoded in the QR. */
export function qrTokenToRegistrationUrl(qrToken: string) {
  const origin = new URL(qrTokenToUrl(qrToken)).origin
  const target = `/dashboard/register?qr=${encodeURIComponent(qrToken)}`
  return `${origin}/login?redirect=${encodeURIComponent(target)}`
}

const LOGO_URL = "/safetag-logo.png"
const QUIET_ZONE = 2
const LOGO_RATIO = 0.16

async function loadLogo(): Promise<HTMLImageElement | null> {
  try {
    const image = new Image()
    image.src = LOGO_URL
    await image.decode()
    return image
  } catch {
    return null
  }
}

function isFinderModule(row: number, col: number, moduleCount: number) {
  const patterns = [
    [0, 0],
    [0, moduleCount - 7],
    [moduleCount - 7, 0],
  ]
  return patterns.some(([r, c]) => row >= r && row < r + 7 && col >= c && col < c + 7)
}

function isFinderSeparator(row: number, col: number, moduleCount: number) {
  const patterns = [
    [0, 0],
    [0, moduleCount - 7],
    [moduleCount - 7, 0],
  ]
  return patterns.some(([r, c]) => row >= r - 1 && row <= r + 7 && col >= c - 1 && col <= c + 7)
}

function drawModule(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  design: QrDesign,
  finder: boolean,
) {
  if (design === "basic" || finder) {
    context.fillRect(x, y, size, size)
    return
  }

  if (design === "rounded") {
    const radius = size * 0.28
    context.beginPath()
    context.roundRect(x, y, size, size, radius)
    context.fill()
    return
  }

  const radius = size * 0.43
  context.beginPath()
  context.arc(x + size / 2, y + size / 2, radius, 0, Math.PI * 2)
  context.fill()
}

function drawFinderPattern(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  moduleSize: number,
) {
  context.fillStyle = "#0f172a"
  context.fillRect(x, y, moduleSize * 7, moduleSize * 7)
  context.fillStyle = "#ffffff"
  context.fillRect(x + moduleSize, y + moduleSize, moduleSize * 5, moduleSize * 5)
  context.fillStyle = "#0f172a"
  context.fillRect(x + moduleSize * 2, y + moduleSize * 2, moduleSize * 3, moduleSize * 3)
}

/** Renders a styled QR code while preserving the QR data and finder patterns. */
export async function generateQrDataUrl(
  qrToken: string,
  size = 512,
  design: QrDesign = "basic",
): Promise<string> {
  const qr = QRCode.create(qrTokenToUrl(qrToken), {
    errorCorrectionLevel: "H",
  })
  const moduleCount = qr.modules.size
  const canvas = document.createElement("canvas")
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext("2d")
  if (!context) throw new Error("Unable to create canvas context")

  context.fillStyle = "#ffffff"
  context.fillRect(0, 0, size, size)

  const moduleSize = size / (moduleCount + QUIET_ZONE * 2)
  context.fillStyle = "#0f172a"

  for (let row = 0; row < moduleCount; row += 1) {
    for (let col = 0; col < moduleCount; col += 1) {
      if (!qr.modules.get(row, col)) continue
      if (design !== "basic" && isFinderSeparator(row, col, moduleCount) && !isFinderModule(row, col, moduleCount)) continue
      drawModule(
        context,
        (col + QUIET_ZONE) * moduleSize,
        (row + QUIET_ZONE) * moduleSize,
        moduleSize,
        design,
        isFinderModule(row, col, moduleCount),
      )
    }
  }

  if (design !== "basic") {
    const finderPositions = [
      [0, 0],
      [0, moduleCount - 7],
      [moduleCount - 7, 0],
    ]
    for (const [row, col] of finderPositions) {
      drawFinderPattern(
        context,
        (col + QUIET_ZONE) * moduleSize,
        (row + QUIET_ZONE) * moduleSize,
        moduleSize,
      )
    }
  }

  const logo = await loadLogo()
  if (logo) {
    const logoSize = size * LOGO_RATIO
    const logoX = (size - logoSize) / 2
    const logoY = (size - logoSize) / 2
    const backgroundPadding = logoSize * 0.14
    context.fillStyle = "#ffffff"
    context.fillRect(
      logoX - backgroundPadding,
      logoY - backgroundPadding,
      logoSize + backgroundPadding * 2,
      logoSize + backgroundPadding * 2,
    )
    context.drawImage(logo, logoX, logoY, logoSize, logoSize)
  }

  return canvas.toDataURL("image/png")
}

function triggerDownload(href: string, filename: string) {
  const link = document.createElement("a")
  link.href = href
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

/** Downloads the QR as a PNG. `highRes` renders at 2048px instead of 512px. */
export async function downloadQrPng(
  qrToken: string,
  itemName: string,
  highRes = false,
  design: QrDesign = "basic",
) {
  const dataUrl = await generateQrDataUrl(qrToken, highRes ? 2048 : 512, design)
  triggerDownload(dataUrl, `safetag-qr-${itemName}-${design}${highRes ? "-hd" : ""}.png`)
}

function renderItemNameDataUrl(itemName: string): string {
  const canvas = document.createElement("canvas")
  canvas.width = 1600
  canvas.height = 180
  const context = canvas.getContext("2d")
  if (!context) throw new Error("Unable to create canvas context")

  context.clearRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = "#000000"
  context.textAlign = "center"
  context.textBaseline = "middle"

  let fontSize = 72
  do {
    context.font = `700 ${fontSize}px sans-serif`
    fontSize -= 2
  } while (context.measureText(itemName).width > canvas.width - 40 && fontSize >= 28)

  context.font = `700 ${Math.max(fontSize, 28)}px sans-serif`
  context.fillText(itemName, canvas.width / 2, canvas.height / 2)

  return canvas.toDataURL("image/png")
}

/** Downloads a print-friendly A4 PDF containing only the styled QR code and item name. */
export async function downloadQrPdf(
  qrToken: string,
  itemName: string,
  design: QrDesign = "basic",
) {
  const dataUrl = await generateQrDataUrl(qrToken, 1024, design)

  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" })
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()

  const qrSize = 120
  const x = (pageWidth - qrSize) / 2
  const y = (pageHeight - qrSize) / 2 - 15

  pdf.addImage(dataUrl, "PNG", x, y, qrSize, qrSize)

  const nameDataUrl = renderItemNameDataUrl(itemName)
  const nameWidth = 150
  const nameHeight = 17
  pdf.addImage(nameDataUrl, "PNG", (pageWidth - nameWidth) / 2, y + qrSize + 10, nameWidth, nameHeight)

  pdf.save(`safetag-qr-${itemName}-${design}.pdf`)
}
