import { Transform } from 'class-transformer';
import { IsArray, IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

import { TaskPriority } from '@modules/tasks/entities/task.entity';

const toArray = (value: unknown): string[] | undefined => {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  return Array.isArray(value) ? value.map(String) : [String(value)];
};

export class BoardFilterDto {
  @IsOptional()
  @Transform(({ value }) => toArray(value))
  @IsArray()
  @IsUUID('4', { each: true })
  assignee?: string[];

  @IsOptional()
  @Transform(({ value }) => toArray(value))
  @IsArray()
  @IsEnum(TaskPriority, { each: true })
  priority?: TaskPriority[];

  @IsOptional()
  @Transform(({ value }) => toArray(value))
  @IsArray()
  @IsUUID('4', { each: true })
  label?: string[];

  @IsOptional()
  @IsUUID()
  sprintId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
