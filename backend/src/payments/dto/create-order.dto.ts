import { IsInt, IsPositive } from 'class-validator';

export class CreateOrderDto {
  @IsInt()
  billId: number;

  @IsPositive()
  amount: number;
}
