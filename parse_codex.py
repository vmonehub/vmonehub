import json

with open("/Users/balamurugan/.codex/sessions/2026/08/26/rollout-2026-08-26T01-08-00-01a03a6d-f89f-75a0-ae64-00d1068410e9.jsonl", "r") as f:
    for line in f:
        try:
            data = json.loads(line)
        except:
            continue
            
        print(f"type: {data.get('type')} keys: {list(data.get('payload', {}).keys())}")
        if data.get('type') == 'tool_call':
            print(f"tool: {data.get('payload', {}).get('name')}")
