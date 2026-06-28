import { IsIn, IsOptional, IsUUID, ValidateIf } from 'class-validator';

export class CompleteSprintDto {
  @IsIn(['backlog', 'sprint'])
  moveIncompleteTo!: 'backlog' | 'sprint';

  @ValidateIf((dto: CompleteSprintDto) => dto.moveIncompleteTo === 'sprint')
  @IsUUID()
  targetSprintId?: string;
}
