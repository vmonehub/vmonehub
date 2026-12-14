import os
import re

def parse_controllers(base_dir):
    inventory = []
    
    for root, _, files in os.walk(base_dir):
        for file in files:
            if file.endswith('.controller.ts'):
                filepath = os.path.join(root, file)
                with open(filepath, 'r') as f:
                    content = f.read()
                    
                    # Extract controller route
                    controller_match = re.search(r'@Controller\((.*?)\)', content)
                    route = controller_match.group(1).strip("'\"") if controller_match else "unknown"
                    
                    # Module assumption based on dir
                    module = os.path.basename(root)
                    
                    # Ownership
                    if '/products/' in filepath:
                        ownership = 'Product'
                        product_match = re.search(r'/products/([^/]+)/', filepath)
                        owner_name = product_match.group(1) if product_match else "unknown"
                    else:
                        ownership = 'Core'
                        owner_name = 'core'
                        
                    # Is tenant scoped? (has TenantContext or reads tenantId)
                    tenant_scoped = "Yes" if "tenantId" in content or "TenantContext" in content or "@CurrentTenant" in content else "No"
                    
                    # Auth required?
                    auth_req = "Yes" if "@UseGuards" in content or "AuthGuard" in content or "JwtAuthGuard" in content else "No"
                    
                    # Guard?
                    guards = []
                    guard_matches = re.findall(r'@UseGuards\((.*?)\)', content)
                    if guard_matches:
                        guards = [g.strip() for g in guard_matches[0].split(',')]
                        
                    inventory.append({
                        "controller": file,
                        "route": route,
                        "module": module,
                        "ownership": f"{ownership} ({owner_name})",
                        "tenant_scoped": tenant_scoped,
                        "auth": auth_req,
                        "guards": ", ".join(guards) if guards else "None"
                    })
    return inventory

if __name__ == "__main__":
    inventory = parse_controllers('backend/src')
    print("### Backend API Inventory\n")
    print("| Controller | Current Route | Module | Ownership | Tenant Scoped? | Auth? | Guards |")
    print("|---|---|---|---|---|---|---|")
    for item in inventory:
        print(f"| {item['controller']} | `/{item['route']}` | {item['module']} | {item['ownership']} | {item['tenant_scoped']} | {item['auth']} | {item['guards']} |")

