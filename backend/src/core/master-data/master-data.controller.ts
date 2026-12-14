import {
  Controller,
  Get,
  Post,
  Patch,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  Param,
  NotFoundException,
  Body,
  Delete,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { MasterDataService } from './master-data.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { masterDataUploadConfig } from '../common/config/multer.config';
import { FileSignaturePipe } from '../common/validators/file-signature.pipe';

@Controller('master')
export class MasterDataController {
  constructor(private readonly masterDataService: MasterDataService) {}

  @Get('hsn')
  async searchMaster(
    @Query('q') query: string,
    @Query('type') type: 'GOOD' | 'SERVICE' = 'GOOD',
  ) {
    return this.masterDataService.searchMaster(query, type);
  }

  @Get('hsn/:code')
  async getHSNDetails(
    @Param('code') code: string,
    @Query('type') type: 'GOOD' | 'SERVICE' = 'GOOD',
  ) {
    return this.masterDataService.getHSNDetails(code, type);
  }

  @Get('uqc')
  async getUQC() {
    return this.masterDataService.getUQC();
  }

  @Post('hsn/import')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', masterDataUploadConfig))
  async importHSN(@UploadedFile() file: any) {
    if (!file) throw new Error('File not provided');
    return this.masterDataService.importMasterData(file.buffer, 'HSN');
  }

  @Post('sac/import')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', masterDataUploadConfig))
  async importSAC(@UploadedFile() file: any) {
    if (!file) throw new Error('File not provided');
    return this.masterDataService.importMasterData(file.buffer, 'SAC');
  }

  @Post('hsn')
  @UseGuards(JwtAuthGuard)
  async createHSN(@Body() body: any) {
    return this.masterDataService.createHSN(body);
  }

  @Post('sac')
  @UseGuards(JwtAuthGuard)
  async createSAC(@Body() body: any) {
    return this.masterDataService.createSAC(body);
  }

  @Post('uqc')
  @UseGuards(JwtAuthGuard)
  async createUQC(@Body() body: any) {
    return this.masterDataService.createUQC(body);
  }

  @Post('uqc/import')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', masterDataUploadConfig))
  async importUQC(@UploadedFile() file: any) {
    if (!file) throw new Error('File not provided');
    return this.masterDataService.importUQCData(file.buffer);
  }

  @Post('uqc/:code')
  @UseGuards(JwtAuthGuard)
  async updateUQC(
    @Param('code') code: string,
    @Body() body: { description?: string; type?: string },
  ) {
    return this.masterDataService.updateUQC(code, body);
  }

  @Patch('uqc/:code')
  @UseGuards(JwtAuthGuard)
  async patchUQC(
    @Param('code') code: string,
    @Body() body: { description?: string; type?: string },
  ) {
    return this.masterDataService.updateUQC(code, body);
  }

  @Delete('uqc/bulk')
  @UseGuards(JwtAuthGuard)
  async bulkDeleteUQC(@Body() body?: { codes?: string[] }) {
    return this.masterDataService.bulkDeleteUQC(body?.codes || []);
  }

  @Delete('uqc/:code')
  @UseGuards(JwtAuthGuard)
  async deleteUQC(@Param('code') code: string) {
    return this.masterDataService.deleteUQC(code);
  }

  @Get('pincode/:code')
  async getPincode(@Param('code') code: string) {
    const data = await this.masterDataService.getPincodeDetails(code);
    if (!data) throw new NotFoundException('Pincode not found');
    return data;
  }

  @Post('pincode/import')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', masterDataUploadConfig))
  async importPincode(@UploadedFile() file: any) {
    if (!file) throw new Error('File not provided');
    return this.masterDataService.importPincodeData(file.buffer);
  }
  @Get('gst-states')
  async getGSTStates() {
    return this.masterDataService.getGSTStates();
  }

  @Post('gst-states/import')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', masterDataUploadConfig))
  async importGSTStates(@UploadedFile() file: any) {
    if (!file) throw new Error('File not provided');
    return this.masterDataService.importGSTStateData(file.buffer);
  }

  @Post('gst-states/:code')
  @UseGuards(JwtAuthGuard)
  async updateGSTState(
    @Param('code') code: string,
    @Body() body: { stateName?: string; isActive?: boolean },
  ) {
    return this.masterDataService.updateGSTState(code, body);
  }

  @Post('gst-states')
  @UseGuards(JwtAuthGuard)
  async createGSTState(@Body() body: { stateCode: string; stateName: string }) {
    return this.masterDataService.createGSTState(body);
  }

  @Delete('gst-states/bulk')
  @UseGuards(JwtAuthGuard)
  async bulkDeleteGSTState(@Body() body?: { codes?: string[] }) {
    return this.masterDataService.bulkDeleteGSTState(body?.codes || []);
  }

  @Delete('gst-states/:code')
  @UseGuards(JwtAuthGuard)
  async deleteGSTState(@Param('code') code: string) {
    return this.masterDataService.deleteGSTState(code);
  }

  @Get('expense-master')
  @UseGuards(JwtAuthGuard)
  async getExpenseMaster() {
    return this.masterDataService.getExpenseMaster();
  }

  @Post('expense-master/import')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', masterDataUploadConfig))
  async importExpenseMaster(@UploadedFile() file: any) {
    if (!file) throw new Error('File not provided');
    return this.masterDataService.importExpenseMasterData(file.buffer);
  }

  @Post('expense-master')
  @UseGuards(JwtAuthGuard)
  async createExpenseMaster(
    @Body() body: { category: string; description?: string },
  ) {
    return this.masterDataService.createExpenseMaster(body);
  }

  @Patch('expense-master/:id')
  @UseGuards(JwtAuthGuard)
  async updateExpenseMaster(
    @Param('id') id: string,
    @Body() body: { category?: string; description?: string },
  ) {
    return this.masterDataService.updateExpenseMaster(id, body);
  }

  @Delete('expense-master/bulk')
  @UseGuards(JwtAuthGuard)
  async bulkDeleteExpenseMaster(@Body() body?: { ids?: string[] }) {
    return this.masterDataService.bulkDeleteExpenseMaster(body?.ids || []);
  }

  @Delete('expense-master/:id')
  @UseGuards(JwtAuthGuard)
  async deleteExpenseMaster(@Param('id') id: string) {
    return this.masterDataService.deleteExpenseMaster(id);
  }

  // ── Remaining Bulk Delete Endpoints ──────────────────────────────────────

  @Delete('hsn/bulk')
  @UseGuards(JwtAuthGuard)
  async bulkDeleteHSN(@Body() body?: { codes?: string[] }) {
    return this.masterDataService.bulkDeleteHSN(body?.codes || []);
  }

  @Delete('sac/bulk')
  @UseGuards(JwtAuthGuard)
  async bulkDeleteSAC(@Body() body?: { codes?: string[] }) {
    return this.masterDataService.bulkDeleteSAC(body?.codes || []);
  }

  @Delete('pincode/bulk')
  @UseGuards(JwtAuthGuard)
  async bulkDeletePincode(@Body() body?: { pincodes?: string[] }) {
    return this.masterDataService.bulkDeletePincode(body?.pincodes || []);
  }
}
