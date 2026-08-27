import json

transcript_file = '/Users/balamurugan/.gemini/antigravity-ide/brain/024e9de9-faf1-4b48-8091-254e8c4d56b4/.system_generated/logs/transcript_full.jsonl'
files = [
    'apps/vmbillx/src/app/portal/billing/list/page.tsx',
    'apps/vmbillx/src/components/ui/GlassTable.tsx',
    'apps/vmbillx/src/components/ui/GlassCard.tsx'
]

results = {f: [] for f in files}

with open(transcript_file, 'r') as f:
    for line in f:
        try:
            data = json.loads(line)
        except:
            continue
            
        step = data.get('step_index')
        if not step: continue
        
        # Check PLANNER_RESPONSE for replace_file_content
        if data.get('type') == 'PLANNER_RESPONSE':
            tool_calls = data.get('tool_calls', [])
            for tc in tool_calls:
                name = tc.get('name')
                args = tc.get('args', {})
                target_file = args.get('TargetFile', '')
                if not target_file: continue
                
                for k in files:
                    if k in target_file:
                        results[k].append({
                            'step': step,
                            'type': name,
                            'target': args.get('TargetContent', ''),
                            'replacement': args.get('ReplacementContent', '')
                        })

for k, actions in results.items():
    print(f"File: {k}")
    for a in actions:
        print(f"  Step {a['step']}: {a['type']}")
        if a['type'] == 'replace_file_content' or a['type'] == 'multi_replace_file_content':
            target_preview = a['target'][:100].replace('\n', '\\n')
            replacement_preview = a['replacement'][:100].replace('\n', '\\n')
            print(f"    Target: {target_preview}")
            print(f"    Replacement: {replacement_preview}")

