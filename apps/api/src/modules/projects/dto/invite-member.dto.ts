import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsOptional, IsUUID, ValidateIf } from 'class-validator';

import { ProjectRole } from '../entities/project-member.entity';

export class InviteMemberDto {
  @ApiPropertyOptional()
  @ValidateIf((value: InviteMemberDto) => !value.email)
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional()
  @ValidateIf((value: InviteMemberDto) => !value.userId)
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ enum: ProjectRole, default: ProjectRole.MEMBER })
  @IsOptional()
  @IsEnum(ProjectRole)
  role?: ProjectRole = ProjectRole.MEMBER;
}
