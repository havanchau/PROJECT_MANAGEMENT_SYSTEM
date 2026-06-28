import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

import { EpicStatus } from '../entities/epic.entity';

export class UpdateEpicDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title?: string;

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsEnum(EpicStatus)
  status?: EpicStatus;
}
