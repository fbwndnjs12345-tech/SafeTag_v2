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

/** Downloads a print-friendly A4 PDF with a large centered QR and item label. */
export async function downloadQrPdf(qrToken: string, itemName: string) {
  const dataUrl = await generateQrDataUrl(qrToken, 1024)

  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" })
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()

  const qrSize = 120
  const x = (pageWidth - qrSize) / 2
  const y = (pageHeight - qrSize) / 2 - 15

  pdf.addImage(dataUrl, "PNG", x, y, qrSize, qrSize)

  pdf.setFontSize(18)
  pdf.setFont("helvetica", "bold")
  pdf.text(itemName, pageWidth / 2, y + qrSize + 15, { align: "center" })

  pdf.setFontSize(11)
  pdf.setFont("helvetica", "normal")
  pdf.setTextColor(100)
  pdf.text("SafeTag로 보호되는 물건입니다.", pageWidth / 2, y + qrSize + 23, { align: "center" })
  pdf.text("QR코드를 스캔하면 개인정보 없이 소유자에게 연락할 수 있습니다.", pageWidth / 2, y + qrSize + 29, {
    align: "center",
  })

  pdf.save(`safetag-qr-${itemName}.pdf`)
}
