"""Import the reviewed HKU CS package into the existing local D1, atomically.

Default: dry-run. Use --apply after validating the package with the app validators.
No HTTP requests, no collection resets, no changes to orders or historical reports.
"""
from pathlib import Path
import argparse
import hashlib
import json
import sqlite3
import uuid
from datetime import datetime, timezone

app = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("--apply", action="store_true")
args = parser.parse_args()
package = json.loads((app / "lib/curated-hku-cs.json").read_text())
paths = [p for p in (app / ".wrangler/state/v3/d1").glob("**/*.sqlite") if p.name != "metadata.sqlite"]
if len(paths) != 1:
    raise SystemExit("Expected exactly one existing project-local D1 database")
db = sqlite3.connect(paths[0], timeout=30)
row = db.execute("SELECT data FROM programmes WHERE id=?", (package["id"],)).fetchone()
if not row:
    raise SystemExit("Existing HKU CS programme is missing; refusing to create a second library")
current = json.loads(row[0])
if current["name"] != package["name"] or current.get("schoolId") != package["schoolId"]:
    raise SystemExit("Programme school / stream does not match the existing record")
stable_keys = sorted(set(package) - {"version", "updatedAt"})
canonical = lambda value: json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
fingerprint = hashlib.sha256(canonical({k: package[k] for k in stable_keys}).encode()).hexdigest()
unchanged = all(current.get(k) == package.get(k) for k in stable_keys) and not current.get("unavailability")
report = {"programmeId": package["id"], "previousVersion": current["version"], "sources": package["sourceCount"], "questions": package["questionCount"], "oral": sum(q["mode"] == "oral" for q in package["questions"]), "written": sum(q["mode"] == "written" for q in package["questions"]), "fingerprint": fingerprint, "newPaidRequests": 0}
if unchanged:
    print(json.dumps({**report, "result": "already-imported", "version": current["version"]}, ensure_ascii=False))
    raise SystemExit(0)
if not args.apply:
    print(json.dumps({**report, "result": "dry-run", "nextVersion": current["version"] + 1}, ensure_ascii=False))
    raise SystemExit(0)

timestamp = datetime.now(timezone.utc).isoformat()
next_programme = {**current, **package, "version": current["version"] + 1, "updatedAt": timestamp}
next_programme.pop("unavailability", None)
destination = app / "outputs/knowledge-imports/hku-cs" / fingerprint[:16]
destination.mkdir(parents=True, exist_ok=True)
(destination / f"before-v{current['version']}.json").write_text(json.dumps(current, ensure_ascii=False, indent=2))
db.execute("BEGIN IMMEDIATE")
try:
    running = db.execute("SELECT 1 FROM collections WHERE programme_id=? AND status='running'", (package["id"],)).fetchone()
    if running:
        raise RuntimeError("A collection is running; refusing to overwrite it")
    db.execute("INSERT OR IGNORE INTO knowledge_versions(id,programme_id,version,data) VALUES(?,?,?,?)", (f"{current['id']}-{current['version']}", current["id"], current["version"], row[0]))
    changed = db.execute("UPDATE programmes SET data=? WHERE id=? AND json_extract(data,'$.version')=?", (canonical(next_programme), package["id"], current["version"]))
    if changed.rowcount != 1:
        raise RuntimeError("The programme changed during the import")
    db.execute("INSERT INTO knowledge_versions(id,programme_id,version,data) VALUES(?,?,?,?)", (f"{current['id']}-{next_programme['version']}", current["id"], next_programme["version"], canonical(next_programme)))
    db.execute("INSERT INTO audits(id,actor,action,target,created_at) VALUES(?,?,?,?,?)", (str(uuid.uuid4()), "local-import", "import_existing_hku_cs_knowledge", f"{package['id']}:{next_programme['version']}", timestamp))
    db.commit()
except Exception:
    db.rollback()
    raise
result = {**report, "result": "imported", "version": next_programme["version"], "importedAt": timestamp, "previousSnapshot": str(destination / f"before-v{current['version']}.json")}
(destination / "import-result.json").write_text(json.dumps(result, ensure_ascii=False, indent=2))
print(json.dumps(result, ensure_ascii=False))
