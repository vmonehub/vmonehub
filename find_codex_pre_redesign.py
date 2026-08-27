import json

codex_session_file = '/Users/balamurugan/.codex/sessions/2026/08/26/rollout-2026-08-26T01-08-00-01a03a6d-f89f-75a0-ae64-00d1068410e9.jsonl'
files_to_find = [
    "apps/vmbillx/src/components/portal/inventory/BatchExpiryTab.tsx",
    "apps/vmbillx/src/components/portal/inventory/BarcodesTab.tsx",
    "apps/vmbillx/src/components/ui/Table.tsx",
    "apps/vmbillx/src/app/portal/inventory/page.tsx",
    "apps/vmbillx/src/app/globals.css",
    "apps/vmbillx/src/app/layout.tsx",
    "apps/vmbillx/src/components/layout/Sidebar.tsx",
    "apps/vmbillx/src/components/layout/Header.tsx",
    "apps/vmbillx/src/components/ui/GlassTable.tsx",
    "apps/vmonehub-root/src/components/home/HomePageClient.tsx"
]

found = {f: False for f in files_to_find}

with open(codex_session_file, 'r') as f:
    # Read backwards or store the last seen
    last_seen = {f: None for f in files_to_find}
    for line in f:
        try:
            data = json.loads(line)
            action = data.get('action')
            if action in ['applyEdit', 'createFile']:
                payload = data.get('payload', {})
                filepath = payload.get('filePath', '')
                for tf in files_to_find:
                    if tf in filepath:
                        last_seen[tf] = payload.get('newContent') or payload.get('content')
        except:
            continue
            
    for k, v in last_seen.items():
        if v:
            print(f"Found Codex content for: {k} ({len(v)} chars)")
        else:
            print(f"NOT FOUND in Codex: {k}")
