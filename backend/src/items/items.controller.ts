import { Controller, Get, Post, Put, Body, Param, Delete, UseGuards, Request } from '@nestjs/common';
import { ItemsService } from './items.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('items')
@UseGuards(JwtAuthGuard)
export class ItemsController {
    constructor(private readonly itemsService: ItemsService) { }

    @Post()
    async create(@Body() createItemDto: any, @Request() req) {
        try {
            const tenantId = req.user.tenantId;
            return await this.itemsService.create(createItemDto, tenantId);
        } catch (error) {
            console.error("Error creating item:", error);
            throw error;
        }
    }

    @Post('bulk')
    async createBulk(@Body() bulkItems: any[], @Request() req) {
        try {
            const tenantId = req.user?.tenantId;

            if (!tenantId) {
                console.error('No tenantId found in request. User:', req.user);
                throw new Error('Authentication error: No tenant ID found. Please log in again.');
            }

            console.log(`Creating ${bulkItems.length} items for tenant: ${tenantId}`);
            return await this.itemsService.createBulk(bulkItems, tenantId);
        } catch (error) {
            console.error("Error in createBulk:", error);
            throw error;
        }
    }

    @Get()
    findAll(@Request() req) {
        const tenantId = req.user.tenantId;
        if (!tenantId) return [];
        return this.itemsService.findAll(tenantId);
    }


    @Put(':id')
    async update(@Param('id') id: string, @Body() updateItemDto: any, @Request() req) {
        try {
            const tenantId = req.user.tenantId;
            return await this.itemsService.update(id, updateItemDto, tenantId);
        } catch (error) {
            console.error("Error updating item:", error);
            throw error;
        }
    }

    @Delete(':id')
    remove(@Param('id') id: string, @Request() req) {
        const tenantId = req.user.tenantId;
        return this.itemsService.remove(id, tenantId);
    }

    @Post('bulk-delete')
    async removeBulk(@Body() body: { ids: string[] }, @Request() req) {
        const tenantId = req.user.tenantId;
        return await this.itemsService.removeBulk(body.ids, tenantId);
    }

    @Post('bulk-update')
    async updateBulk(@Body() bulkItems: any[], @Request() req) {
        try {
            const tenantId = req.user?.tenantId;

            if (!tenantId) {
                console.error('No tenantId found in request. User:', req.user);
                throw new Error('Authentication error: No tenant ID found. Please log in again.');
            }

            console.log(`Updating ${bulkItems.length} items for tenant: ${tenantId}`);
            return await this.itemsService.updateBulk(bulkItems, tenantId);
        } catch (error) {
            console.error("Error in updateBulk:", error);
            throw error;
        }
    }
}
