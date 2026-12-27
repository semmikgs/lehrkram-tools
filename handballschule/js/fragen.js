/* Theorieeinheit: Fragen zu Regeln und Taktik fuer das Taktikquiz. Erste Antwort ist richtig, gemischt wird beim Anzeigen. */
(function (g) {
  const F = [
    ['Wie weit ist die Torraumlinie vom Tor entfernt?', '6 Meter', '7 Meter', '9 Meter', '4 Meter'],
    ['Wie weit ist die gestrichelte Freiwurflinie vom Tor entfernt?', '9 Meter', '6 Meter', '7 Meter', '12 Meter'],
    ['Wie viele Schritte darfst du mit dem Ball in der Hand machen?', 'Drei', 'Zwei', 'Vier', 'Fünf'],
    ['Wie lange darfst du den Ball festhalten, ohne zu prellen oder abzuspielen?', '3 Sekunden', '5 Sekunden', '1 Sekunde', '10 Sekunden'],
    ['Wie viele Spieler eines Teams stehen höchstens auf dem Feld?', 'Sieben, mit Torwart', 'Sechs, mit Torwart', 'Acht, mit Torwart', 'Elf, mit Torwart'],
    ['Wie groß ist ein Handballfeld?', '40 mal 20 Meter', '30 mal 15 Meter', '50 mal 25 Meter', '28 mal 15 Meter'],
    ['Wer darf den Torraum betreten?', 'Nur der Torwart', 'Alle Abwehrspieler', 'Nur der Kreisläufer', 'Jeder ohne Ball'],
    ['Wie viel Abstand muss die Abwehr beim Freiwurf halten?', '3 Meter', '1 Meter', '5 Meter', '9 Meter'],
    ['Du hast geprellt und den Ball wieder gefangen. Was darfst du nicht?', 'Noch einmal prellen', 'Abspielen', 'Aufs Tor werfen', 'Drei Schritte machen'],
    ['Wie lange dauert eine Zeitstrafe?', '2 Minuten', '1 Minute', '5 Minuten', '10 Minuten'],
    ['Wann zählt ein Tor?', 'Wenn der Ball ganz über der Torlinie ist', 'Wenn der Ball die Torlinie berührt', 'Wenn der Torwart den Ball berührt', 'Wenn der Ball den Pfosten trifft'],
    ['Was gibt es, wenn der Ball über die Seitenlinie geht?', 'Einwurf', 'Abwurf', 'Siebenmeter', 'Anwurf'],
    ['Wer hat nach einem Tor Anwurf?', 'Das Team, das das Tor bekommen hat', 'Das Team, das getroffen hat', 'Das Team, das führt', 'Das entscheidet ein Münzwurf'],
    ['Wer muss beim Anwurf bis zum Pfiff in der eigenen Hälfte bleiben?', 'Das Team, das anwirft', 'Das Team, das getroffen hat', 'Nur die beiden Torwarte', 'Nur die Außenspieler'],
    ['Was ist passives Spiel?', 'Das Team versucht nicht erkennbar, ein Tor zu werfen', 'Die Abwehr bleibt am Kreis stehen', 'Der Torwart verlässt sein Tor', 'Ein Spieler ruht sich aus'],
    ['Eine klare Torchance wird durch ein Foul verhindert. Was gibt es?', 'Siebenmeter', 'Einwurf', 'Anwurf', 'Abwurf'],
    ['Was ist ein Kempa-Trick?', 'Ein Spieler fängt den Ball im Sprung über dem Torraum und wirft', 'Zwei Spieler tauschen ihre Seiten', 'Der Torwart wirft über das ganze Feld', 'Ein Pass zwischen den Beinen durch'],
    ['Euer Torwart hält den Ball. Was machst du zuerst?', 'Sofort nach vorn sprinten', 'Beim Torwart stehen bleiben', 'Mit den anderen jubeln', 'Den Gegner festhalten'],
    ['Warum lohnt sich ein schneller Anwurf?', 'Die Abwehr steht noch nicht richtig', 'Das Tor zählt dann doppelt', 'Der Schiedsrichter schaut nicht hin', 'Der Torwart darf nicht halten'],
    ['Wie steht eine 6:0-Abwehr?', 'Alle sechs stehen am Torraum', 'Einer steht weit vorn', 'Drei stehen vorn, drei hinten', 'Alle sechs stehen an der Mittellinie'],
    ['Was ist bei einer 5:1-Abwehr anders als bei 6:0?', 'Ein Abwehrspieler steht vorgezogen', 'Fünf stehen an der Mittellinie', 'Der Torwart spielt vorn mit', 'Ein Spieler sitzt auf der Bank'],
    ['Was passiert beim Kreuzen?', 'Zwei Angreifer tauschen ihre Laufwege', 'Der Ball fliegt quer über das Feld', 'Zwei Abwehrspieler stoßen zusammen', 'Der Kreisläufer wirft von außen'],
    ['Wohin läufst du beim Anstoßen?', 'In die Lücke zwischen zwei Abwehrspielern', 'Genau auf einen Abwehrspieler zu', 'Zurück zur Mittellinie', 'Zur Seitenlinie'],
    ['Was macht der Kreisläufer bei einer Sperre?', 'Er stellt sich dem Abwehrspieler in den Weg', 'Er hält den Abwehrspieler fest', 'Er stellt sich vor den Torwart', 'Er blockt den Wurf'],
    ['Was heißt Doppelpass?', 'Abspielen, freilaufen und den Ball zurückbekommen', 'Zwei Bälle auf einmal passen', 'Zweimal prellen und passen', 'Ein Pass über zwei Mitspieler'],
    ['Wo stehst du in der Abwehr richtig?', 'Zwischen deinem Gegner und dem Tor', 'Hinter deinem Gegner', 'Neben dem eigenen Torwart', 'Möglichst weit vom Gegner weg'],
    ['Ihr seid ein Spieler mehr. Was hilft am besten?', 'Schnell passen, bis jemand frei ist', 'Sofort von weit werfen', 'Den Ball lange prellen', 'Alle laufen an den Kreis'],
    ['Welche drei Positionen bilden den Rückraum?', 'Links, Mitte und rechts', 'Links außen, rechts außen und Kreis', 'Torwart, Mitte und Kreis', 'Kreis, links außen und Mitte'],
    ['Was darfst du in der Abwehr nicht?', 'Von hinten in den Wurfarm greifen', 'Dich in den Weg stellen', 'Den Ball mit offener Hand wegspielen', 'Beim Wurf blocken'],
    ['Wer muss zurück, wenn ihr den Ball verliert?', 'Alle Feldspieler, sofort', 'Nur der Kreisläufer', 'Nur die Außen', 'Niemand, der Torwart reicht']];
  const mische = (l, rnd) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor((rnd || Math.random)() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const M = { FRAGEN: F, ziehe: n => mische(F).slice(0, n).map(q => ({ frage: q[0], richtig: q[1], antworten: mische(q.slice(1)) })) }; if (typeof module !== 'undefined' && module.exports) module.exports = M; else g.Fragen = M;
})(this);
