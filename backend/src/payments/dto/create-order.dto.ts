import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsPositive } from 'class-validator';

export class CreateOrderDto {
  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt({ message: 'Bill ID must be an integer' })
  @IsPositive({ message: 'Bill ID must be positive' })
  billId: number;

  @ApiPropertyOptional({ example: 1416 })
  @Type(() => Number)
  @IsOptional()
  @IsPositive({ message: 'Amount must be greater than 0' })
  amount?: number;
}
