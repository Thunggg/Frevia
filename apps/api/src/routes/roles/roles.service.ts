import { Injectable, Logger, Optional } from '@nestjs/common';
import {
  CreateRoleBodyType,
  CreateRoleResponseType,
  DeleteRoleResponseType,
  ManageRoleMessage,
  RoleDetailResponseType,
  RoleListResponseType,
  RoleName,
  SetRolePermissionsBodyType,
  SetRolePermissionsResponseType,
  UpdateRoleBodyType,
  UpdateRoleResponseType,
} from '@shared/types';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import {
  CannotModifySystemRoleException,
  FailedToCreateRoleException,
  FailedToDeleteRoleException,
  FailedToLoadRoleDetailException,
  FailedToLoadRolesException,
  FailedToSetRolePermissionsException,
  FailedToUpdateRoleException,
  InvalidPermissionIdsException,
  RoleAlreadyExistsException,
  RoleInUseException,
} from './roles.error';
import { ROLE_PERMISSIONS_CACHE_PREFIX } from '../../shared/repositories/shared-permission.repo';
import { CacheService } from '../../shared/services/cache.service';
import { AUTH_ME_CACHE_PREFIX } from '../auth/auth.service';
import { RolesRepository } from './roles.repo';

@Injectable()
export class RolesService {
  private readonly logger = new Logger(RolesService.name);

  constructor(
    private readonly rolesRepository: RolesRepository,
    @Optional() private readonly cacheService?: CacheService,
  ) {}

  private invalidateRoleCaches() {
    this.cacheService?.delByPrefix(ROLE_PERMISSIONS_CACHE_PREFIX);
    this.cacheService?.delByPrefix(AUTH_ME_CACHE_PREFIX);
  }

  private isSystemRoleName(name: string): boolean {
    const normalizedName = name.trim().toLowerCase();
    return (
      normalizedName === RoleName.ADMIN.toLowerCase() ||
      normalizedName === RoleName.CLIENT.toLowerCase() ||
      normalizedName === RoleName.FREELANCER.toLowerCase() ||
      normalizedName === RoleName.EXPERT.toLowerCase()
    );
  }

  async getRoles(): Promise<RoleListResponseType> {
    try {
      return await this.rolesRepository.findAll();
    } catch (error) {
      this.logger.error('Failed to load roles', error);
      throw FailedToLoadRolesException();
    }
  }

  async getRoleById(id: number): Promise<RoleDetailResponseType> {
    try {
      return await this.rolesRepository.findById(id);
    } catch (error) {
      if (error instanceof PrismaClientKnownRequestError) {
        this.logger.error(`Failed to load role detail: id=${id}`, error);
        throw FailedToLoadRoleDetailException();
      }
      throw error;
    }
  }

  async createRole(body: CreateRoleBodyType): Promise<CreateRoleResponseType> {
    try {
      if (this.isSystemRoleName(body.name as string)) {
        throw CannotModifySystemRoleException();
      }

      const existingRole = await this.rolesRepository.findActiveByName(
        body.name as string,
      );

      if (existingRole) {
        throw RoleAlreadyExistsException();
      }

      const role = await this.rolesRepository.createRole(body);
      this.logger.log(`Role created successfully: name=${role.name}`);
      return role;
    } catch (error) {
      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw RoleAlreadyExistsException();
      }
      if (error instanceof PrismaClientKnownRequestError) {
        this.logger.error('Failed to create role', error);
        throw FailedToCreateRoleException();
      }
      throw error;
    }
  }

  async updateRole(
    id: number,
    body: UpdateRoleBodyType,
  ): Promise<UpdateRoleResponseType> {
    try {
      const role = await this.rolesRepository.findById(id);

      if (this.isSystemRoleName(role.name)) {
        throw CannotModifySystemRoleException();
      }

      if (
        body.name !== undefined &&
        this.isSystemRoleName(body.name as string)
      ) {
        throw CannotModifySystemRoleException();
      }

      if (body.name !== undefined) {
        const existingRole = await this.rolesRepository.findActiveByName(
          body.name as string,
          id,
        );

        if (existingRole) {
          throw RoleAlreadyExistsException();
        }
      }

      const updatedRole = await this.rolesRepository.updateRole(id, body);
      this.invalidateRoleCaches();
      this.logger.log(`Role updated successfully: id=${id}`);
      return updatedRole;
    } catch (error) {
      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw RoleAlreadyExistsException();
      }
      if (error instanceof PrismaClientKnownRequestError) {
        this.logger.error(`Failed to update role: id=${id}`, error);
        throw FailedToUpdateRoleException();
      }
      throw error;
    }
  }

  async deleteRole(id: number): Promise<DeleteRoleResponseType> {
    try {
      const role = await this.rolesRepository.findById(id);

      if (this.isSystemRoleName(role.name)) {
        throw CannotModifySystemRoleException();
      }

      const assignedUserCount =
        await this.rolesRepository.countAssignedUsers(id);

      if (assignedUserCount > 0) {
        throw RoleInUseException();
      }

      await this.rolesRepository.softDeleteRole(id);
      this.invalidateRoleCaches();
      this.logger.log(`Role deleted successfully: id=${id}`);
      return { message: ManageRoleMessage.ROLE_DELETED };
    } catch (error) {
      if (error instanceof PrismaClientKnownRequestError) {
        this.logger.error(`Failed to delete role: id=${id}`, error);
        throw FailedToDeleteRoleException();
      }
      throw error;
    }
  }

  async setRolePermissions(
    id: number,
    body: SetRolePermissionsBodyType,
  ): Promise<SetRolePermissionsResponseType> {
    try {
      const role = await this.rolesRepository.findById(id);

      const normalizedName = role.name.trim().toLowerCase();
      if (
        normalizedName === RoleName.CLIENT.toLowerCase() ||
        normalizedName === RoleName.FREELANCER.toLowerCase()
      ) {
        throw CannotModifySystemRoleException();
      }

      const permissionIds = [...new Set(body.permissionIds ?? [])] as number[];
      const activeIds =
        await this.rolesRepository.findActivePermissionIds(permissionIds);

      if (activeIds.length !== permissionIds.length) {
        throw InvalidPermissionIdsException();
      }

      // Quyền phân xử tranh chấp (/api/expert/disputes*) chỉ được gán cho vai trò EXPERT.
      if (
        normalizedName !== RoleName.EXPERT.toLowerCase() &&
        typeof this.rolesRepository.findExpertDisputePermissionIds ===
          'function'
      ) {
        const expertDisputeIds =
          await this.rolesRepository.findExpertDisputePermissionIds(
            permissionIds,
          );
        if (expertDisputeIds.length > 0) {
          throw InvalidPermissionIdsException();
        }
      }

      await this.rolesRepository.replaceRolePermissions(id, permissionIds);
      this.invalidateRoleCaches();

      const updated = await this.rolesRepository.findById(id);
      this.logger.log(
        `Role permissions updated: roleId=${id}, count=${permissionIds.length}`,
      );
      return updated;
    } catch (error) {
      if (error instanceof PrismaClientKnownRequestError) {
        this.logger.error(`Failed to set role permissions: id=${id}`, error);
        throw FailedToSetRolePermissionsException();
      }
      throw error;
    }
  }
}
