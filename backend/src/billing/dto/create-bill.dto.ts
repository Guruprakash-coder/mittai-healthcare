import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Min,
} from 'class-validator';
import { PaymentStatus } from '@prisma/client';

export class CreateBillDto {
  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt({ message: 'Patient ID must be an integer' })
  @IsPositive({ message: 'Patient ID must be positive' })
  patientId: number;

  @ApiProperty({ example: 'General Consultation & Blood Panel' })
  @IsString()
  @IsNotEmpty({ message: 'Service description is required' })
  description: string;

  @ApiProperty({ example: 1200 })
  @Type(() => Number)
  @IsNumber({}, { message: 'Amount must be a number' })
  @Min(0.01, { message: 'Bill amount must be greater than 0' })
  amount: number;

  @ApiProperty({ example: 216 })
  @Type(() => Number)
  @IsNumber({}, { message: 'Tax must be a number' })
  @Min(0, { message: 'Tax cannot be negative' })
  tax: number;

  @ApiPropertyOptional({ enum: PaymentStatus, default: PaymentStatus.Pending })
  @IsEnum(PaymentStatus)
  @IsOptional()
  paymentStatus?: PaymentStatus;
}
