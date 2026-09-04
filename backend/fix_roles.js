const fs = require('fs');
const path = require('path');

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(file => {
    file = path.join(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) {
      results = results.concat(walk(file));
    } else {
      if (file.endsWith('.ts')) results.push(file);
    }
  });
  return results;
}

const files = walk('./src');

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  let changed = false;

  if (content.includes('UserRole')) {
    changed = true;
    
    // 1. Replace specific enums first
    content = content.replace(/UserRole\.TENANT_ADMIN/g, 'TenantRole.ADMIN');
    content = content.replace(/UserRole\.TENANT_USER/g, 'TenantRole.USER');
    content = content.replace(/UserRole\.TENANT_CA/g, 'TenantRole.CA');
    content = content.replace(/UserRole\.SUPER_ADMIN/g, 'GlobalRole.SUPER_ADMIN');
    content = content.replace(/UserRole\.SALES_EXECUTIVE/g, 'GlobalRole.SALES_EXECUTIVE');

    // 2. Replace type annotations smartly
    // Type UserRole is now GlobalRole | TenantRole in many DTOs, but let's just replace with GlobalRole | TenantRole for generic cases
    content = content.replace(/: UserRole/g, ': GlobalRole | TenantRole');
    content = content.replace(/<UserRole>/g, '<GlobalRole | TenantRole>');
    content = content.replace(/UserRole\[\]/g, '(GlobalRole | TenantRole)[]');
    
    // 3. Fix import statements
    content = content.replace(/UserRole/g, 'GlobalRole, TenantRole');
  }

  if (changed) {
    fs.writeFileSync(file, content, 'utf8');
  }
});
