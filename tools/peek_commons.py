#!/usr/bin/env python3
import json, sys, time, urllib.parse, urllib.request
UA = "family-party-2026/1.0"
API = "https://commons.wikimedia.org/w/api.php"

def api(params):
    params = dict(params); params["format"] = "json"
    url = API + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=40) as r:
        return json.load(r)

for q in sys.argv[1:]:
    time.sleep(2.5)
    d = api({"action":"query","generator":"search","gsrnamespace":6,
             "gsrsearch":"filetype:bitmap "+q,"gsrlimit":10,
             "prop":"imageinfo","iiprop":"url|size|extmetadata","iiurlwidth":1600})
    print("=== ", q)
    for p in (d.get("query") or {}).get("pages", {}).values():
        ii = (p.get("imageinfo") or [{}])[0]
        md = ii.get("extmetadata", {}) or {}
        print(" %-70s %5dx%-5d %-14s %s" % (p["title"][:70], ii.get("width",0), ii.get("height",0),
              (md.get("LicenseShortName",{}) or {}).get("value",""),
              "thumb" if ii.get("thumburl") else "no-thumb"))
