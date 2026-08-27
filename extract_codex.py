import json

files = {}
with open("/Users/balamurugan/.codex/sessions/2026/08/26/rollout-2026-08-26T01-08-00-01a03a6d-f89f-75a0-ae64-00d1068410e9.jsonl", "r") as f:
    for line in f:
        try:
            data = json.loads(line)
        except:
            continue
            
        payload = data.get("payload", {})
        if payload.get("type") == "write_to_file":
            files[payload.get("path")] = payload.get("content")
        elif payload.get("type") == "replace_file_content":
            # Just noting it was replaced
            path = payload.get("TargetFile")
            if path:
                files[path] = "REPLACED"

for k in files.keys():
    print(f"Modifies: {k}")
