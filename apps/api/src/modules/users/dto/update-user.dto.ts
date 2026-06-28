import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

import { SystemRole } from '../entities/user.entity';

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsEnum(SystemRole)
  role?: SystemRole;
}
