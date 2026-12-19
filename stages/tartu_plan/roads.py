import json,glob
def load(d):
    seen={};
    for f in glob.glob(d+'/*.json'):
        for ft in json.load(open(f))['features']:
            seen[ft['properties']['etak_id']]=ft
    return list(seen.values())
