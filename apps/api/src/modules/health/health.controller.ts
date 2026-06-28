import { Controller, Get, HttpCode, HttpStatus } from '@nestjs/common';

import { HealthService } from './health.service';

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  async overview() {
    return this.healthService.getOverview();
  }

  @Get('live')
  @HttpCode(HttpStatus.OK)
  live() {
    return this.healthService.getLiveness();
  }

  @Get('ready')
  async ready() {
    return this.healthService.getReadiness();
  }

  @Get('details')
  async details() {
    return this.healthService.getDetails();
  }
}
