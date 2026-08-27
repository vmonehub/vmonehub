import json

files_to_extract = {
    "apps/vmbillx/src/components/ui/Table.tsx": 2707,
    "apps/vmbillx/src/app/portal/inventory/page.tsx": 2958,
    "apps/vmbillx/src/app/globals.css": 2608,
    "apps/vmbillx/src/app/layout.tsx": 3534,
    "apps/vmbillx/src/components/layout/Sidebar.tsx": 3570,
    "apps/vmbillx/src/components/layout/Header.tsx": 3576,
    "apps/vmbillx/src/components/ui/GlassTable.tsx": 499,
    "apps/vmonehub-root/src/components/home/HomePageClient.tsx": 3406
}

recovered = {f: False for f in files_to_extract}

with open('/Users/balamurugan/.gemini/antigravity-ide/brain/024e9de9-faf1-4b48-8091-254e8c4d56b4/.system_generated/logs/transcript_full.jsonl') as f:
    for line in f:
        try:
            data = json.loads(line)
            idx = data.get("step_index")
            if data.get("type") == "TOOL_RESPONSE":
                content = data.get("content", "")
                if "File Path: `file:///Users/balamurugan/Workspace/vmonehub/" in content:
                    # Find which file it is
                    for fname, step in files_to_extract.items():
                        # We extract it if we are just after the view_file step
                        # The TOOL_RESPONSE comes right after RUN_COMMAND or PLANNER_RESPONSE
                        if f"File Path: `file:///Users/balamurugan/Workspace/vmonehub/{fname}`" in content and not recovered[fname]:
                            if idx > step and idx <= step + 5: # reasonable window
                                lines = content.split('\n')
                                extracted = []
                                capture = False
                                for l in lines:
                                    if l.startswith('1: '):
                                        capture = True
                                    if capture and l.startswith('The above content shows the entire'):
                                        capture = False
                                    if capture:
                                        parts = l.split(': ', 1)
                                        if len(parts) > 1:
                                            extracted.append(parts[1])
                                        else:
                                            extracted.append("")
                                
                                out_path = f"/Users/balamurugan/Workspace/vmonehub/{fname}"
                                with open(out_path, 'w') as out:
                                    out.write('\n'.join(extracted))
                                print(f"Recovered: {fname}")
                                recovered[fname] = True
        except Exception as e:
            pass

for k, v in recovered.items():
    if not v:
        print(f"FAILED to recover: {k}")
