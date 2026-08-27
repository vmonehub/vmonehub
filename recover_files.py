import json
import sys

transcript_file = '/Users/balamurugan/.gemini/antigravity-ide/brain/024e9de9-faf1-4b48-8091-254e8c4d56b4/.system_generated/logs/transcript_full.jsonl'
target_files = ['apps/vmbillx/src/app/globals.css', 'apps/vmbillx/src/app/portal/dashboard/page.tsx', 'apps/vmbillx/src/components/portal/settings/TenantAccountsManager.tsx']

last_contents = {f: None for f in target_files}

with open(transcript_file, 'r') as f:
    for line in f:
        try:
            data = json.loads(line)
        except:
            continue
            
        step = data.get('step_index', 0)
        if step >= 3479: # the UI redesign started at 3479
            break
            
        if data.get('type') == 'RUN_COMMAND' or data.get('type') == 'TOOL_RESPONSE':
            content = data.get('content', '')
            for target in target_files:
                if 'File Path: `file:///Users/balamurugan/Workspace/vmonehub/' + target + '`' in content:
                    last_contents[target] = content

for f_name, content in last_contents.items():
    if content:
        print(f"FOUND {f_name} at some step before 3479")
        # Extract the content lines
        lines = content.split('\n')
        extracted = []
        capture = False
        for line in lines:
            if line.startswith('1: '):
                capture = True
            if capture and line.startswith('The above content shows the entire'):
                capture = False
            if capture:
                # remove the line number prefix e.g. "1: "
                parts = line.split(': ', 1)
                if len(parts) > 1:
                    extracted.append(parts[1])
                else:
                    extracted.append("")
        
        with open('/tmp/' + f_name.replace('/', '_'), 'w') as out:
            out.write('\n'.join(extracted))
        print(f"Saved to /tmp/{f_name.replace('/', '_')}")
