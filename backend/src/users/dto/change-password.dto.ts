import { IsString, MinLength, MaxLength, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ChangePasswordDto {
  @ApiProperty({ example: 'SecurePass123', description: 'Current password' })
  @IsString()
  @MinLength(1)
  currentPassword: string;

  @ApiProperty({ example: 'NewSecurePass456', description: 'New password (min 8 chars, at least 1 letter and 1 number)' })
  @IsString()
  @MinLength(8)
  @MaxLength(50)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d)/, {
    message: 'Password must contain at least 1 letter and 1 number',
  })
  newPassword: string;

  @ApiProperty({ example: 'NewSecurePass456', description: 'Confirm new password' })
  @IsString()
  @MinLength(8)
  @MaxLength(50)
  confirmPassword: string;
}