#!/usr/bin/env python3
"""nuLiga-Abruf für trainerwerk (läuft auf dem Server, z. B. jede Minute per systemd-Timer).

Ein Durchlauf:
  1. liest die Leseregel (public.tw_nuliga_regel, vom Admin im Konfigurator gepflegt),
  2. erledigt offene Prüfaufträge (public.tw_nuliga_test: Einrichtung und Konfigurator),
  3. holt fällige Staffeln neu (public.tw_nuliga_staffel – nur Staffeln, die Trainer eingetragen und zuletzt genutzt haben).
     Regel mit abruf.modus = "zufall" (Standard): so wenige Abrufe wie möglich, nie zu festen Zeiten –
       * einmal am Tag VOR einem Spieltag der Staffel (irgendein Spiel, auch ohne eigenes Team), zu einer Uhrzeit,
         die jeden Tag neu ausgewürfelt wird (abruf.fenster, Standard 09:00–20:00); spielfreie Tage: kein Abruf,
       * nach jedem Spiel eines eingetragenen Teams: Spielende (Anpfiff + spieldauer_min) + zufällig 8–15 min,
       * hat die Staffel gar keine kommenden Spiele mehr (Saisonpause): einmal pro Woche an einem zufälligen Tag,
         damit ein neuer Spielplan gefunden wird (abruf.ruhe_tage, Standard 7).
     Regel mit abruf.modus = "bedarf" (seit 21.12.2026, Standard): KEIN Zeitplan. Eine Staffel wird nur geholt, wenn
       jemand ihre Daten aktiv aufgerufen hat (tw_nuliga_staffel.angefragt neuer als der letzte Abruf – gesetzt von
       trainerwerk, Anwesenheit und Teamseite, nicht von Kalender-Abos) UND es zu diesem Zeitpunkt nötig war:
         * Stand älter als zufällig alter_std (12–36 h, je Staffel und Stand neu gewürfelt),
         * am Tag vor einem Spiel eines eingetragenen Teams (einmal an diesem Tag),
         * nach Ende eines eigenen Spiels (Anpfiff + spieldauer_min + nach_spiel_min, 10–12 min).
       Ausgeführt zufällig verzoegerung_min (3–15 min) nach dem ersten Durchlauf, der den Bedarf sieht – nur im
       fenster (08–23 Uhr), sonst am nächsten Morgen. Ohne neuen Aufruf: nie.
     Ohne modus: wie früher feste Zeiten (abruf.zeiten) und vor_spiel_min/nach_spiel_min.
     Außerdem: wenn ein Trainer selbst aktualisiert hat (einmal am Tag) oder der Admin „neu abrufen“ wählt (jetzt_abrufen).
     Je Durchlauf höchstens 2 Staffeln, zwischen zwei Seiten 2–6 s Pause (zufällig).

Die Regel beschreibt, WO auf den nuLiga-Seiten was steht (URLs, Spalten, Muster). Ändert nuLiga etwas,
passt der Admin nur die Regel an – dieses Skript bleibt gleich.

Aufruf:   TW_NULIGA_DB="postgresql://postgres:…@127.0.0.1:5432/postgres" python3 abruf.py
          python3 abruf.py --link "<nuLiga-Link>" [--team "MTV Schwarmstedt"] [--regel regel.json]   (nur lesen, ohne Datenbank)
Braucht:  python3-requests, python3-bs4, python3-psycopg2 (nur für den Datenbank-Teil)
"""
import argparse
import datetime
import ipaddress
import json
import os
import random
import re
import sys
import time
from urllib.parse import parse_qs, urljoin, urlparse

import requests
from bs4 import BeautifulSoup


KONTAKT = "https://lehrkram.de/kontakt/"
STANDARD_UA = "Mozilla/5.0 (compatible; lehrkram.de trainerwerk; +" + KONTAKT + ")"
SPERRE = datetime.timedelta(hours=24)      # nach 403/429: alle Abrufe so lange aussetzen


class Abgelehnt(Exception):
    """nuLiga hat den Abruf abgelehnt (403/429) – nicht weiter anklopfen."""


class LeseFehler(Exception):
    pass


def text(el):
    return re.sub(r"\s+", " ", el.get_text(" ") if el else "").strip()


# Zeichen, die urlparse und requests unterschiedlich lesen könnten (oder die in Links nichts verloren haben)
VERBOTEN = re.compile(r"[@\\\s\x00-\x1f\x7f]")
HOSTZEICHEN = re.compile(r"^[a-z0-9.-]+$")
# Fest eingebaute Grundmenge: Die Regel darf die erlaubten Hosts nur einschränken, nie erweitern.
ERLAUBT = ("liga.nu",)


def host_erlaubt(host, regel):
    """Host muss zu ERLAUBT gehören und – falls die Regel eine Liste hat – auch dazu. IP-Adressen nie."""
    try:
        ipaddress.ip_address(host.strip("[]"))
        return False
    except ValueError:
        pass
    passt = lambda h, liste: any(h == x or h.endswith("." + x) for x in liste)
    if not passt(host, ERLAUBT):
        return False
    eigene = [x for x in (regel.get("hosts") or []) if isinstance(x, str) and passt(x.lower(), ERLAUBT)]
    return passt(host, eigene) if eigene else True


def url_pruefen(url, host):
    """Jede abgerufene Adresse – unabhängig von der Regel: nur https, genau der Host des geprüften Links,
    kein Benutzer/Passwort, kein anderer Port als 443. Schützt den Server davor, Adressen im Heimnetz abzurufen."""
    if not isinstance(url, str) or VERBOTEN.search(url):
        raise LeseFehler("Unzulässige Adresse (Sonderzeichen).")
    u = urlparse(url)
    try:
        port = u.port
    except ValueError:
        raise LeseFehler("Unzulässige Adresse (Port).")
    if u.scheme != "https" or (u.hostname or "").lower() != host or u.username or u.password or port not in (None, 443):
        raise LeseFehler(f"Unzulässige Adresse: nur https://{host}/… ist erlaubt.")
    if not host_erlaubt(host, {}):
        raise LeseFehler("Unzulässige Adresse: nur nuLiga-Server.")
    return url


def link_zerlegen(link, regel):
    """Gleiche Prüfung wie public.tw_nuliga_link in der Datenbank."""
    link = (link or "").strip()
    if VERBOTEN.search(link):
        raise LeseFehler("Der Link enthält unzulässige Zeichen (z. B. @, \\ oder Leerzeichen).")
    u = urlparse(link)
    host = (u.hostname or "").lower()
    if u.scheme != "https" or not host:
        raise LeseFehler("Bitte den vollständigen Link (beginnt mit https://) einfügen.")
    try:
        port = u.port
    except ValueError:
        port = -1
    if u.username or u.password or port not in (None, 443) or not HOSTZEICHEN.match(host):
        raise LeseFehler("Unzulässiger Link (Benutzer, Port oder Hostname).")
    if not host_erlaubt(host, regel):
        raise LeseFehler(f"Das ist kein nuLiga-Link ({host}).")
    i = u.path.find("/wa/")
    champ = re.search(r"[?&]championship=([^&#]+)", link)
    group = re.search(r"[?&]group=([0-9]+)", link)
    m = f"https://{host}{u.path[:i + 4]}" if i >= 0 else None     # basis aus geprüften Teilen neu zusammensetzen
    if not (m and champ and group):
        raise LeseFehler("Im Link fehlt die Staffel (championship und group). Bitte den Link der Tabellen-Seite deiner Staffel nehmen.")
    verband = (parse_qs(u.query).get("federation") or [None])[0]
    if not verband:
        vm = re.search((regel.get("verband") or {}).get("aus_host", r"^([a-z]+)-"), host)
        verband = vm.group(1).upper() if vm else ""
    if not re.fullmatch(r"[A-Za-z0-9]*", verband or ""):
        verband = ""
    return {"basis": m, "championship": champ.group(1), "group": group.group(1), "verband": verband, "host": host}


class Leser:
    """Liest eine Staffel nach der Regel. protokoll sammelt jeden Schritt (für den Konfigurator)."""

    def __init__(self, regel, abrufen=None):
        self.regel = regel
        self.protokoll = []
        a = regel.get("abruf", {})
        self.timeout = a.get("timeout", 30)
        self.sitzung = requests.Session()
        # ehrliche Kennung mit Kontaktadresse (die Regel kann den Text ändern, die Kontaktadresse kommt immer dazu)
        ua = str(a.get("user_agent") or STANDARD_UA)
        self.sitzung.headers["User-Agent"] = ua if "+http" in ua else ua.rstrip(")") + ("; +" if ua.endswith(")") else " (+") + KONTAKT + ")"
        self._abrufen = abrufen          # für Tests: Funktion url -> html
        self._erster = True
        self.host = None                 # wird in lesen() aus dem geprüften Link gesetzt; nur dieser Host darf abgerufen werden

    def log(self, s):
        self.protokoll.append(s)

    def seite(self, url):
        if not self.host:
            raise LeseFehler("Kein geprüfter Link.")
        url_pruefen(url, self.host)
        if not self._erster and not self._abrufen:
            time.sleep(random.uniform(2, 6))   # nuLiga schonen, kein fester Takt
        self._erster = False
        if self._abrufen:
            html = self._abrufen(url)
        else:
            for _ in range(4):           # Weiterleitungen selbst prüfen, höchstens 3
                r = self.sitzung.get(url, timeout=self.timeout, allow_redirects=False)
                if r.status_code in (301, 302, 303, 307, 308) and r.headers.get("Location"):
                    url = url_pruefen(urljoin(url, r.headers["Location"]), self.host)
                    continue
                break
            else:
                raise LeseFehler("Zu viele Weiterleitungen.")
            if r.status_code in (403, 429):
                raise Abgelehnt(f"nuLiga antwortet mit Status {r.status_code} – Abrufe ruhen 24 h ({url})")
            if r.status_code != 200:
                raise LeseFehler(f"nuLiga antwortet mit Status {r.status_code} ({url})")
            r.encoding = r.encoding or "utf-8"
            html = r.text
        self.log(f"geladen: {url} ({len(html)} Zeichen)")
        return BeautifulSoup(html, "html.parser")

    def url(self, art, teile, **extra):
        vorlage = self.regel["urls"][art]
        werte = dict(basis=teile["basis"], championship=teile["championship"], group=teile["group"], verband=teile["verband"], **extra)
        return vorlage.format(**werte)

    # --- Tabelle ---
    def tabelle(self, doc):
        r = self.regel["tabelle"]
        felder, anker, minimum = r["felder"], r.get("team_link", "teamPortrait"), r.get("min_spalten", 8)
        zeilen = []
        for tr in doc.find_all("tr"):
            tds = tr.find_all("td")
            m = next((i for i, td in enumerate(tds) if td.select_one(f'a[href*="{anker}"]')), -1)
            if m < 1 or len(tds) < m + minimum:
                continue
            z = {}
            for feld, versatz in felder.items():
                i = m + versatz
                z[feld] = text(tds[i]) if 0 <= i < len(tds) else ""
            if not str(z.get("rang", "")).isdigit():
                continue
            z["rang"] = int(z["rang"])
            zeilen.append(z)
        self.log(f"Tabelle: {len(zeilen)} Mannschaften erkannt")
        return zeilen

    # --- Spielplan ---
    def spielplan(self, doc):
        r = self.regel["spielplan"]
        felder = r["felder"]
        datum_m, zeit_m, erg_m = re.compile(r["datum"]), re.compile(r["zeit"]), re.compile(r["erg"])
        loc_m = re.compile(r.get("location", r"location=(\d+)"))
        spiele, datum = [], ""
        for tr in doc.find_all("tr"):
            tds = tr.find_all("td")
            if len(tds) < r.get("min_spalten", 6):
                continue
            texte = [text(td) for td in tds]
            for x in texte:
                if datum_m.match(x):
                    datum = x
                    break
            i_zeit = next((i for i, x in enumerate(texte) if zeit_m.match(x)), -1)
            if i_zeit < 0 or not datum:
                continue
            i_ort = next((i for i, td in enumerate(tds) if td.select_one(f'a[href*="{r.get("halle_link", "courtInfo")}"]')), i_zeit + 1)
            werte = {}
            for feld, versatz in felder.items():
                i = i_ort + versatz
                werte[feld] = texte[i] if 0 <= i < len(texte) else ""
            if not werte.get("heim") or not werte.get("gast"):
                continue
            a = tds[i_ort].find("a") if i_ort < len(tds) else None
            loc = ""
            if a and a.get("href"):
                lm = loc_m.search(a["href"])
                loc = lm.group(1) if lm else ""
            spiele.append({
                "datum": datum, "zeit": zeit_m.match(texte[i_zeit]).group(0),
                "nr": werte.get("nr", ""), "hallenNr": werte.get("hallenNr", ""),
                "hallenTitel": (a.get("title") or "") if a else "", "location": loc,
                "heim": werte["heim"], "gast": werte["gast"],
                "erg": werte.get("erg", "") if erg_m.match(werte.get("erg", "")) else "",
            })
        self.log(f"Spielplan: {len(spiele)} Spiele erkannt")
        return spiele

    # --- Halle ---
    def halle(self, teile, loc):
        r = self.regel["halle"]
        doc = self.seite(self.url("halle", teile, location=loc))
        name = text(doc.find(r.get("titel", "h1")))
        vorher = None
        while vorher != name:            # Muster so oft anwenden, bis sich nichts mehr ändert (Reihenfolge egal)
            vorher = name
            for muster in r.get("titel_weg", []):
                name = re.sub(muster, "", name, flags=re.I).strip()
        zeilen = []
        stichwort = r.get("adresse_ueberschrift", "hallenadresse").lower()
        h = next((x for x in doc.find_all(["h2", "h3"]) if stichwort in x.get_text().lower()), None)
        if h:
            teile_t = []
            for sib in h.next_siblings:
                if getattr(sib, "name", None) in ("h1", "h2", "h3"):
                    break
                teile_t.append(sib.get_text("\n") if hasattr(sib, "get_text") else str(sib))
            zeilen = [re.sub(r"\s+", " ", z).strip() for z in "\n".join(teile_t).split("\n")]
            zeilen = [z for z in zeilen if z]
        plz = re.compile(r.get("plz", r"\b\d{5}\b"))
        i = next((i for i, z in enumerate(zeilen) if plz.search(z)), -1)
        if i >= 0:
            p = zeilen[i]
            if re.fullmatch(r"\d{5}", p) and i + 1 < len(zeilen):
                p += " " + zeilen[i + 1]
            adresse = ", ".join(zeilen[max(0, i - 1): i] + [p])
        else:
            adresse = ", ".join(zeilen[:2])
        self.log(f"Halle {loc}: {name or '?'} | {adresse or '?'}")
        return {"name": name, "adresse": adresse}

    def lesen(self, link, team=None, alte_hallen=None, bekannte_hallen=None, alt=None):
        """alte_hallen: Hallen dieser Staffel; bekannte_hallen: Hallen aller Staffeln (geteilt, wird ergänzt);
        alt: bisherige Daten – stehen dort dieselben Ergebnisse, wird die Tabelle nicht neu geholt (eine Seite weniger)."""
        teile = link_zerlegen(link, self.regel)
        self.host = teile["host"]
        self.log(f"Staffel: championship={teile['championship']} group={teile['group']} verband={teile['verband'] or '–'}")
        plan = self.spielplan(self.seite(self.url("spielplan", teile)))
        alt_tab = (alt or {}).get("tabelle") or []
        if alt_tab and plan and ergebnisse(plan) == ergebnisse((alt or {}).get("spiele") or []):
            tab = alt_tab
            self.log("Tabelle: keine neuen Ergebnisse – bisherige Tabelle bleibt (nicht neu geholt)")
        else:
            tab = self.tabelle(self.seite(self.url("tabelle", teile)))
        if not tab and not plan:
            raise LeseFehler("Weder Tabelle noch Spiele gefunden. Entweder stimmt der Link nicht, oder nuLiga hat seine Seiten geändert "
                             "(dann muss die Leseregel im Konfigurator angepasst werden).")
        geteilt = bekannte_hallen if bekannte_hallen is not None else {}
        hallen = {}
        if "halle" in self.regel.get("urls", {}):
            for loc in sorted({s["location"] for s in plan if s["location"]}):
                for quelle in (alte_hallen or {}, geteilt):          # schon bekannt (diese oder eine andere Staffel)?
                    if loc in quelle and quelle[loc].get("name"):
                        hallen[loc] = quelle[loc]
                        break
                if loc in hallen:
                    continue
                try:
                    hallen[loc] = geteilt[loc] = self.halle(teile, loc)
                except Abgelehnt:
                    raise               # Ablehnung: sofort aufhören, nicht die nächste Halle versuchen
                except Exception as e:  # eine fehlende Halle ist kein Abbruch
                    self.log(f"Halle {loc}: nicht lesbar ({e})")
        warnungen = []
        if not tab:
            warnungen.append("Keine Tabelle erkannt.")
        if not plan:
            warnungen.append("Keine Spiele erkannt.")
        if team:
            t = team.lower()
            n_tab = sum(1 for z in tab if t in z.get("team", "").lower())
            n_sp = sum(1 for s in plan if t in s["heim"].lower() or t in s["gast"].lower())
            self.log(f"Team „{team}“: {n_tab} Tabellenzeile(n), {n_sp} Spiel(e)")
            if not n_tab and not n_sp:
                warnungen.append(f"„{team}“ kommt in dieser Staffel nicht vor – Schreibweise wie auf nuLiga verwenden.")
        for w in warnungen:
            self.log("Achtung: " + w)
        return {
            "stand": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
            "tabelle": tab, "spiele": plan, "hallen": hallen, "warnungen": warnungen,
        }


# ---------------- Datenbank-Teil ----------------

def verbinden():
    import psycopg2
    dsn = os.environ.get("TW_NULIGA_DB") or os.environ.get("DATABASE_URL")
    if not dsn:
        sys.exit("TW_NULIGA_DB (Verbindung zur Datenbank) ist nicht gesetzt.")
    con = psycopg2.connect(dsn)
    con.autocommit = True
    return con


ZONE = None


def jetzt():
    global ZONE
    if ZONE is None:
        from zoneinfo import ZoneInfo
        ZONE = ZoneInfo("Europe/Berlin")
    return datetime.datetime.now(ZONE)


def anpfiffe(daten, teams):
    """Anpfiff-Zeiten (Berlin) der Spiele, an denen eines der eingetragenen Teams beteiligt ist."""
    t = [x.lower() for x in (teams or []) if x]
    aus = []
    for s in (daten or {}).get("spiele", []):
        if t and not any(x in s.get("heim", "").lower() or x in s.get("gast", "").lower() for x in t):
            continue
        if not t:
            continue
        try:
            d = datetime.datetime.strptime(f"{s['datum']} {s['zeit'][:5]}", "%d.%m.%Y %H:%M")
        except (KeyError, ValueError):
            continue
        aus.append(d.replace(tzinfo=jetzt().tzinfo))
    return aus


def _uhrzeit(z, standard):
    try:
        h, m = (int(x) for x in str(z).split(":"))
        return h * 60 + m
    except (ValueError, TypeError):
        return standard


def _wuerfel(*teile):
    """Zufall, der für dieselben Teile gleich bleibt (damit ein Termin nicht bei jedem Durchlauf neu gezogen wird),
    aber jeden Tag bzw. für jedes Spiel neu ist. Das Geheimnis (Prozess-unabhängig) macht ihn von außen nicht vorhersagbar."""
    geheim = os.environ.get("TW_NULIGA_ZUFALL", "") or (os.environ.get("TW_NULIGA_DB", "") + "|lehrkram")
    return random.Random("|".join(str(t) for t in teile) + "|" + geheim)


def ergebnisse(spiele):
    """Fingerabdruck der Ergebnisse: ändert er sich, ist die Tabelle neu zu holen."""
    return sorted((s.get("nr", ""), s.get("datum", ""), s.get("heim", ""), s.get("gast", ""), s.get("erg", ""))
                  for s in spiele if s.get("erg"))


def spieltage(daten):
    """Alle Tage, an denen in der Staffel irgendein Spiel angesetzt ist (alle Teams, auch ohne eigenes)."""
    tage = set()
    for s in (daten or {}).get("spiele", []):
        try:
            tage.add(datetime.datetime.strptime(s["datum"], "%d.%m.%Y").date())
        except (KeyError, ValueError):
            continue
    return tage


def letzter_termin_zufall(a, daten, teams, sid, nun):
    """Wie letzter_termin, aber für abruf.modus = "zufall" (siehe Kopf der Datei)."""
    von, bis = (a.get("fenster") or ["09:00", "20:00"])[:2]
    von, bis = _uhrzeit(von, 540), _uhrzeit(bis, 1200)
    if bis <= von:
        bis = von + 60
    nach = a.get("nach_spiel_min", [8, 15])
    nach = (nach, nach) if isinstance(nach, (int, float)) else (tuple(nach) + (nach[0],))[:2]
    dauer = a.get("spieldauer_min", 60)
    ruhe = max(1, int(a.get("ruhe_tage", 7)))
    tage = spieltage(daten)
    kommend = any(t >= nun.date() for t in tage)
    termine = []
    for tag in (nun.date() - datetime.timedelta(days=1), nun.date()):
        if tag + datetime.timedelta(days=1) in tage:
            pass                                               # morgen ist Spieltag → heute einmal
        elif not kommend and tag.toordinal() // ruhe * ruhe + _wuerfel(sid, "ruhe", tag.toordinal() // ruhe).randrange(ruhe) == tag.toordinal():
            pass                                               # Saisonpause: einmal je ruhe_tage an einem zufälligen Tag
        else:
            continue
        minute = _wuerfel(sid, "tag", tag.isoformat()).randrange(von, bis)
        termine.append(datetime.datetime.combine(tag, datetime.time(minute // 60, minute % 60), tzinfo=nun.tzinfo))
    for anpfiff in anpfiffe(daten, teams):
        extra = _wuerfel(sid, "spiel", anpfiff.isoformat()).uniform(nach[0], nach[1])
        termine.append(anpfiff + datetime.timedelta(minutes=dauer + extra))
    vorbei = [t for t in termine if t <= nun]
    return max(vorbei) if vorbei else None


def bedarf(a, daten, teams, sid, stand, zugriff):
    """modus "bedarf": War ein Abruf zum Zeitpunkt des letzten Aufrufs (zugriff) nötig?"""
    if not daten or stand is None:
        return True
    tz = jetzt().tzinfo
    stand, zugriff = stand.astimezone(tz), zugriff.astimezone(tz)
    lo, hi = (list(a.get("alter_std") or [12, 36]) + [36])[:2]
    if zugriff - stand >= datetime.timedelta(hours=_wuerfel(sid, "alter", stand.isoformat()).uniform(lo, hi)):
        return True
    spiele = anpfiffe(daten, teams)
    morgen = zugriff.date() + datetime.timedelta(days=1)
    if any(t.date() == morgen for t in spiele) and stand.date() < zugriff.date():
        return True                                          # Tag vor dem Spiel: einmal an diesem Tag
    nach = a.get("nach_spiel_min", [10, 12])
    nach = (nach, nach) if isinstance(nach, (int, float)) else (tuple(nach) + (nach[0],))[:2]
    dauer = a.get("spieldauer_min", 60)
    for t in spiele:
        ende = t + datetime.timedelta(minutes=dauer + _wuerfel(sid, "spiel", t.isoformat()).uniform(nach[0], nach[1]))
        if stand < ende <= zugriff:
            return True                                      # nach dem Spiel: Ergebnis holen
    return False


def bedarf_zeit(a, sid, ab):
    """Abrufzeit: ab + zufällig verzoegerung_min, nur im fenster (sonst am nächsten Morgen + Verzögerung)."""
    lo, hi = (list(a.get("verzoegerung_min") or [3, 15]) + [15])[:2]
    w = _wuerfel(sid, "bedarf", ab.isoformat())
    t = ab + datetime.timedelta(minutes=w.uniform(lo, hi))
    von, bis = (a.get("fenster") or ["08:00", "23:00"])[:2]
    von, bis = _uhrzeit(von, 480), _uhrzeit(bis, 1380)
    minute = t.hour * 60 + t.minute
    if von <= minute < bis:
        return t
    tag = t.date() if minute < von else t.date() + datetime.timedelta(days=1)
    start = datetime.datetime.combine(tag, datetime.time(von // 60, von % 60), tzinfo=t.tzinfo)
    return start + datetime.timedelta(minutes=w.uniform(lo, hi))


def letzter_termin(regel, daten, teams, nun=None, sid=""):
    """Letzter Abrufzeitpunkt ≤ jetzt nach der Regel (feste Zeiten heute/gestern, vor und nach eigenen Spielen)."""
    a = regel.get("abruf", {})
    nun = nun or jetzt()
    if a.get("modus") == "zufall":
        return letzter_termin_zufall(a, daten, teams, sid, nun)
    termine = []
    for tag in (nun.date() - datetime.timedelta(days=1), nun.date()):
        for z in a.get("zeiten", ["12:00", "18:00"]):
            h, m = (int(x) for x in z.split(":"))
            termine.append(datetime.datetime.combine(tag, datetime.time(h, m), tzinfo=nun.tzinfo))
    vor = datetime.timedelta(minutes=a.get("vor_spiel_min", 120))
    n = a.get("nach_spiel_min", 10)
    nach = datetime.timedelta(minutes=a.get("spieldauer_min", 60) + (n[0] if isinstance(n, list) else n))
    for anpfiff in anpfiffe(daten, teams):
        termine += [anpfiff - vor, anpfiff + nach]
    vorbei = [t for t in termine if t <= nun]
    return max(vorbei) if vorbei else None


def durchlauf(con, max_tests=5, max_staffeln=2):
    from psycopg2.extras import Json
    cur = con.cursor()
    cur.execute("select regel from public.tw_nuliga_regel where id = 1")
    regel = cur.fetchone()[0]

    # 0. Hat nuLiga in den letzten 24 h abgelehnt (403/429)? Dann gar nicht abrufen – auch keine Prüfaufträge.
    #    Danach zuerst nur EIN vorsichtiger Versuch (eine Staffel), erst wenn der klappt, wieder normal.
    cur.execute("""select max(t) from (
                     select abgerufen as t from public.tw_nuliga_staffel
                      where fehler ~ 'Status (403|429)' and abgerufen > now() - interval '7 days'
                     union all
                     select fertig from public.tw_nuliga_test
                      where fehler ~ 'Status (403|429)' and fertig > now() - interval '7 days') x""")
    letzte_ablehnung = cur.fetchone()[0]
    if letzte_ablehnung is not None:
        bis = letzte_ablehnung + SPERRE
        if jetzt() < bis:
            cur.execute("""update public.tw_nuliga_test set fertig = now(), fehler = %s
                           where fertig is null""", (f"nuLiga hat Abrufe abgelehnt – Pause bis {bis.astimezone(jetzt().tzinfo):%d.%m. %H:%M} Uhr.",))
            return
        cur.execute("""select max(t) from (select max(stand) as t from public.tw_nuliga_staffel
                       union all select max(fertig) from public.tw_nuliga_test where fehler is null and ergebnis is not null) x""")
        zuletzt_ok = cur.fetchone()[0]
        if zuletzt_ok is None or zuletzt_ok < letzte_ablehnung:
            max_tests, max_staffeln = 0, 1      # noch kein Erfolg seit der Ablehnung: nur ein Versuch

    # Hallen aller Staffeln (je nuLiga-Server) – jede Halle wird nur einmal überhaupt gelesen
    cur.execute("""select host, daten -> 'hallen' from public.tw_nuliga_staffel
                   where jsonb_typeof(daten -> 'hallen') = 'object'""")
    hallen_je_host = {}
    for host, h in cur.fetchall():
        hallen_je_host.setdefault(host, {}).update({k: v for k, v in (h or {}).items() if isinstance(v, dict) and v.get("name")})

    def geteilte_hallen(link):
        try:
            return hallen_je_host.setdefault(urlparse(link).hostname or "", {})
        except ValueError:
            return {}

    # 1. Prüfaufträge (immer, auch nachts – jemand wartet darauf)
    cur.execute("select id, link, team, regel from public.tw_nuliga_test where fertig is null order by angefragt limit %s", (max_tests,))
    for tid, link, team, eigene in cur.fetchall():
        leser = Leser(eigene or regel)
        try:
            erg = leser.lesen(link, team, bekannte_hallen=geteilte_hallen(link))
            cur.execute("update public.tw_nuliga_test set fertig = now(), ergebnis = %s, fehler = null, protokoll = %s where id = %s",
                        (Json(erg), "\n".join(leser.protokoll), tid))
        except Exception as e:
            cur.execute("update public.tw_nuliga_test set fertig = now(), fehler = %s, protokoll = %s where id = %s",
                        (str(e), "\n".join(leser.protokoll + [f"FEHLER: {e}"]), tid))
            if isinstance(e, Abgelehnt):
                return                   # Ablehnung: sofort aufhören (die Staffeln folgen nach der Pause)

    # 2. fällige Staffeln (nur eingetragene und zuletzt genutzte)
    a = regel.get("abruf", {})
    if a.get("modus") == "bedarf":
        return bedarf_durchlauf(cur, a, regel, max_staffeln, geteilte_hallen)
    # pausiert/dauerhaft gibt es erst nach dem Einspielen von setup.sql – vorher ohne sie weiterlaufen
    cur.execute("""select count(*) from information_schema.columns where table_schema = 'public'
                   and table_name = 'tw_nuliga_staffel' and column_name in ('pausiert', 'dauerhaft')""")
    neu = cur.fetchone()[0] == 2
    if neu:   # pausierte nie; Staffeln einer Teamseite (dauerhaft) auch ohne Trainer-Nutzung
        cur.execute("""select id, link, daten, teams, abgerufen, jetzt_abrufen from public.tw_nuliga_staffel
                       where not pausiert and (dauerhaft or angefragt > now() - make_interval(days => %s) or jetzt_abrufen)""",
                    (a.get("aktiv_tage", 14),))
    else:
        cur.execute("""select id, link, daten, teams, abgerufen, jetzt_abrufen from public.tw_nuliga_staffel
                       where angefragt > now() - make_interval(days => %s) or jetzt_abrufen""", (a.get("aktiv_tage", 14),))
    faellig = []
    for sid, link, alt, teams, abgerufen, selbst in cur.fetchall():
        t = letzter_termin(regel, alt, teams, sid=sid)
        if selbst or abgerufen is None or (t is not None and abgerufen < t):
            faellig.append((sid, link, alt, selbst))
    random.shuffle(faellig)          # Reihenfolge zufällig; übrige kommen in den nächsten Minuten dran
    for sid, link, alt, selbst in faellig[:max_staffeln]:
        cur.execute("update public.tw_nuliga_staffel set jetzt_abrufen = false where id = %s", (sid,))
        leser = Leser(regel)
        try:
            # „neu abrufen“ (Admin, neue Regel) oder „aktualisieren“ (Trainer): alles frisch, auch die Tabelle
            erg = leser.lesen(link, None, (alt or {}).get("hallen"), geteilte_hallen(link), None if selbst else alt)
            cur.execute("update public.tw_nuliga_staffel set daten = %s, stand = now(), abgerufen = now(), fehler = null where id = %s",
                        (Json(erg), sid))
        except Exception as e:      # alte Daten bleiben sichtbar, Fehler steht dabei
            cur.execute("update public.tw_nuliga_staffel set abgerufen = now(), fehler = %s where id = %s", (str(e)[:500], sid))
            if isinstance(e, Abgelehnt):
                return                   # Ablehnung: keine weiteren Staffeln, 24 h Pause (Schritt 0)


def bedarf_durchlauf(cur, a, regel, max_staffeln, geteilte_hallen):
    """modus "bedarf": nur nach aktivem Aufruf und nur wenn nötig (siehe Kopf der Datei). Kein Zeitplan."""
    from psycopg2.extras import Json
    nun = jetzt()
    cur.execute("""select id, link, daten, teams, abgerufen, stand, angefragt, jetzt_abrufen, geplant
                   from public.tw_nuliga_staffel
                   where not pausiert and (jetzt_abrufen or geplant is not null
                         or angefragt > coalesce(abgerufen, '-infinity'::timestamptz))""")
    faellig = []
    for sid, link, alt, teams, abgerufen, stand, angefragt, selbst, geplant in cur.fetchall():
        if selbst:                                   # Trainer „aktualisieren“ / Admin „neu abrufen“: gleich
            faellig.append((sid, link, alt, True))
            continue
        if geplant is None:
            if angefragt and (abgerufen is None or angefragt > abgerufen) and bedarf(a, alt, teams, sid, stand, angefragt):
                geplant = bedarf_zeit(a, sid, nun)
                cur.execute("update public.tw_nuliga_staffel set geplant = %s where id = %s", (geplant, sid))
            else:
                continue
        if geplant <= nun:
            faellig.append((sid, link, alt, False))
    random.shuffle(faellig)
    for sid, link, alt, selbst in faellig[:max_staffeln]:
        cur.execute("update public.tw_nuliga_staffel set jetzt_abrufen = false, geplant = null where id = %s", (sid,))
        leser = Leser(regel)
        try:
            erg = leser.lesen(link, None, (alt or {}).get("hallen"), geteilte_hallen(link), None if selbst else alt)
            cur.execute("update public.tw_nuliga_staffel set daten = %s, stand = now(), abgerufen = now(), fehler = null where id = %s",
                        (Json(erg), sid))
        except Exception as e:
            cur.execute("update public.tw_nuliga_staffel set abgerufen = now(), fehler = %s where id = %s", (str(e)[:500], sid))
            if isinstance(e, Abgelehnt):
                return


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--link", help="nur diesen Link lesen und ausgeben (ohne Datenbank)")
    ap.add_argument("--team")
    ap.add_argument("--regel", help="Regel als JSON-Datei (Standard: regel-standard.json neben diesem Skript)")
    arg = ap.parse_args()
    if arg.link:
        datei = arg.regel or os.path.join(os.path.dirname(os.path.abspath(__file__)), "regel-standard.json")
        with open(datei, encoding="utf-8") as f:
            regel = json.load(f)
        leser = Leser(regel)
        try:
            erg = leser.lesen(arg.link, arg.team)
            print("\n".join(leser.protokoll))
            print(json.dumps(erg, ensure_ascii=False, indent=1)[:4000])
        except (LeseFehler, Abgelehnt) as e:
            print("\n".join(leser.protokoll))
            sys.exit(f"FEHLER: {e}")
        return
    durchlauf(verbinden())


if __name__ == "__main__":
    main()
