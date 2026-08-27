import json

transcript_file = '/Users/balamurugan/.gemini/antigravity-ide/brain/024e9de9-faf1-4b48-8091-254e8c4d56b4/.system_generated/logs/transcript_full.jsonl'

with open(transcript_file, 'r') as f:
    for line in f:
        try:
            data = json.loads(line)
        except:
            continue
            
        step = data.get('step_index', 0)
        if step == 2723:
            content = data.get('content', '')
            with open('apps/vmbillx/src/app/portal/dashboard/page.tsx.recovered', 'w') as out:
                lines = content.split('\n')
                for l in lines:
                    if ': ' in l and l.split(': ')[0].isdigit():
                        out.write(l.split(': ', 1)[1] + '\n')
                    elif 'The above content does NOT show the entire file contents' not in l:
                        out.write(l + '\n')
