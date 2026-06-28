import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '@common/decorators/current-user.decorator';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { JwtPayload } from '@modules/auth/interfaces/jwt-payload.interface';

import { BoardService } from './board.service';
import { BoardFilterDto } from './dto/board-filter.dto';

@ApiTags('Board')
@ApiBearerAuth('access-token')
@Controller()
@UseGuards(JwtAuthGuard)
export class BoardController {
  constructor(private readonly boardService: BoardService) {}

  @Get('projects/:projectId/board')
  async getBoard(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Query() filters: BoardFilterDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Board fetched successfully',
      data: await this.boardService.getBoardData(projectId, filters, user),
    };
  }
}
