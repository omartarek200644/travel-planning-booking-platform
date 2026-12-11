import PDFDocument from 'pdfkit';

export interface ETicketData {
  reference: string;
  flightNumber: string;
  cabinClass: string;
  seats: number;
  totalPrice: number;
  passengers: { fullName: string; passportNumber: string }[];
}

const COLORS = {
  navy: '#0f172a',
  sky: '#93c5fd',
  accent: '#2563eb',
  text: '#111827',
  muted: '#6b7280',
  line: '#e5e7eb',
  zebra: '#f3f4f6',
  white: '#ffffff',
  faint: '#94a3b8',
};

const PAGE_WIDTH = 595.28;
const LEFT = 50;
const RIGHT = 545;
const CONTENT_WIDTH = RIGHT - LEFT;

export function buildETicketPdf(data: ETicketData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 0,
      info: { Title: `E-Ticket ${data.reference}`, Author: 'GIU Travel' },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header band
    doc.rect(0, 0, PAGE_WIDTH, 120).fill(COLORS.navy);
    doc
      .fillColor(COLORS.sky)
      .font('Helvetica-Bold')
      .fontSize(11)
      .text('GIU TRAVEL', LEFT, 40, { characterSpacing: 2 });
    doc
      .fillColor(COLORS.white)
      .font('Helvetica-Bold')
      .fontSize(28)
      .text('E-Ticket', LEFT, 58);

    doc
      .fillColor(COLORS.faint)
      .font('Helvetica')
      .fontSize(9)
      .text('BOOKING REFERENCE', 0, 42, { width: RIGHT, align: 'right', characterSpacing: 1 });
    doc
      .fillColor(COLORS.white)
      .font('Helvetica-Bold')
      .fontSize(20)
      .text(data.reference, 0, 58, { width: RIGHT, align: 'right' });

    // Flight card
    doc.roundedRect(LEFT, 150, CONTENT_WIDTH, 100, 10).lineWidth(1).strokeColor(COLORS.line).stroke();

    const label = (text: string, x: number) =>
      doc.fillColor(COLORS.muted).font('Helvetica').fontSize(8).text(text, x, 172, { characterSpacing: 1 });
    const value = (text: string, x: number) =>
      doc.fillColor(COLORS.text).font('Helvetica-Bold').fontSize(16).text(text, x, 188);

    label('FLIGHT', LEFT + 24);
    value(data.flightNumber, LEFT + 24);

    label('CABIN', LEFT + 200);
    value(data.cabinClass, LEFT + 200);

    label('SEATS', LEFT + 370);
    value(String(data.seats), LEFT + 370);

    // Passengers table
    doc
      .fillColor(COLORS.accent)
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('PASSENGERS', LEFT, 275, { characterSpacing: 1 });

    const headerY = 295;
    doc.rect(LEFT, headerY, CONTENT_WIDTH, 24).fill(COLORS.zebra);
    doc.fillColor(COLORS.muted).font('Helvetica-Bold').fontSize(9);
    doc.text('#', LEFT + 12, headerY + 8);
    doc.text('NAME', LEFT + 50, headerY + 8);
    doc.text('PASSPORT', LEFT + 330, headerY + 8);

    const rowHeight = 30;
    let rowY = headerY + 24;
    data.passengers.forEach((p, i) => {
      if (i % 2 === 1) {
        doc.rect(LEFT, rowY, CONTENT_WIDTH, rowHeight).fill(COLORS.zebra);
      }
      doc.fillColor(COLORS.text).font('Helvetica').fontSize(11);
      doc.text(String(i + 1), LEFT + 12, rowY + 9);
      doc.text(p.fullName, LEFT + 50, rowY + 9, { width: 260, lineBreak: false });
      doc.text(p.passportNumber, LEFT + 330, rowY + 9);
      rowY += rowHeight;
    });

    // Dashed tear line
    const separatorY = Math.max(rowY + 40, 420);
    doc
      .strokeColor(COLORS.line)
      .lineWidth(1)
      .dash(4, { space: 4 })
      .moveTo(LEFT, separatorY)
      .lineTo(RIGHT, separatorY)
      .stroke()
      .undash();

    // Payment summary
    const paymentY = separatorY + 20;
    doc
      .fillColor(COLORS.muted)
      .font('Helvetica')
      .fontSize(9)
      .text('TOTAL PAID', LEFT, paymentY, { characterSpacing: 1 });
    doc
      .fillColor(COLORS.text)
      .font('Helvetica-Bold')
      .fontSize(18)
      .text(`${data.totalPrice.toFixed(2)} EGP`, LEFT, paymentY + 14, {
        width: CONTENT_WIDTH,
        align: 'right',
      });

    // Footer
    doc
      .fillColor(COLORS.muted)
      .font('Helvetica')
      .fontSize(8.5)
      .text(
        'Present this e-ticket and a valid passport matching the passenger name at check-in. Please arrive at the airport early.',
        LEFT,
        760,
        { width: CONTENT_WIDTH, align: 'center' },
      );

    doc.end();
  });
}