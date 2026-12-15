/* Prüfwerk – PDF-Export (jsPDF, lokal): Arbeit je Person mit Korrektur, Notenspiegel. */
(function () {
  'use strict';
  const B = window.PruefwerkBewertung;

  /* Standardschrift kennt nur WinAnsi: Zeichen außerhalb ersetzen */
  const ERSATZ = { '→': '->', '←': '<-', '↑': '^', '↓': 'v', '≥': '>=', '≤': '<=', '✓': 'ok', '✗': 'x', '…': '...', '°': '°', '−': '-', '•': '-' };
  const sauber = (s) => String(s == null ? '' : s).replace(/[→←↑↓≥≤✓✗…−•]/g, (c) => ERSATZ[c]).replace(/[^\x09\x0a\x0d\x20-\x7e\xa0-\xff„“”‚‘’–—€]/g, '?');
  const datum = (iso) => (iso ? new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '–');
  const zahl = (x) => (x == null ? '–' : String(Math.round(x * 2) / 2).replace('.', ','));

  function neuesDokument() {
    const { jsPDF } = window.jspdf;
    return new jsPDF({ unit: 'mm', format: 'a4' });
  }

  /* Schreibhilfe mit Zeilenumbruch und Seitenwechsel */
  function schreiber(doc, kopfzeile) {
    const L = 18, R = 192, U = 282;
    let y = 20;
    const s = {
      get y() { return y; },
      seite() {
        doc.addPage(); y = 20;
        if (kopfzeile) { doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(120); doc.text(sauber(kopfzeile), L, 12); doc.setTextColor(0); }
      },
      platz(h) { if (y + h > U) s.seite(); },
      text(t, o) {
        o = o || {};
        const gr = o.groesse || 10;
        doc.setFont(o.mono ? 'courier' : 'helvetica', o.fett ? 'bold' : (o.kursiv ? 'italic' : 'normal'));
        doc.setFontSize(gr);
        if (o.farbe) doc.setTextColor(...o.farbe); else doc.setTextColor(0);
        const x = L + (o.einzug || 0);
        const zeilen = doc.splitTextToSize(sauber(t), R - x);
        const h = gr * 0.42;
        zeilen.forEach((z) => { s.platz(h); doc.text(z, x, y); y += h; });
        y += o.abstand == null ? 1.2 : o.abstand;
        doc.setTextColor(0);
      },
      links_rechts(links, rechts, o) {
        o = o || {};
        const gr = o.groesse || 10;
        s.platz(gr * 0.45);
        doc.setFont('helvetica', o.fett ? 'bold' : 'normal'); doc.setFontSize(gr);
        const lz = doc.splitTextToSize(sauber(links), R - L - 40);
        doc.text(lz[0], L + (o.einzug || 0), y);
        doc.text(sauber(rechts), R, y, { align: 'right' });
        y += gr * 0.42 + 1.2;
        if (lz.length > 1) s.text(lz.slice(1).join(' '), { groesse: gr, fett: o.fett, einzug: o.einzug });
      },
      linie() { s.platz(4); doc.setDrawColor(200); doc.line(L, y - 1, R, y - 1); y += 3; },
      abstand(h) { y += h; }
    };
    return s;
  }

  /* Seiten für eine Person anhängen. g = Gesamtwertung (B.gesamt), prog = Funktion projekt → Zeilen */
  function teilnahmeSeiten(doc, arbeit, t, g, prog, erste) {
    const kopf = 'Prüfwerk · ' + arbeit.titel + ' · ' + t.alias;
    if (!erste) doc.addPage();
    const s = schreiber(doc, kopf);
    const v = arbeit.inhalt.versionen[t.version];
    const l = arbeit.loesung.versionen[t.version];
    const auto = t.auto || {};
    const kor = (t.korrektur && t.korrektur.aufgaben) || {};

    s.text(arbeit.titel, { groesse: 16, fett: true, abstand: 2 });
    s.text('Lerngruppe: ' + ((arbeit.lerngruppe && arbeit.lerngruppe.name) || '') + '    Name (Alias): ' + t.alias + '    Gruppe ' + t.version, { groesse: 10.5 });
    s.text('Abgegeben: ' + datum(t.abgegeben) + '    Korrigiert: ' + datum(t.auto_zeit), { groesse: 9, farbe: [90, 90, 90], abstand: 3 });
    s.text('Ergebnis: ' + zahl(g.summe) + ' von ' + zahl(g.max) + ' Punkten (' + String(g.prozent).replace('.', ',') + ' %)   Note: ' + g.note, { groesse: 13, fett: true, abstand: 2 });
    if (t.korrektur && t.korrektur.bemerkung) s.text('Bemerkung: ' + t.korrektur.bemerkung, { groesse: 10.5, kursiv: true, abstand: 2 });

    /* Übersicht */
    s.linie();
    const zeilen = g.liste.map((x) => x.id + ': ' + zahl(x.punkte) + '/' + zahl(x.max) + (x.hand ? '*' : ''));
    s.text('Punkte je Aufgabe: ' + zeilen.join('   '), { groesse: 9.5 });
    if (g.liste.some((x) => x.hand)) s.text('* von der Lehrkraft festgelegt', { groesse: 8, farbe: [110, 110, 110] });
    s.abstand(2);

    /* Theorie */
    s.text('Teil 1: Theorie', { groesse: 13, fett: true, abstand: 2 });
    v.theorie.forEach((a, i) => {
      const gi = g.liste.find((x) => x.id === a.id) || {};
      s.platz(22);
      s.links_rechts('Aufgabe ' + (i + 1) + ' (' + a.id + ')', zahl(gi.punkte) + ' / ' + zahl(gi.max) + ' P' + (gi.hand ? '*' : ''), { fett: true });
      s.text(a.text, { groesse: 9.5 });
      if (a.code) s.text(a.code.join('\n'), { mono: true, groesse: 8.5, einzug: 4 });
      const antwort = (t.theorie || {})[a.id];
      const auA = auto[a.id];
      s.text('Antwort: ' + B.antwortText(a, antwort), { groesse: 9.5, einzug: 3, farbe: auA && auA.status === 'richtig' ? [30, 110, 40] : [170, 40, 30] });
      s.text('Lösung: ' + B.loesungText(a, l[a.id]), { groesse: 9.5, einzug: 3, farbe: [80, 80, 80] });
      if (kor[a.id] && kor[a.id].bemerkung) s.text('Bemerkung: ' + kor[a.id].bemerkung, { groesse: 9.5, einzug: 3, kursiv: true });
      s.abstand(1.5);
    });

    /* Praxis */
    s.abstand(2);
    s.text('Teil 2: Praxis', { groesse: 13, fett: true, abstand: 2 });
    v.praxis.forEach((a) => {
      const gi = g.liste.find((x) => x.id === a.id) || {};
      const au = auto[a.id] || {};
      s.platz(30);
      s.links_rechts(a.id + ' ' + a.titel, zahl(gi.punkte) + ' / ' + zahl(gi.max) + ' P' + (gi.hand ? '*' : ''), { fett: true, groesse: 11 });
      s.text(a.text, { groesse: 9 });
      (au.kriterien || []).forEach((k) => {
        const zeichen = k.punkte === k.max ? 'ok ' : k.punkte > 0 ? '(ok) ' : 'x  ';
        s.links_rechts(zeichen + k.text, zahl(k.punkte) + '/' + zahl(k.max), { groesse: 9.5, einzug: 3 });
        (k.pruefungen || []).filter((p) => !p.ok).slice(0, 3).forEach((p) => s.text('Test: erwartet ' + p.soll + ', ergab ' + p.ist, { groesse: 8, einzug: 8, farbe: [110, 110, 110], abstand: 0.6 }));
      });
      if (!au.kriterien) s.text(au.status === 'leer' ? 'Nicht bearbeitet.' : 'Noch nicht automatisch korrigiert.', { groesse: 9.5, einzug: 3 });
      if (kor[a.id] && kor[a.id].bemerkung) s.text('Bemerkung: ' + kor[a.id].bemerkung, { groesse: 9.5, einzug: 3, kursiv: true });
      const projekt = (t.praxis || {})[a.id];
      if (projekt) {
        s.text('Programm:', { groesse: 9, fett: true, einzug: 3, abstand: 0.8 });
        prog(projekt).forEach((z) => s.text(z.text || ' ', { mono: true, groesse: 8, einzug: 6 + z.tiefe * 5, abstand: 0.3 }));
      }
      s.abstand(3);
    });
  }

  function einzeln(arbeit, t, g, prog) {
    const doc = neuesDokument();
    teilnahmeSeiten(doc, arbeit, t, g, prog, true);
    return doc;
  }
  function alle(arbeit, liste, prog) {
    const doc = neuesDokument();
    liste.forEach((x, i) => teilnahmeSeiten(doc, arbeit, x.t, x.g, prog, i === 0));
    return doc;
  }

  /* Notenspiegel mit allen Aliasnamen */
  function notenspiegel(arbeit, liste, schluessel, spiegel, schnitt) {
    const doc = neuesDokument();
    const s = schreiber(doc, 'Prüfwerk · ' + arbeit.titel + ' · Notenspiegel');
    s.text(arbeit.titel + ' – Notenspiegel', { groesse: 16, fett: true, abstand: 2 });
    s.text('Lerngruppe: ' + ((arbeit.lerngruppe && arbeit.lerngruppe.name) || '') + '    Stand: ' + datum(new Date().toISOString()), { groesse: 10 });
    s.text('Notenschlüssel: ' + schluessel.slice().sort((a, b) => b.ab - a.ab).map((x) => x.note + ' ab ' + x.ab + ' %').join(', '), { groesse: 9, farbe: [90, 90, 90], abstand: 3 });
    s.text(Object.entries(spiegel).map(([n, c]) => 'Note ' + n + ': ' + c).join('    '), { groesse: 11, fett: true });
    s.text('Durchschnitt: ' + schnitt + '    Teilnehmer: ' + liste.length, { groesse: 10.5, abstand: 3 });
    s.linie();
    s.links_rechts('Alias (Gruppe)', 'Punkte   Prozent   Note', { fett: true });
    liste.forEach((x) => s.links_rechts(x.t.alias + ' (' + x.t.version + ')' + (x.g.offen ? '  – unvollständig korrigiert' : ''),
      zahl(x.g.summe) + '/' + zahl(x.g.max) + '   ' + String(x.g.prozent).replace('.', ',') + ' %   ' + x.g.note, { groesse: 10 }));
    return doc;
  }

  window.PruefwerkPdf = { einzeln, alle, notenspiegel, sauber };
})();
