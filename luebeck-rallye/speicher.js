/* Einziger Zugriff auf den Gerätespeicher. Form wie Lehrkram.speicher (TOOL-VORGABEN 8/9). */
window.Speicher = (() => {
  const V = 'luebeck-rallye:', ersatz = {};
  let geht = true;
  try { localStorage.setItem(V + 'probe', '1'); geht = localStorage.getItem(V + 'probe') === '1'; localStorage.removeItem(V + 'probe'); } catch (e) { geht = false; }
  return {
    geht: () => geht,
    async laden(art, id) { const k = V + art + ':' + id; try { return JSON.parse(localStorage.getItem(k) ?? ersatz[k] ?? 'null'); } catch (e) { return ersatz[k] ? JSON.parse(ersatz[k]) : null; } },
    async speichern(art, id, daten) { const k = V + art + ':' + id, t = JSON.stringify(daten); try { localStorage.setItem(k, t); geht = true; } catch (e) { ersatz[k] = t; geht = false; } return id; },
    async loeschen(art, id) { const k = V + art + ':' + id; delete ersatz[k]; try { localStorage.removeItem(k); } catch (e) { /* gesperrt */ } }
  };
})();
