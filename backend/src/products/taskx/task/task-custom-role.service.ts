import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service';
import {
  CreateCustomRoleDto,
  UpdateCustomRoleDto,
} from './dto/custom-role.dto';
import { TaskxAccessService } from '../taskx/taskx-access.service';

@Injectable()
export class TaskCustomRoleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: TaskxAccessService,
  ) {}

  async create(actor: any, dto: CreateCustomRoleDto) {
    const tenantId = this.access.getTenantIdOrThrow(actor);

    // Only tenant admins or owners can manage custom roles (typically)
    // We can use assertTenantWideManageAccess but for now let's use a simpler check
    if (!this.access.hasTenantWideManageAccess(actor)) {
      throw new ForbiddenException(
        'Only tenant managers can create custom roles',
      );
    }

    return (this.prisma as any).taskCustomRole.create({
      data: {
        tenantId,
        name: dto.name,
        description: dto.description,
        permissions: dto.permissions,
      },
    });
  }

  async findAll(actor: any) {
    const tenantId = this.access.getTenantIdOrThrow(actor);
    return (this.prisma as any).taskCustomRole.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(actor: any, id: string) {
    const tenantId = this.access.getTenantIdOrThrow(actor);
    const role = await (this.prisma as any).taskCustomRole.findFirst({
      where: { id, tenantId },
    });
    if (!role) throw new NotFoundException('Custom role not found');
    return role;
  }

  async update(actor: any, id: string, dto: UpdateCustomRoleDto) {
    const tenantId = this.access.getTenantIdOrThrow(actor);

    if (!this.access.hasTenantWideManageAccess(actor)) {
      throw new ForbiddenException(
        'Only tenant managers can update custom roles',
      );
    }

    const role = await this.findOne(actor, id);

    return (this.prisma as any).taskCustomRole.update({
      where: { id: role.id, tenantId },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.permissions !== undefined && { permissions: dto.permissions }),
      },
    });
  }

  async remove(actor: any, id: string) {
    const tenantId = this.access.getTenantIdOrThrow(actor);

    if (!this.access.hasTenantWideManageAccess(actor)) {
      throw new ForbiddenException(
        'Only tenant managers can delete custom roles',
      );
    }

    const role = await this.findOne(actor, id);

    // Check if in use — scoped to this tenant to prevent cross-tenant interference
    const projectMemberCount = await (this.prisma as any).projectMember.count({
      where: { customRoleId: id, tenantId },
    });
    const teamMemberCount = await (this.prisma as any).teamMember.count({
      where: { customRoleId: id, tenantId },
    });

    if (projectMemberCount > 0 || teamMemberCount > 0) {
      throw new ForbiddenException(
        'Cannot delete role that is currently assigned to members',
      );
    }

    await (this.prisma as any).taskCustomRole.delete({
      where: { id: role.id, tenantId },
    });

    return { success: true };
  }
}
