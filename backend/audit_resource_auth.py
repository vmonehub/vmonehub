import os
import re

def scan_files():
    for root, dirs, files in os.walk('/Users/balamurugan/Workspace/vmonehub/backend/src'):
        for file in files:
            if file.endswith('.service.ts'):
                path = os.path.join(root, file)
                with open(path, 'r', encoding='utf-8') as f:
                    content = f.read()
                
                # Check for findUnique or update with where: { id }
                # Specifically looking for potential IDORs where ONLY id is passed.
                # e.g., where: { id } without checking ownership or project.
                
                matches = re.finditer(r'prisma\.[a-zA-Z]+\.(update|delete|findUnique)\(\s*\{\s*where:\s*\{\s*id(?:[^}]*)\}\s*\}', content)
                for m in matches:
                    snippet = m.group(0)
                    print(f"[IDOR-CANDIDATE] {file}: {snippet}")
                    
if __name__ == '__main__':
    scan_files()
