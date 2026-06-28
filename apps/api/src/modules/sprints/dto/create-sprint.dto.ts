import { IsDateString, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateSprintDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @IsString()
  goal?: string | null;

  @IsDateString()
  startDate!: string;

  @IsDateString()
  endDate!: string;
}
