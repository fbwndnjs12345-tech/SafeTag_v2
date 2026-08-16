import QRCode from "qrcode"
import { jsPDF } from "jspdf"
import { QR_BASE_URL } from "@/constants"

/** The URL a finder lands on after scanning an item's QR code. */
export function qrTokenToUrl(qrToken: string) {
  return `${QR_BASE_URL}/${qrToken}`
}

/** Renders a QR code as a PNG data URL at the given pixel size. */
export async function generateQrDataUrl(qrToken: string, size = 512): Promise<string> {
  return QRCode.toDataURL(qrTokenToUrl(qrToken), {
    width: size,
    margin: 2,
    color: { dark: "#0f172a", light: "#ffffff" },
  })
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
export async function downloadQrPng(qrToken: string, itemName: string, highRes = false) {
  const dataUrl = await generateQrDataUrl(qrToken, highRes ? 2048 : 512)
  triggerDownload(dataUrl, `safetag-qr-${itemName}${highRes ? "-hd" : ""}.png`)
}

/** Renders the item name with the browser's Unicode font support for Korean PDF output. */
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

/** Downloads a print-friendly A4 PDF containing only the QR code and item name. */
export async function downloadQrPdf(qrToken: string, itemName: string) {
  const dataUrl = await generateQrDataUrl(qrToken, 1024)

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

  pdf.save(`safetag-qr-${itemName}.pdf`)
}
