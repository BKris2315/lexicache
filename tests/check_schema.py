"""Optional full schema check. Requires jsonschema 4.x."""
from pathlib import Path
import json
import re
from jsonschema import Draft202012Validator

packs = Path(__file__).resolve().parents[1] / "app/packs"
schema = json.loads((packs / "lexicache.schema.json").read_text())
Draft202012Validator.check_schema(schema)
validator = Draft202012Validator(schema)
for example in re.findall(r"```json\n(.*?)\n```", (packs / "PACKS.md").read_text(), re.S):
    validator.validate(json.loads(example))
for path in sorted(packs.glob("*.json")) + sorted((packs.parents[1] / "meanings").glob("senses-*.json")):
    if path.name.endswith(".schema.json") or path.name == "index.json":
        continue
    pack = json.loads(path.read_text(encoding="utf8"))
    error = next(validator.iter_errors(pack), None)
    if error:
        raise ValueError(f"{path}: {error.message[:100]}")
    print(path.name, "OK", flush=True)
