import json

codex_file = "/Users/balamurugan/.codex/sessions/2026/08/26/rollout-2026-08-26T01-08-00-01a03a6d-f89f-75a0-ae64-00d1068410e9.jsonl"
with open(codex_file, "r") as f:
    for line in f:
        try:
            data = json.loads(line)
        except:
            continue
            
        payload = data.get("payload", {})
        if data.get("type") == "event_msg" and payload.get("type") == "user_message":
            print("--- USER MESSAGE ---")
            print(payload.get("message", "")[:200])
