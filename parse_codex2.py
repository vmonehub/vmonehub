import json

with open("/Users/balamurugan/.codex/sessions/2026/08/26/rollout-2026-08-26T01-08-00-01a03a6d-f89f-75a0-ae64-00d1068410e9.jsonl", "r") as f:
    for line in f:
        try:
            data = json.loads(line)
        except:
            continue
            
        payload = data.get('payload', {})
        if payload.get('role') == 'tool':
            # This is a tool response
            print(f"Tool Response: {payload.get('id')}")
        
        if 'content' in payload:
            content = payload['content']
            if isinstance(content, list):
                for item in content:
                    if item.get('type') == 'tool_use':
                        print(f"Tool Use: {item.get('name')}")
                        if item.get('name') in ['write_to_file', 'replace_file_content', 'multi_replace_file_content']:
                            print(f"Arguments: {list(item.get('input', {}).keys())}")
                            if 'TargetFile' in item.get('input', {}):
                                print(f"TargetFile: {item.get('input', {})['TargetFile']}")
