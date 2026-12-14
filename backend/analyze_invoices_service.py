import re

with open('src/products/billx/invoices/invoices.service.ts', 'r') as f:
    content = f.read()

# Simple bracket matching to extract objects
def find_matching_brace(text, start_index):
    count = 0
    for i in range(start_index, len(text)):
        if text[i] == '{':
            count += 1
        elif text[i] == '}':
            count -= 1
            if count == 0:
                return i
    return -1

# Find all prisma calls
pattern = re.compile(r'(this\.prisma(?:\.\w+)?\.\w+\.\w+|tx\.\w+\.\w+)\s*\(')
matches = pattern.finditer(content)

print("Found Prisma Queries:")
for match in matches:
    caller = match.group(1)
    start_brace = content.find('{', match.end())
    
    # ensure it's actually an argument to the function
    if start_brace != -1 and content[match.end():start_brace].strip() == '':
        end_brace = find_matching_brace(content, start_brace)
        if end_brace != -1:
            args = content[start_brace:end_brace+1]
            
            where_match = re.search(r'where:\s*\{', args)
            if where_match:
                where_start = where_match.end() - 1
                where_end = find_matching_brace(args, where_start)
                if where_end != -1:
                    where_content = args[where_start:where_end+1]
                    has_tenant = 'tenantId' in where_content
                    print(f"\n[{caller}] has_tenant={has_tenant}\nWHERE: {where_content.strip()}")

