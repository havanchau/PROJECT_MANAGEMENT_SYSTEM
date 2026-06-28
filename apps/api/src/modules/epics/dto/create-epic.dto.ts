import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateEpicDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title!: string;

  @IsOptional()
  @IsString()
  description?: string | null;
}
