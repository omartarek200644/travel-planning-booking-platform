import { IsEmail, IsString, IsEnum, IsOptional, MinLength, MaxLength, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProviderType } from '../schemas/moderator-assignment.schema';

export class CreateModeratorDto {
  @ApiProperty({ example: 'moderator@airline.com', description: 'Moderator email address' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'SecurePass123', description: 'Initial password (min 8 chars, at least 1 letter and 1 number)' })
  @IsString()
  @MinLength(8)
  @MaxLength(50)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d)/, {
    message: 'Password must contain at least 1 letter and 1 number',
  })
  password: string;

  @ApiProperty({ example: 'Jane', description: 'First name' })
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  firstName: string;

  @ApiProperty({ example: 'Smith', description: 'Last name' })
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  lastName: string;

  @ApiProperty({ enum: ProviderType, example: ProviderType.AIRLINE, description: 'Provider type' })
  @IsEnum(ProviderType)
  providerType: ProviderType;

  @ApiProperty({ example: '507f1f77bcf86cd799439011', description: 'Provider ID (Airline or Hotel ObjectId)' })
  @IsString()
  providerId: string;

  @ApiPropertyOptional({ example: 'Airline Moderator', description: 'Role (auto-set based on providerType)' })
  @IsOptional()
  @IsString()
  role?: string;
}