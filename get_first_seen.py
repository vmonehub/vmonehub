import json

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

first_seen_step = {f: None for f in files_to_find}

with open('/Users/balamurugan/.gemini/antigravity-ide/brain/024e9de9-faf1-4b48-8091-254e8c4d56b4/.system_generated/logs/transcript_full.jsonl') as f:
    for line in f:
        try:
            data = json.loads(line)
            idx = data.get("step_index")
            if data.get("type") == "PLANNER_RESPONSE" and "tool_calls" in data:
                for tc in data["tool_calls"]:
                    name = tc.get("name")
                    args = tc.get("args", {})
                    if name == "view_file":
                        tf = args.get("AbsolutePath", "")
                        for f_target in files_to_find:
                            if f_target in tf and first_seen_step[f_target] is None:
                                first_seen_step[f_target] = f"Viewed at step {idx}"
                    elif name in ["write_to_file", "replace_file_content", "multi_replace_file_content"]:
                        tf = args.get("TargetFile", "")
                        for f_target in files_to_find:
                            if f_target in tf and first_seen_step[f_target] is None:
                                first_seen_step[f_target] = f"Modified directly at step {idx}"
        except Exception as e:
            pass

for k, v in first_seen_step.items():
    print(f"{k}: {v}")
