/* Schülerfirma – eingebaute Bilder (Symbole) für Produkte ohne Foto.
 * Jedes Produkt hat immer ein Bild: ein Foto oder ein Symbol. Ohne gewähltes Symbol wird eins
 * passend zum Namen vorgeschlagen. Gemeinsam genutzt von Kasse und Verwaltung. */
(function () {
  'use strict';
  const GRUPPEN = [
    ['Getränke', ['☕', '🍵', '🧋', '🥛', '🧃', '🥤', '💧', '🍶', '🧉', '🍹', '🥂', '🍼']],
    ['Backwaren', ['🥨', '🥐', '🥖', '🍞', '🥯', '🥪', '🌭', '🍔', '🥙', '🌯', '🍕', '🥞']],
    ['Süßes', ['🧁', '🍰', '🎂', '🍩', '🍪', '🧇', '🍫', '🍬', '🍭', '🍦', '🍨', '🥧']],
    ['Obst & Gemüse', ['🍎', '🍐', '🍊', '🍌', '🍇', '🍓', '🍉', '🥝', '🍒', '🥕', '🥒', '🥗']],
    ['Snacks', ['🥜', '🍿', '🧀', '🥚', '🍟', '🥟', '🍙', '🥓', '🍗', '🌮', '🫓', '🧆']],
    ['Schule & Sonstiges', ['✏️', '🖊️', '🖍️', '📓', '📒', '📏', '📐', '✂️', '🧽', '🎒', '👕', '🎁', '🎟️', '🧴', '🛍️', '⭐']]
  ];
  const ALLE = GRUPPEN.flatMap((g) => g[1]);
  // Stichwörter → Symbol (Reihenfolge = Vorrang)
  const WOERTER = [
    ['cappuccino', '☕'], ['latte', '☕'], ['espresso', '☕'], ['kaffee', '☕'], ['tee', '🍵'], ['kakao', '🍫'], ['schoko', '🍫'],
    ['milch', '🥛'], ['saft', '🧃'], ['schorle', '🧃'], ['limo', '🥤'], ['cola', '🥤'], ['wasser', '💧'], ['smoothie', '🥤'],
    ['brezel', '🥨'], ['laugen', '🥖'], ['baguette', '🥖'], ['croissant', '🥐'], ['brötchen', '🥪'], ['broetchen', '🥪'], ['sandwich', '🥪'],
    ['toast', '🍞'], ['brot', '🍞'], ['bagel', '🥯'], ['hot dog', '🌭'], ['würst', '🌭'], ['burger', '🍔'], ['pizza', '🍕'], ['wrap', '🌯'],
    ['muffin', '🧁'], ['kuchen', '🍰'], ['torte', '🎂'], ['donut', '🍩'], ['cookie', '🍪'], ['keks', '🍪'], ['waffel', '🧇'],
    ['bonbon', '🍬'], ['lolli', '🍭'], ['speiseeis', '🍦'], ['eiscreme', '🍦'], ['eis am stiel', '🍦'], ['pfannkuchen', '🥞'], ['crepe', '🥞'],
    ['apfel', '🍎'], ['birne', '🍐'], ['orange', '🍊'], ['banane', '🍌'], ['traube', '🍇'], ['obst', '🍇'], ['erdbeer', '🍓'],
    ['melone', '🍉'], ['kiwi', '🥝'], ['möhre', '🥕'], ['karotte', '🥕'], ['gurke', '🥒'], ['salat', '🥗'],
    ['nuss', '🥜'], ['popcorn', '🍿'], ['käse', '🧀'], ['gekochtes ei', '🥚'], ['pommes', '🍟'], ['chips', '🍟'],
    ['stift', '🖊️'], ['kuli', '🖊️'], ['bleistift', '✏️'], ['buntstift', '🖍️'], ['block', '📓'], ['heft', '📒'], ['lineal', '📏'],
    ['geodreieck', '📐'], ['schere', '✂️'], ['radier', '🧽'], ['shirt', '👕'], ['pulli', '👕'], ['beutel', '🛍️'], ['tasche', '🎒'],
    ['gutschein', '🎟️'], ['los', '🎟️'], ['geschenk', '🎁']];
  function vorschlag(name) {
    const n = String(name || '').toLowerCase();
    const t = WOERTER.find(([w]) => n.includes(w));
    return t ? t[1] : '🛍️';
  }
  const symbol = (p) => (p && (p.symbol || vorschlag(p.name))) || '🛍️';
  window.SfSymbole = { GRUPPEN, ALLE, vorschlag, symbol };
})();
