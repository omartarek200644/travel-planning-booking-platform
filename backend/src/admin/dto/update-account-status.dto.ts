import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserStatus } from '../../users/schemas/user.schema';

export class UpdateAccountStatusDto {
  @ApiProperty({ enum: UserStatus, example: UserStatus.SUSPENDED, description: 'New account status' })
  @IsEnum(UserStatus)
  status: UserStatus;

  @ApiPropertyOptional({ example: 'Violation of terms of service', description: 'Reason for status change' })
  @IsOptional()
  @IsString()
  reason?: string;
}