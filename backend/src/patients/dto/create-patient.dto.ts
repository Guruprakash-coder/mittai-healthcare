import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { Gender } from '@prisma/client';

export class CreatePatientDto {
  @ApiProperty({ example: 'Aarav Sharma' })
  @IsString()
  @IsNotEmpty({ message: 'Patient name is required' })
  name: string;

  @ApiProperty({ example: 34, minimum: 0, maximum: 150 })
  @Type(() => Number)
  @IsInt({ message: 'Age must be a whole number' })
  @Min(0, { message: 'Age cannot be negative' })
  @Max(150, { message: 'Age must be 150 or less' })
  age: number;

  @ApiProperty({ enum: Gender, example: Gender.Male })
  @IsEnum(Gender, { message: 'Gender must be Male, Female, or Other' })
  gender: Gender;

  @ApiProperty({ example: '+91 9876543210' })
  @IsString()
  @IsNotEmpty({ message: 'Phone number is required' })
  @Matches(/^[0-9+\-\s()]{7,20}$/, {
    message: 'Please enter a valid phone number',
  })
  phone: string;

  @ApiProperty({ example: 'aarav.sharma@example.com' })
  @IsEmail({}, { message: 'Please enter a valid email address' })
  @IsNotEmpty({ message: 'Email is required' })
  email: string;

  @ApiProperty({ example: '42 MG Road, Bengaluru, Karnataka' })
  @IsString()
  @IsNotEmpty({ message: 'Address is required' })
  address: string;
}
