import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { AuthUser } from '@pms/contracts';

import { PaginatedResult } from '@common/interfaces/paginated-result.interface';
import { S3Service } from '@common/s3/s3.service';

import { User } from './entities/user.entity';
import { AvatarUploadDto } from './dto/avatar-upload.dto';
import { QueryUserDto } from './dto/query-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    private readonly s3Service: S3Service,
  ) {}

  async findById(id: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { id } });
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { email: email.toLowerCase() },
    });
  }

  getRepository(): Repository<User> {
    return this.usersRepository;
  }

  async findAll(query: QueryUserDto): Promise<PaginatedResult<AuthUser>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const queryBuilder = this.usersRepository
      .createQueryBuilder('user')
      .orderBy('user.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (query.search?.trim()) {
      const search = `%${query.search.trim()}%`;
      queryBuilder.andWhere(
        new Brackets((builder) => {
          builder.where('user.name ILIKE :search', { search }).orWhere('user.email ILIKE :search', {
            search,
          });
        }),
      );
    }

    const [users, total] = await queryBuilder.getManyAndCount();

    return {
      data: users.map((user) => this.toAuthUser(user)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOneOrFail(id: string): Promise<AuthUser> {
    const user = await this.findById(id);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.toAuthUser(user);
  }

  async update(id: string, dto: UpdateUserDto): Promise<AuthUser> {
    const user = await this.findById(id);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (dto.name !== undefined) {
      user.name = dto.name.trim();
    }

    if (dto.role !== undefined) {
      user.role = dto.role;
    }

    const savedUser = await this.usersRepository.save(user);
    return this.toAuthUser(savedUser);
  }

  async getAvatarUploadUrl(
    userId: string,
    dto: AvatarUploadDto,
  ): Promise<{ uploadUrl: string; fileKey: string; expiresInSeconds: number }> {
    const user = await this.findById(userId);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const result = await this.s3Service.generateUploadUrl({
      fileName: dto.fileName,
      contentType: dto.contentType,
      sizeBytes: dto.fileSize,
      target: 'avatar',
    });

    user.avatar = result.fileKey;
    await this.usersRepository.save(user);

    return result;
  }

  async updatePassword(userId: string, hashedPassword: string): Promise<void> {
    await this.usersRepository.update(userId, {
      password: hashedPassword,
      refreshTokenHash: null,
    });
  }

  toAuthUser(user: User): AuthUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      avatar: user.avatar ?? null,
      role: user.role,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  }
}
