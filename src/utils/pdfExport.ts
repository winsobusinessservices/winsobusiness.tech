import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

export async function renderSlipToPdf(
  element: HTMLElement,
  fileName: string
): Promise<{ pdf: jsPDF; base64: string; fileName: string }> {
  const height = Math.max(1123, element.scrollHeight);
  const imgData = await toPng(element, {
    pixelRatio: 2.5,
    width: 794,
    height,
    backgroundColor: '#ffffff',
    cacheBust: true,
    style: {
      transform: 'none',
      boxShadow: 'none',
      margin: '0',
    },
  });

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pdfWidth = pdf.internal.pageSize.getWidth();
  const pdfHeight = pdf.internal.pageSize.getHeight();
  const scaledHeight = (height * pdfWidth) / 794;
  pdf.addImage(
    imgData,
    'PNG',
    0,
    0,
    pdfWidth,
    Math.min(pdfHeight, scaledHeight),
    undefined,
    'FAST'
  );

  const dataUri = pdf.output('datauristring');
  const base64 = dataUri.split(',')[1] || '';
  return { pdf, base64, fileName };
}
