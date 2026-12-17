import type { DocumentBranding, VilleConfig } from "@/lib/types";
import { resolveHubAgenceForVille } from "@/lib/business/colis-rules";
import type { ColisRecord } from "./types";

const CODE128_PATTERNS = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
  "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
  "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
  "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
  "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
  "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
  "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
  "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141",
  "114131", "311141", "411131", "211412", "211214", "211232", "2331112",
];

function encodeCode128B(rawValue: string): { bars: { x: number; width: number }[]; totalWidth: number } {
  const sanitized = (rawValue || "CD00100")
    .split("")
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code <= 126;
    })
    .join("");
  const text = sanitized.length > 0 ? sanitized : "CD00100";
  const codes: number[] = [104];
  let checksum = 104;
  for (let i = 0; i < text.length; i += 1) {
    const value = text.charCodeAt(i) - 32;
    codes.push(value);
    checksum += value * (i + 1);
  }
  codes.push(checksum % 103, 106);
  const bars: { x: number; width: number }[] = [];
  let cursor = 0;
  for (const code of codes) {
    const pattern = CODE128_PATTERNS[code] || CODE128_PATTERNS[0]!;
    for (let i = 0; i < pattern.length; i += 1) {
      const width = Number(pattern[i]);
      if (i % 2 === 0) bars.push({ x: cursor, width });
      cursor += width;
    }
  }
  return { bars, totalWidth: cursor };
}

function drawQr(
  doc: import("jspdf").jsPDF,
  QRCode: typeof import("qrcode"),
  payload: string,
  x: number,
  y: number,
  size: number
) {
  const qr = QRCode.create(payload, { errorCorrectionLevel: "M" });
  const modules = qr.modules.size;
  const cell = size / modules;
  doc.setFillColor(255, 255, 255);
  doc.rect(x, y, size, size, "F");
  doc.setFillColor(0, 0, 0);
  for (let row = 0; row < modules; row += 1) {
    for (let col = 0; col < modules; col += 1) {
      if (qr.modules.get(col, row)) {
        doc.rect(x + col * cell, y + row * cell, cell + 0.05, cell + 0.05, "F");
      }
    }
  }
}

export async function printColisLabels(
  parcels: ColisRecord[],
  villes: VilleConfig[],
  branding: DocumentBranding
): Promise<void> {
  if (typeof window === "undefined" || parcels.length === 0) return;
  const [{ jsPDF }, qrModule] = await Promise.all([
    import("jspdf"),
    import("qrcode"),
  ]);
  const QRCode = qrModule.default;
  const baseUrl = (branding.website || "https://logistikek.ma").replace(/\/+$/, "");

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [100, 100],
    compress: true,
  });

  parcels.forEach((colis, index) => {
    if (index > 0) doc.addPage([100, 100], "portrait");
    const pad = 4;
    let y = 7;
    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text(colis.ville.toUpperCase(), 50, y, { align: "center", maxWidth: 90 });
    y += 5;
    doc.setLineWidth(0.4);
    doc.rect(pad, pad, 92, 92, "S");
    doc.line(pad, 13, 96, 13);

    doc.setFontSize(9);
    doc.text(branding.companyName || "Logistikek", pad + 2, y + 2);
    y = 22;
    const barcode = encodeCode128B(colis.code_suivi);
    const unitW = 46 / barcode.totalWidth;
    doc.setFillColor(0, 0, 0);
    for (const bar of barcode.bars) {
      doc.rect(50 + bar.x * unitW, y - 6, bar.width * unitW, 11, "F");
    }
    doc.setFont("courier", "bold");
    doc.setFontSize(9);
    doc.text(colis.code_suivi, 73, y + 8, { align: "center", maxWidth: 46 });
    doc.line(pad, 31, 96, 31);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(5.5);
    doc.text("EXPÉDITEUR", pad + 2, 35);
    doc.text("AGENCE RAMASSAGE", 40, 35);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.text(colis.boutique || colis.client || "—", pad + 2, 39.5, { maxWidth: 34 });
    doc.text(
      colis.agence_ramassage || colis.agence || resolveHubAgenceForVille(colis.ville, villes),
      40,
      39.5,
      { maxWidth: 32 }
    );
    drawQr(doc, QRCode, `${baseUrl}/track/${colis.code_suivi}`, 76, 33.5, 17);
    doc.line(pad, 51, 96, 51);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(5.5);
    doc.text("DESTINATAIRE", pad + 2, 55);
    doc.text("TÉLÉPHONE", 58, 55);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text(colis.destinataire || "—", pad + 2, 59.5, { maxWidth: 52 });
    doc.setFont("courier", "bold");
    doc.text(colis.telephone || "—", 58, 59.5, { maxWidth: 36 });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(5.5);
    doc.text("ADRESSE", pad + 2, 64.5);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.text(colis.adresse || "—", pad + 2, 68.5, { maxWidth: 90 });
    doc.line(pad, 73, 96, 73);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(5.5);
    doc.text("COD", pad + 2, 77);
    doc.text("PRODUIT", 30, 77);
    doc.text("DATE", 70, 77);
    doc.setFont("courier", "bold");
    doc.setFontSize(8);
    doc.text(`${colis.prix} MAD`, pad + 2, 81.5);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.5);
    doc.text(colis.nature_produit || "—", 30, 81.5, { maxWidth: 38 });
    doc.setFont("courier", "normal");
    doc.text(colis.date_creation || "—", 70, 81.5, { maxWidth: 24 });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(5.5);
    doc.text(
      `Ouverture: ${colis.ouverture ? "Oui" : "Non"}  ·  Essayage: ${colis.essayage ? "Oui" : "Non"}  ·  Fragile: ${colis.fragile ? "Oui" : "Non"}`,
      pad + 2,
      88,
      { maxWidth: 90 }
    );
    if (colis.remarque) {
      doc.text(`Note: ${colis.remarque}`, pad + 2, 92, { maxWidth: 90 });
    }
  });

  const url = doc.output("bloburl");
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.src = String(url);
  iframe.onload = () => {
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        URL.revokeObjectURL(String(url));
        iframe.remove();
      }, 1000);
    }, 150);
  };
  document.body.appendChild(iframe);
}
