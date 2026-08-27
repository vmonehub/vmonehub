import json
import sys

transcript_file = '/Users/balamurugan/.gemini/antigravity-ide/brain/024e9de9-faf1-4b48-8091-254e8c4d56b4/.system_generated/logs/transcript_full.jsonl'
files_found = {}

with open(transcript_file, 'r') as f:
    for line in f:
        try:
            data = json.loads(line)
        except:
            continue
            
        if data.get('type') == 'TOOL_RESPONSE':
            content = data.get('content', '')
            if 'File Path: `file:///Users/balamurugan/Workspace/vmonehub/apps/vmbillx/src/components/ui/PageHeader.tsx`' in content:
                files_found['PageHeader.tsx'] = data.get('step_index')
            if 'File Path: `file:///Users/balamurugan/Workspace/vmonehub/apps/vmbillx/src/components/ui/StatusBadge.tsx`' in content:
                files_found['StatusBadge.tsx'] = data.get('step_index')
            if 'File Path: `file:///Users/balamurugan/Workspace/vmonehub/apps/vmbillx/src/components/layout/Sidebar.tsx`' in content:
                files_found['Sidebar.tsx'] = data.get('step_index')
            if 'File Path: `file:///Users/balamurugan/Workspace/vmonehub/apps/vmbillx/src/components/layout/Header.tsx`' in content:
                files_found['Header.tsx'] = data.get('step_index')

print(files_found)
