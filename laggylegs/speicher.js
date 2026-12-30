/* Einziger Zugriff auf den Gerätespeicher. Form wie Lehrkram.speicher (TOOL-VORGABEN 8/9), damit später nur diese Datei getauscht wird. */
window.Speicher = (() => {
  const V = 'laggylegs:', ersatz = {};
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('oski-darts:')) { const n = V + k.slice(11); if (localStorage.getItem(n) === null) localStorage.setItem(n, localStorage.getItem(k)); localStorage.removeItem(k); } } catch (e) { /* alter Name der App; gesperrt = nichts zu holen */ }
  const lies = k => { try { const t = localStorage.getItem(k); return t === null ? ersatz[k] ?? null : t; } catch (e) { return ersatz[k] ?? null; } };
  const setz = (k, t) => { try { localStorage.setItem(k, t); delete ersatz[k]; } catch (e) { ersatz[k] = t; } };
  const alle = () => { let a = []; try { a = Object.keys(localStorage); } catch (e) { /* gesperrt */ } return [...new Set([...a, ...Object.keys(ersatz)])]; };
  return {
    async liste(art) { return alle().filter(k => k.startsWith(V + art + ':')).map(k => ({ id: k.slice((V + art + ':').length) })); },
    async laden(art, id) { try { return JSON.parse(lies(V + art + ':' + id)); } catch (e) { return null; } },
    async speichern(art, id, daten) { setz(V + art + ':' + id, JSON.stringify(daten)); return id; },
    async loeschen(art, id) { const k = V + art + ':' + id; delete ersatz[k]; try { localStorage.removeItem(k); } catch (e) { /* gesperrt */ } }
  };
})();
