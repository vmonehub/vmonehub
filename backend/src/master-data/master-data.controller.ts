
import { Controller, Get, Post, Query, UseGuards, UseInterceptors, UploadedFile, Param } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { MasterDataService } from './master-data.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('master')
export class MasterDataController {
    constructor(private readonly masterDataService: MasterDataService) { }

    @Get('hsn')
    async searchMaster(@Query('q') query: string, @Query('type') type: 'GOOD' | 'SERVICE' = 'GOOD') {
        return this.masterDataService.searchMaster(query, type);
    }

    @Get('hsn/:code')
    async getHSNDetails(@Param('code') code: string, @Query('type') type: 'GOOD' | 'SERVICE' = 'GOOD') {
        return this.masterDataService.getHSNDetails(code, type);
    }

    @Get('uqc')
    async getUQC() {
        return this.masterDataService.getUQC();
    }

    @Post('hsn/import')
    @UseGuards(JwtAuthGuard)
    @UseInterceptors(FileInterceptor('file'))
    async importHSN(@UploadedFile() file: any) {
        if (!file) throw new Error('File not provided');
        return this.masterDataService.importMasterData(file.buffer, 'HSN');
    }

    @Post('sac/import')
    @UseGuards(JwtAuthGuard)
    @UseInterceptors(FileInterceptor('file'))
    async importSAC(@UploadedFile() file: any) {
        if (!file) throw new Error('File not provided');
        return this.masterDataService.importMasterData(file.buffer, 'SAC');
    }

    @Get('pincode/:code')
    async getPincode(@Param('code') code: string) {
        return this.masterDataService.getPincodeDetails(code);
    }

    @Post('pincode/import')
    @UseGuards(JwtAuthGuard)
    @UseInterceptors(FileInterceptor('file'))
    async importPincode(@UploadedFile() file: any) {
        if (!file) throw new Error('File not provided');
        return this.masterDataService.importPincodeData(file.buffer);
    }
}
