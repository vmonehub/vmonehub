import os
import re

app_dir = 'apps/vmbillx/src'

typography_classes = [
    'font-outfit', 'font-heading', 'font-sans', 'font-geist-sans', 'font-mono', 'font-family',
    'text-xs', 'text-sm', 'text-base', 'text-lg', 'text-xl', 'text-2xl', 'text-3xl',
    'font-bold', 'font-extrabold', 'font-black'
]

density_classes = [
    'p-8', 'px-8', 'py-8', 'gap-8', 'space-y-8',
    'rounded-\[40px\]', 'rounded-\[32px\]', 'rounded-\[28px\]'
]

results = {
    'typography': {c: 0 for c in typography_classes},
    'density': {c: 0 for c in density_classes}
}

for root, dirs, files in os.walk(app_dir):
    for f in files:
        if not (f.endswith('.tsx') or f.endswith('.ts') or f.endswith('.css')):
            continue
        
        path = os.path.join(root, f)
        with open(path, 'r', encoding='utf-8', errors='ignore') as file:
            content = file.read()
            
            for c in typography_classes:
                # Use regex with word boundaries to avoid partial matches
                if c == 'font-family':
                    matches = len(re.findall(r'\bfont-family\b', content))
                else:
                    matches = len(re.findall(r'\b' + c + r'\b', content))
                results['typography'][c] += matches
                
            for c in density_classes:
                if '[' in c:
                    pattern = c.replace('[', '\\[').replace(']', '\\]')
                    matches = len(re.findall(pattern, content))
                else:
                    matches = len(re.findall(r'\b' + c + r'\b', content))
                results['density'][c] += matches

print("--- TYPOGRAPHY ---")
for c, count in results['typography'].items():
    if count > 0:
        print(f"{c}: {count}")

print("\n--- DENSITY ---")
for c, count in results['density'].items():
    if count > 0:
        print(f"{c}: {count}")
