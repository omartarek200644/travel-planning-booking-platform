import { IsString, MinLength, MaxLength, IsOptional, IsEmail, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'John', description: 'First name' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  firstName?: string;

  @ApiPropertyOptional({ example: 'Doe', description: 'Last name' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  lastName?: string;

  @ApiPropertyOptional({ example: 'john.doe@example.com', description: 'Email address' })
  @IsOptional()
  @IsEmail()
  email?: string;

  // ACC-09: Phone number (E.164 format)
  @ApiPropertyOptional({ example: '+201012345678', description: 'Phone number in E.164 format' })
  @IsOptional()
  @IsString()
  @Matches(/^\+?[1-9]\d{1,14}$/, { message: 'Phone number must be in E.164 format (e.g., +201012345678)' })
  phoneNumber?: string;

  @ApiPropertyOptional({ example: 'travel,photography', description: 'Comma-separated preferences' })
  @IsOptional()
  @IsString()
  preferences?: string;
}