import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '@common/decorators/current-user.decorator';
import { RolesGuard } from '@common/guards/roles.guard';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { JwtPayload } from '@modules/auth/interfaces/jwt-payload.interface';

import { AvatarUploadDto } from './dto/avatar-upload.dto';
import { SystemRole } from './entities/user.entity';
import { QueryUserDto } from './dto/query-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth('access-token')
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  async listUsers(@Query() query: QueryUserDto) {
    const result = await this.usersService.findAll(query);

    return {
      message: 'Users fetched successfully',
      data: result.data,
      meta: result.meta,
    };
  }

  @Get('me')
  async getCurrentUser(@CurrentUser() user: JwtPayload) {
    return {
      message: 'Current user fetched successfully',
      data: await this.usersService.findOneOrFail(user.sub),
    };
  }

  @Get(':id')
  async getUser(@Param('id', ParseUUIDPipe) id: string) {
    return {
      message: 'User fetched successfully',
      data: await this.usersService.findOneOrFail(id),
    };
  }

  @Patch(':id')
  async updateUser(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    if (currentUser.sub !== id && currentUser.role !== SystemRole.ADMIN) {
      throw new ForbiddenException('You can only update your own profile');
    }

    if (dto.role && currentUser.role !== SystemRole.ADMIN) {
      throw new ForbiddenException('Only admin can change user role');
    }

    const updateDto = currentUser.role === SystemRole.ADMIN ? dto : { name: dto.name };

    return {
      message: 'User updated successfully',
      data: await this.usersService.update(id, updateDto),
    };
  }

  @Post(':id/avatar')
  @HttpCode(HttpStatus.OK)
  async getAvatarUploadUrl(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AvatarUploadDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    if (currentUser.sub !== id) {
      throw new ForbiddenException('You can only upload your own avatar');
    }

    return {
      message: 'Upload URL generated',
      data: await this.usersService.getAvatarUploadUrl(id, dto),
    };
  }
}
