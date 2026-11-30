import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsPositive, IsString } from 'class-validator';

export class FailPaymentDto {
  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  billId: number;

  @ApiPropertyOptional({ example: 'order_Qz1234567890' })
  @IsString()
  @IsOptional()
  razorpay_order_id?: string;

  @ApiPropertyOptional({ example: 'pay_Qz1234567890' })
  @IsString()
  @IsOptional()
  razorpay_payment_id?: string;

  @ApiPropertyOptional({ example: 'Payment cancelled or failed by user' })
  @IsString()
  @IsOptional()
  reason?: string;
}
