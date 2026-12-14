const fs = require('fs');

const controllerPath = '/Users/balamurugan/Workspace/vmonehub/backend/src/products/billx/sales/sales.controller.ts';
let cCode = fs.readFileSync(controllerPath, 'utf8');

cCode = cCode.replace(/req\.user\?\.role !== 'SUPER_ADMIN'/g, "req.user?.globalRole !== 'SUPER_ADMIN'");

// changePassword
cCode = cCode.replace(
  /async changePassword\(\s*@Param\('id'\) id: string,\s*@Body\(\) body: \{ password: string \},\s*\) \{/g,
  `async changePassword(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { password: string },
  ) {`
);
cCode = cCode.replace(
  /return this\.salesService\.changePassword\(id, body\.password\);/g,
  `return this.salesService.changePassword(id, body.password, req.user);`
);

// updateProfile
cCode = cCode.replace(
  /async updateProfile\(\s*@Param\('id'\) id: string,\s*@Body\(\) body: UpdateSalesExecutiveProfileDto,\s*\) \{/g,
  `async updateProfile(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: UpdateSalesExecutiveProfileDto,
  ) {`
);
cCode = cCode.replace(
  /return this\.salesService\.updateProfile\(id, body\);/g,
  `return this.salesService.updateProfile(id, body, req.user);`
);

// updateProfileImage
cCode = cCode.replace(
  /async updateProfileImage\(\s*@Param\('id'\) id: string,\s*@UploadedFile\(\) file: Express\.Multer\.File,\s*\) \{/g,
  `async updateProfileImage(
    @Req() req: any,
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {`
);
cCode = cCode.replace(
  /return this\.salesService\.updateProfileImage\(id, imageUrl\);/g,
  `return this.salesService.updateProfileImage(id, imageUrl, req.user);`
);

// getDashboard
cCode = cCode.replace(
  /async getDashboard\(@Param\('id'\) id: string\) \{/g,
  `async getDashboard(@Req() req: any, @Param('id') id: string) {`
);
cCode = cCode.replace(
  /return this\.salesService\.getDashboard\(id\);/g,
  `return this.salesService.getDashboard(id, req.user);`
);

// getTenants
cCode = cCode.replace(
  /async getTenants\(@Param\('id'\) salesId: string\) \{/g,
  `async getTenants(@Req() req: any, @Param('id') salesId: string) {`
);
cCode = cCode.replace(
  /return this\.salesService\.getTenantsBySales\(salesId\);/g,
  `return this.salesService.getTenantsBySales(salesId, req.user);`
);

// upsertCommissionRule
cCode = cCode.replace(
  /async upsertCommissionRule\(\s*@Body\(\)/g,
  `async upsertCommissionRule(\n    @Req() req: any,\n    @Body()`
);
cCode = cCode.replace(
  /await this\.assertCommissionEngineEnabled\(\);/g,
  `await this.assertCommissionEngineEnabled();\n    if (req.user?.globalRole !== 'SUPER_ADMIN') { throw new ForbiddenException('Only super admin can modify commission rules'); }`
);

// The assert replacement above will replace in multiple places. Let me revert and do it carefully.
