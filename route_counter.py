import os
import glob

app_dir = 'apps/vmbillx/src/app'
routes = {
    'page': 0,
    'dynamic': 0,
    'route_group': 0,
    'api': 0,
    'layout': 0,
    'loading': 0,
    'error': 0,
    'other': 0
}
all_pages = []

for root, dirs, files in os.walk(app_dir):
    for f in files:
        if not f.endswith('.tsx') and not f.endswith('.ts'):
            continue
        
        rel_path = os.path.relpath(os.path.join(root, f), app_dir)
        
        # Determine features based on path
        is_dynamic = '[' in rel_path and ']' in rel_path
        is_group = '(' in rel_path and ')' in rel_path
        
        if f == 'page.tsx':
            routes['page'] += 1
            all_pages.append(rel_path)
            if is_dynamic:
                routes['dynamic'] += 1
            if is_group:
                routes['route_group'] += 1
        elif f == 'route.ts':
            routes['api'] += 1
        elif f == 'layout.tsx':
            routes['layout'] += 1
        elif f == 'loading.tsx':
            routes['loading'] += 1
        elif f == 'error.tsx' or f == 'global-error.tsx':
            routes['error'] += 1
        else:
            routes['other'] += 1

print(f"Total page.tsx routes: {routes['page']}")
print(f"  - Dynamic routes: {routes['dynamic']}")
print(f"  - Inside route groups: {routes['route_group']}")
print(f"Total layout.tsx files: {routes['layout']}")
print(f"Total loading.tsx files: {routes['loading']}")
print(f"Total error.tsx files: {routes['error']}")
print(f"Total API routes (route.ts): {routes['api']}")
print(f"Other Next.js conventions: {routes['other']}")

print("\n--- List of all page.tsx frontend routes ---")
for p in sorted(all_pages):
    print(p)
