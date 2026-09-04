import { Project } from 'ts-morph';
import * as fs from 'fs';
import * as path from 'path';

const project = new Project({
  tsConfigFilePath: 'tsconfig.json',
});

const srcDir = project.getDirectory('src');
if (!srcDir) {
  throw new Error("Could not find src directory");
}

// Ensure target directories exist
const coreDir = srcDir.createDirectory('core');
const productsDir = srcDir.createDirectory('products');
const billxDir = productsDir.createDirectory('billx');
const taskxDir = productsDir.createDirectory('taskx');

const coreModules = [
  'auth', 'tenants', 'subscriptions', 'plans', 'audit', 'common',
  'prisma', 'master-data', 'system-alerts', 'tenant-accounts',
  'dashboard', 'cache', 'mail', 'notifications', 'settings',
  'waitlist', 'feature-flags', 'add-ons'
];

const billxModules = [
  'invoices', 'ledger', 'gst', 'purchases', 'items', 'customers',
  'expenses', 'reports', 'sales', 'suppliers', 'stock-adjustment',
  'accounting', 'branch-inventory', 'notes', 'imports'
];

const taskxModules = [
  'task', 'taskx', 'project', 'team', 'comment'
];

function moveModule(moduleName: string, targetDirPath: string) {
  const dir = srcDir?.getDirectory(moduleName);
  if (dir) {
    console.log(`Moving ${moduleName} to ${targetDirPath}...`);
    const targetPath = path.join(targetDirPath, moduleName);
    dir.move(targetPath);
  } else {
    console.log(`Module ${moduleName} not found, skipping.`);
  }
}

// Execute moves
const coreDirPath = coreDir.getPath();
coreModules.forEach(mod => moveModule(mod, coreDirPath));

const billxDirPath = billxDir.getPath();
billxModules.forEach(mod => moveModule(mod, billxDirPath));

const taskxDirPath = taskxDir.getPath();
taskxModules.forEach(mod => moveModule(mod, taskxDirPath));

console.log("Saving changes and updating imports...");
project.saveSync();
console.log("Refactoring complete.");
