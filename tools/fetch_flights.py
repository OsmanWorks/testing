"""Fetch a world snapshot of airborne aircraft and write flights.json.

Run by .github/workflows/live-flights.yml. Browsers cannot call the free
flight APIs directly (they send no CORS header), so this script fetches the
data on GitHub's servers and the Action publishes it on the `live-data`
branch, which live-earth.html reads from raw.githubusercontent.com.

Primary source: OpenSky Network (one request for the whole world).
Fallback:       adsb.lol, queried around busy air hubs (partial coverage).
Both are free for non-commercial use.
"""
import json
import sys
import time
import urllib.request

UA = {"User-Agent": "portfolio-live-earth/1.0 (+github pages, non-commercial)"}
FT = 0.3048
KT = 0.514444


def get(url, timeout=40):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.load(r)


def from_opensky():
    d = get("https://opensky-network.org/api/states/all")
    out = []
    for s in d.get("states") or []:
        # icao24, callsign, country, t_pos, t_last, lon, lat, baro_alt, on_ground, velocity, track, ...
        lon, lat, on_ground = s[5], s[6], s[8]
        if lon is None or lat is None or on_ground:
            continue
        alt = s[7] if s[7] is not None else s[13]
        out.append([
            s[0], (s[1] or "").strip(), s[2] or "",
            round(lon, 3), round(lat, 3),
            int(alt or 0), int(s[9] or 0), int(s[10] or 0),
        ])
    return d.get("time") or int(time.time()), out


# Busy airspace centres, queried with a 250 nm radius each (fallback only).
HUBS = [
    (51.5, -0.1), (48.9, 2.4), (50.0, 8.6), (52.3, 4.8), (40.4, -3.7), (41.9, 12.5), (47.4, 8.5),
    (55.7, 12.6), (59.4, 18.0), (52.2, 21.0), (41.0, 28.9), (37.9, 23.7), (55.8, 37.6),
    (40.7, -74.0), (42.4, -71.0), (38.9, -77.0), (33.6, -84.4), (41.9, -87.6), (32.9, -97.0),
    (29.9, -95.3), (39.8, -104.7), (33.9, -118.4), (37.6, -122.4), (47.4, -122.3), (25.8, -80.3),
    (43.7, -79.6), (49.2, -123.2), (19.4, -99.1), (-23.4, -46.5), (-34.8, -58.5), (4.7, -74.1),
    (25.3, 55.4), (25.3, 51.6), (24.9, 67.0), (31.5, 74.4), (28.6, 77.1), (19.1, 72.9), (13.0, 77.6),
    (1.4, 104.0), (13.7, 100.7), (22.3, 113.9), (31.1, 121.8), (40.1, 116.6), (37.5, 126.4),
    (35.6, 139.8), (-33.9, 151.2), (-37.7, 144.8), (-26.1, 28.2), (30.1, 31.4), (6.6, 3.3), (-1.3, 36.9),
]


def from_adsblol():
    seen = {}
    for lat, lon in HUBS:
        try:
            d = get(f"https://api.adsb.lol/v2/point/{lat}/{lon}/250", timeout=20)
        except Exception as e:  # keep going, partial data is better than none
            print("adsb.lol", lat, lon, e, file=sys.stderr)
            continue
        for a in d.get("ac") or []:
            alt = a.get("alt_baro")
            if a.get("lat") is None or a.get("lon") is None or alt in (None, "ground"):
                continue
            seen[a["hex"]] = [
                a["hex"], (a.get("flight") or "").strip(), a.get("r") or "",
                round(a["lon"], 3), round(a["lat"], 3),
                int(alt * FT), int((a.get("gs") or 0) * KT), int(a.get("track") or 0),
            ]
        time.sleep(1.1)
    return int(time.time()), list(seen.values())


def main():
    src = "OpenSky Network"
    try:
        t, flights = from_opensky()
        if len(flights) < 500:
            raise RuntimeError(f"only {len(flights)} aircraft")
    except Exception as e:
        print("OpenSky failed, using adsb.lol:", e, file=sys.stderr)
        src = "adsb.lol"
        t, flights = from_adsblol()
    if not flights:
        print("No flight data from any source; keeping the previous file.", file=sys.stderr)
        sys.exit(1)
    with open("flights.json", "w") as f:
        json.dump({"t": t, "src": src, "f": flights}, f, separators=(",", ":"))
    print(f"{len(flights)} aircraft from {src}")


if __name__ == "__main__":
    main()
