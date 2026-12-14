import os
import re

def scan_files():
    for root, dirs, files in os.walk('/Users/balamurugan/Workspace/vmonehub/backend/src'):
        for file in files:
            if file.endswith('.service.ts') or file.endswith('.repository.ts'):
                path = os.path.join(root, file)
                with open(path, 'r', encoding='utf-8') as f:
                    content = f.read()
                
                # Check for where: { id }
                # Let's do a more robust regex to find Prisma operations that ONLY use id, ignoring those that include tenantId or projectId
                # We'll extract the contents of the `where` block.
                
                matches = re.finditer(r'prisma\.[a-zA-Z]+\.(update|delete|findUnique|findFirst|updateMany|deleteMany)\(\s*\{\s*where:\s*\{([^}]*)\}\s*\}', content)
                for m in matches:
                    where_clause = m.group(2)
                    if 'tenantId' not in where_clause and 'projectId' not in where_clause and 'teamId' not in where_clause and 'ownerId' not in where_clause and 'userId' not in where_clause:
                        # If it only contains id, it's a potential IDOR
                        if 'id' in where_clause:
                             print(f"[IDOR-CANDIDATE] {file}: {m.group(0)}")
                    
if __name__ == '__main__':
    scan_files()
