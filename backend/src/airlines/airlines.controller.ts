
import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  Put,
} from '@nestjs/common';

import { AirlinesService } from './airlines.service';
import { CreateAirlineDto, UpdateAirlineDto } from './dto/airlines.dto';
import { UpdateBaggagePolicyDto } from './dto/update-baggage-policy.dto';
import { UpdateCancellationPolicyDto } from './dto/update-cancellation-policy.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserRole } from '../users/schemas/user.schema';



import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';

@Controller('airlines')
export class AirlinesController {
  constructor(private readonly airlinesService: AirlinesService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  create(@Body() dto: CreateAirlineDto) {
    return this.airlinesService.create(dto);
  }

  @Get(':id')
  getOne(@Param('id') id: string) {
    return this.airlinesService.findOne(id);
  }

  
  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.AIRLINE_MODERATOR)
  update(
    @Param('id') id: string,
    @CurrentUser('assignedAirlineId')
    assignedAirlineId: string | undefined,
    @Body() dto: UpdateAirlineDto,
  ) {
    return this.airlinesService.update(
      id,
      assignedAirlineId,
      dto,
    );
    
}
  @Put(':id/baggage-policy')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.AIRLINE_MODERATOR)
  updateBaggagePolicy(
    @Param('id') id: string,
    @CurrentUser('assignedAirlineId')
    assignedAirlineId: string | undefined,
    @Body() dto: UpdateBaggagePolicyDto,
  ) {
    return this.airlinesService.updateBaggagePolicy(
      id,
      assignedAirlineId,
      dto,
    );
  }
    @Put(':id/cancellation-policy')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.AIRLINE_MODERATOR)
  updateCancellationPolicy(
    @Param('id') id: string,
    @CurrentUser('assignedAirlineId')
    assignedAirlineId: string | undefined,
    @Body() dto: UpdateCancellationPolicyDto,
  ) {
    return this.airlinesService.updateCancellationPolicy(
      id,
      assignedAirlineId,
      dto,
    );
  }
@Post(':id/logo')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.AIRLINE_MODERATOR)
@UseInterceptors(
  FileInterceptor('file', {
    storage: diskStorage({
      destination: './uploads',
      filename: (_req, file, callback) => {
        const uniqueName =
          `${Date.now()}-${Math.round(Math.random() * 1e9)}` +
          extname(file.originalname);

        callback(null, uniqueName);
      },
    }),
    limits: {
      fileSize: 5 * 1024 * 1024,
    },
    fileFilter: (_req, file, callback) => {
      const allowedTypes = ['image/jpeg', 'image/png'];

      if (!allowedTypes.includes(file.mimetype)) {
        return callback(
          new BadRequestException('Only JPG and PNG images are allowed'),
          false,
        );
      }

      callback(null, true);
    },
  }),
)
async uploadLogo(
  @Param('id') id: string,
  @CurrentUser('role') role: UserRole,
  @CurrentUser('assignedAirlineId') assignedAirlineId: string | undefined,
  @UploadedFile() file: Express.Multer.File,
) {
  if (role === UserRole.AIRLINE_MODERATOR && assignedAirlineId !== id) {
    throw new ForbiddenException(
      'You can only update your assigned airline',
    );
  }

  if (!file) {
    throw new BadRequestException('Logo file is required');
  }

  const logoUrl = `/uploads/${file.filename}`;

  return this.airlinesService.updateLogo(id, logoUrl);
}
}

