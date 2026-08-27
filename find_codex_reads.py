import json

codex_file = "/Users/balamurugan/.codex/sessions/2026/08/26/rollout-2026-08-26T01-08-00-01a03a6d-f89f-75a0-ae64-00d1068410e9.jsonl"
with open(codex_file, "r") as f:
    for line in f:
        try:
            data = json.loads(line)
        except:
            continue
            
        payload = data.get("payload", {})
        
        # Check if this is a tool response containing file contents
        if payload.get("type") == "tool_response":
            # Just print keys to see structure
            pass
            
        # Or maybe it's in the text content
        if "content" in payload:
            content = payload.get("content", [])
            for item in content:
                if isinstance(item, dict) and item.get("type") == "text":
                    text = item.get("text", "")
                    if "export default function Expenses" in text or "export default function Page" in text:
                        print("FOUND POTENTIAL FILE CONTENT IN TEXT!")
