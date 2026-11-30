import { IsEmail, IsEnum, IsInt, IsString, Min } from 'class-validator';
import { Gender } from '@prisma/client';

export class CreatePatientDto {
  @IsString()
  name: string;

  @IsInt()
  @Min(0)
  age: number;

  @IsEnum(Gender)
  gender: Gender;

  @IsString()
  phone: string;

  @IsEmail()
  email: string;

  @IsString()
  address: string;
}
