import json

transcript_file = '/Users/balamurugan/.gemini/antigravity-ide/brain/024e9de9-faf1-4b48-8091-254e8c4d56b4/.system_generated/logs/transcript_full.jsonl'
files_to_recover = {
    'apps/vmbillx/src/components/ui/PageHeader.tsx': [],
    'apps/vmbillx/src/components/ui/StatusBadge.tsx': [],
    'apps/vmonehub-root/src/components/Navigation.tsx': []
}

with open(transcript_file, 'r') as f:
    for line in f:
        try:
            data = json.loads(line)
        except:
            continue
            
        step = data.get('step_index', 0)
        
        if data.get('type') == 'PLANNER_RESPONSE':
            tool_calls = data.get('tool_calls', [])
            for tc in tool_calls:
                name = tc.get('name')
                args = tc.get('args', {})
                target_file = args.get('TargetFile', '').strip('"')
                
                for k in files_to_recover.keys():
                    if k in target_file:
                        if name == 'replace_file_content' or name == 'write_to_file':
                            files_to_recover[k].append({
                                'step': step,
                                'type': name,
                                'content': args.get('CodeContent', args.get('ReplacementContent', args.get('TargetContent')))
                            })
                        elif name == 'multi_replace_file_content':
                            files_to_recover[k].append({
                                'step': step,
                                'type': name,
                                'chunks': 'Yes'
                            })

for k, actions in files_to_recover.items():
    print(f"File: {k} has {len(actions)} actions")
    for a in actions:
        print(f"  Step {a['step']}: {a['type']}")
