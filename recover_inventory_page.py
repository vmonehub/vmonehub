import json

transcript_file = '/Users/balamurugan/.gemini/antigravity-ide/brain/024e9de9-faf1-4b48-8091-254e8c4d56b4/.system_generated/logs/transcript_full.jsonl'
target = 'apps/vmbillx/src/app/portal/inventory/page.tsx'

content = None
with open(transcript_file, 'r') as f:
    for line in f:
        try:
            data = json.loads(line)
        except:
            continue
            
        if data.get('type') == 'PLANNER_RESPONSE':
            tool_calls = data.get('tool_calls', [])
            for tc in tool_calls:
                name = tc.get('name')
                args = tc.get('args', {})
                if name == 'write_to_file' and args.get('TargetFile', '').endswith(target):
                    content = args.get('CodeContent', '')
                elif name == 'replace_file_content' and args.get('TargetFile', '').endswith(target):
                    # For simplicity, if replace_file_content is called, we might not have full content
                    # But if we just want the write_to_file version, we capture it.
                    pass

if content:
    with open('recovered_inventory_page.tsx', 'w') as f:
        f.write(content)
    print("Recovered to recovered_inventory_page.tsx")
else:
    print("Not found")
