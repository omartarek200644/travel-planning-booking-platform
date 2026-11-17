import { IsString, IsNotEmpty } from 'class-validator';

export class EmailVerificationDto {
  @IsString()
  @IsNotEmpty()
  token: string;
}