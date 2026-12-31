/* Laggy Legs: Verbindung zum Server (server/setup.sql). Auf lehrkram.de echt, sonst Demo mit demo.js als nachgebautem Server. */
window.Netz = (() => {
  const online = !window.LL_DEMO && /^(.+\.)?lehrkram\.de$|^localhost$/.test(location.hostname);
  const KEY = 'sb_publishable_2IKhZPx5TxakrvJ4HjC0sT_l_j3Mfn2'; // öffentlicher Schlüssel der Plattform
  async function rpc(fn, p) {
    const ab = new AbortController(), uhr = setTimeout(() => ab.abort(), 15000);
    try {
      const r = await fetch(location.origin + '/rest/v1/rpc/laggylegs_' + fn, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(p), signal: ab.signal });
      if (!r.ok) throw Error('Server ' + r.status); return await r.json();
    } finally { clearTimeout(uhr); }
  }
  /* true = das Gerät ist offline; sonst liegt es am Server oder am Weg dorthin */
  const weg = () => navigator.onLine === false;
  return { online, weg, ruf: (fn, p) => online ? rpc(fn, p) : Demoserver(fn, p) };
})();
