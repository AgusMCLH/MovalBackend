import { jsPDF } from 'jspdf';
import { logoBase64 } from './pdfLogo.js';

// Mismos colores del panel y del sitio.
const GREEN = [84, 119, 76];
const GREEN_DARK = [45, 86, 36];
const INK = [27, 27, 27];
const MUTED = [110, 110, 110];
const LINE = [217, 217, 217];
const RED = [161, 38, 34];

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 18;
const CONTENT_W = PAGE_W - MARGIN * 2;
const BOTTOM = PAGE_H - 20;

export function generateCampersPDF(campers, year, monitors = []) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  let y = MARGIN;

  const monitorsOf = (camper) =>
    camper.monitorIds.map((id) => monitors.find((monitor) => monitor.id === id)).filter(Boolean);
  const monitorLabel = (camper, withPhone = true) => {
    const list = monitorsOf(camper);
    if (!list.length) return 'Sin asignar';
    return list
      .map((monitor) => (withPhone && monitor.telephone ? `${monitor.name} (${monitor.telephone})` : monitor.name))
      .join(', ');
  };
  // Las fuentes estándar del PDF solo traen Latin-1 y la puntuación de Windows: emojis y alfabetos
  // no latinos salían como caracteres corruptos, así que se reemplazan por "?".
  const clean = (text) =>
    typeof text === 'string'
      ? text.replace(/[^\x00-\xFF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026\u20AC]/gu, '?')
      : Array.isArray(text)
        ? text.map(clean)
        : text;
  const rawText = doc.text.bind(doc);
  doc.text = (text, ...args) => rawText(clean(text), ...args);

  // Parte con salto de línea las palabras más anchas que `width` (un nombre de 100 letras sin espacios
  // no tiene dónde cortar y se salía de la hoja); el resto lo resuelve splitTextToSize.
  const wrap = (text, width) =>
    doc.splitTextToSize(
      clean(String(text)).replace(/\S+/g, (word) => {
        if (doc.getTextWidth(word) <= width) return word;
        const parts = [];
        let part = '';
        for (const char of word) {
          if (part && doc.getTextWidth(part + char) > width) {
            parts.push(part);
            part = '';
          }
          part += char;
        }
        return [...parts, part].join('\n');
      }),
      width
    );
  // Una sola línea: si no entra se corta con "…".
  const fit = (text, width) => {
    let value = clean(String(text));
    if (doc.getTextWidth(value) <= width) return value;
    while (value && doc.getTextWidth(`${value}…`) > width) value = value.slice(0, -1);
    return `${value}…`;
  };
  const color = (fn, rgb) => doc[fn](...rgb);
  const font = (style, size) => {
    doc.setFont('helvetica', style);
    doc.setFontSize(size);
  };

  // ---------- portada ----------
  color('setFillColor', GREEN);
  doc.rect(0, 0, PAGE_W, 14, 'F');
  doc.addImage(logoBase64, 'PNG', (PAGE_W - 64) / 2, 70, 64, 64);
  font('bold', 34);
  color('setTextColor', GREEN_DARK);
  doc.text('Moval', PAGE_W / 2, 158, { align: 'center' });
  font('normal', 16);
  color('setTextColor', INK);
  doc.text(`Campamentistas ${year}`, PAGE_W / 2, 168, { align: 'center' });
  color('setDrawColor', GREEN);
  doc.setLineWidth(0.8);
  doc.line(PAGE_W / 2 - 15, 176, PAGE_W / 2 + 15, 176);
  font('normal', 11);
  color('setTextColor', MUTED);
  doc.text(`${campers.length} inscriptos · ${monitors.length} monitores`, PAGE_W / 2, 186, {
    align: 'center',
  });
  doc.text(`Generado el ${new Date().toLocaleDateString('es-UY')}`, PAGE_W / 2, 193, {
    align: 'center',
  });

  // ---------- listado resumen ----------
  const newPage = () => {
    doc.addPage();
    y = MARGIN;
  };
  const sectionTitle = (text) => {
    font('bold', 18);
    color('setTextColor', GREEN_DARK);
    doc.text(text, MARGIN, y + 5);
    color('setDrawColor', GREEN);
    doc.setLineWidth(0.6);
    doc.line(MARGIN, y + 8, PAGE_W - MARGIN, y + 8);
    y += 15;
  };

  newPage();
  sectionTitle('Listado');
  const cols = [
    { label: 'Nombre', x: MARGIN, w: 62 },
    { label: 'Edad', x: MARGIN + 64, w: 12 },
    { label: 'Cédula', x: MARGIN + 78, w: 24 },
    { label: 'Monitores', x: MARGIN + 104, w: 70 },
  ];
  const listHeader = () => {
    font('bold', 9);
    color('setTextColor', MUTED);
    cols.forEach((col) => doc.text(col.label, col.x, y));
    color('setDrawColor', LINE);
    doc.setLineWidth(0.3);
    doc.line(MARGIN, y + 2, PAGE_W - MARGIN, y + 2);
    y += 7;
  };
  listHeader();
  campers.forEach((camper) => {
    if (y > BOTTOM) {
      newPage();
      listHeader();
    }
    font('normal', 9);
    color('setTextColor', INK);
    const cells = [camper.name, `${camper.age}`, `${camper.dni}`];
    cells.forEach((cell, i) => {
      doc.text(fit(cell, cols[i].w), cols[i].x, y);
    });
    // Los monitores pueden ser varios: esa celda ocupa las líneas que necesite.
    const monitorLines = wrap(monitorLabel(camper, false), cols[3].w);
    doc.text(monitorLines, cols[3].x, y, { lineHeightFactor: 1.15 });
    const rowEnd = y + (monitorLines.length - 1) * 4 + 2.2;
    color('setDrawColor', LINE);
    doc.setLineWidth(0.15);
    doc.line(MARGIN, rowEnd, PAGE_W - MARGIN, rowEnd);
    y = rowEnd + 4.3;
  });
  if (!campers.length) {
    font('normal', 10);
    color('setTextColor', MUTED);
    doc.text('Todavía no hay inscriptos en este campamento.', MARGIN, y);
  }

  // ---------- fichas ----------
  const LABEL_W = 42;
  const LINE_H = 4.1;

  // Un campo: etiqueta a la izquierda, valor con salto de línea a la derecha.
  const buildRows = (camper) => {
    const none = (value, empty) => value || empty;
    const meds = camper.medications.length
      ? camper.medications
          .map((med) => `${med.name}${med.dosage ? ` — ${med.dosage}` : ''}`)
          .join('\n')
      : 'Ninguna';
    return [
      {
        title: 'Datos personales',
        rows: [
          ['Edad', `${camper.age} años`],
          ['Cédula', `${camper.dni}`],
          ['Domicilio', camper.direction],
          ['Monitores', monitorLabel(camper)],
        ],
      },
      {
        title: 'Contacto',
        rows: [
          ['Celular de padre/madre', `${camper.parentsCellphone}`],
          ['Teléfono particular', none(camper.telephone, '—')],
        ],
      },
      {
        title: 'Salud',
        rows: [
          ['Sociedad médica', camper.hospital],
          ['Emergencia médica', camper.medicalEmergency],
          ['Enfermedad', camper.illness],
          ['Propenso a sufrir', camper.susceptibleIllness.join(', ') || 'Ninguna'],
          ['Tratamiento', camper.treatment],
          ['Contraindicaciones', camper.contraindications, camper.contraindications !== 'Ninguna'],
          ['Medicación', meds],
        ],
      },
    ];
  };

  campers.forEach((camper, index) => {
    const sections = buildRows(camper);
    font('normal', 9.5);
    const measured = sections.map((section) => ({
      ...section,
      rows: section.rows.map(([label, value, warn]) => {
        const lines = wrap(value, CONTENT_W - LABEL_W);
        return { label, lines, warn, h: Math.max(lines.length, 1) * LINE_H + 1.0 };
      }),
    }));

    // Una ficha nunca se corta: si no entra en lo que queda de la hoja, pasa a la siguiente.
    const total =
      18 + measured.reduce((sum, s) => sum + 9 + s.rows.reduce((a, r) => a + r.h, 0), 0);
    if (index === 0 || y + total > BOTTOM) newPage();
    else y += 8;

    color('setFillColor', GREEN);
    doc.rect(MARGIN, y, CONTENT_W, 12, 'F');
    font('bold', 14);
    color('setTextColor', [255, 255, 255]);
    // Reserva el ancho de "Ficha X de Y" para que un nombre largo no se pise con él.
    doc.text(fit(camper.name, CONTENT_W - 50), MARGIN + 4, y + 8);
    font('normal', 9);
    doc.text(`Ficha ${index + 1} de ${campers.length}`, PAGE_W - MARGIN - 4, y + 8, {
      align: 'right',
    });
    y += 12 + 6;

    measured.forEach((section) => {
      font('bold', 11);
      color('setTextColor', GREEN_DARK);
      doc.text(section.title, MARGIN, y);
      color('setDrawColor', GREEN);
      doc.setLineWidth(0.4);
      doc.line(MARGIN, y + 1.8, PAGE_W - MARGIN, y + 1.8);
      y += 7;
      section.rows.forEach((row) => {
        // Ficha excepcionalmente larga: sigue en la hoja siguiente en vez de salirse del papel.
        if (y + row.h > BOTTOM) newPage();
        font('normal', 9);
        color('setTextColor', MUTED);
        doc.text(row.label, MARGIN, y);
        font(row.warn ? 'bold' : 'normal', 9.5);
        color('setTextColor', row.warn ? RED : INK);
        doc.text(row.lines, MARGIN + LABEL_W, y);
        y += row.h;
      });
      y += 2;
    });
  });

  // ---------- pie de página ----------
  const pages = doc.getNumberOfPages();
  for (let page = 2; page <= pages; page += 1) {
    doc.setPage(page);
    font('normal', 8);
    color('setTextColor', MUTED);
    doc.text(`Moval ${year}`, MARGIN, PAGE_H - 10);
    doc.text(`${page - 1} / ${pages - 1}`, PAGE_W - MARGIN, PAGE_H - 10, { align: 'right' });
  }

  return doc.output('arraybuffer');
}
