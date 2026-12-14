with open("backend/prisma/schema.prisma", "r") as f:
    lines = f.readlines()

new_lines = []
in_tenant = False
for line in lines:
    if line.startswith("model Tenant {"):
        in_tenant = True
    elif in_tenant and line.startswith("}"):
        in_tenant = False
        
    if in_tenant and "sessions                UserSession[]" in line:
        continue # Skip this line
    new_lines.append(line)

with open("backend/prisma/schema.prisma", "w") as f:
    f.writelines(new_lines)
