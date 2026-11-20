import PDFDocument from 'pdfkit';

export interface ETicketData {
  reference: string;
  flightNumber: string;
  cabinClass: string;
  seats: number;
  totalPrice: number;
  passengers: { fullName: string; passportNumber: string }[];
}

export function buildETicketPdf(data: ETicketData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(20).text('E-Ticket', { align: 'center' });
    doc.moveDown();
    doc.fontSize(12).text(`Booking reference: ${data.reference}`);
    doc.text(`Flight: ${data.flightNumber}`);
    doc.text(`Cabin: ${data.cabinClass}`);
    doc.text(`Seats: ${data.seats}`);
    doc.text(`Total paid: ${data.totalPrice} USD`);
    doc.moveDown();
    doc.text('Passengers:');
    data.passengers.forEach((p, i) => {
      doc.text(`${i + 1}. ${p.fullName} (passport ${p.passportNumber})`);
    });
    doc.end();
  });
}
