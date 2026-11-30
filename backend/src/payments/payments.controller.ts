import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PaymentsService } from './payments.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { VerifyPaymentDto } from './dto/verify-payment.dto';
import { FailPaymentDto } from './dto/fail-payment.dto';

@ApiTags('Payments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('order')
  @ApiOperation({ summary: 'Create a Razorpay order for a bill' })
  createOrder(@Body() dto: CreateOrderDto) {
    return this.paymentsService.createOrder(dto);
  }

  @Post('verify')
  @ApiOperation({ summary: 'Verify Razorpay payment signature and mark bill as Paid' })
  verifyPayment(@Body() dto: VerifyPaymentDto) {
    return this.paymentsService.verifyPayment(dto);
  }

  @Post('fail')
  @ApiOperation({ summary: 'Record a failed Razorpay payment attempt' })
  recordFailure(@Body() dto: FailPaymentDto) {
    return this.paymentsService.recordFailure(dto);
  }

  @Get('bill/:billId')
  @ApiOperation({ summary: 'Get payment details for a specific bill' })
  getPaymentsByBill(@Param('billId', ParseIntPipe) billId: number) {
    return this.paymentsService.getPaymentsByBill(billId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get single payment transaction by ID' })
  getPaymentById(@Param('id', ParseIntPipe) id: number) {
    return this.paymentsService.getPaymentById(id);
  }

  @Get()
  @ApiOperation({ summary: 'Get all payment transactions' })
  getAllPayments() {
    return this.paymentsService.getAllPayments();
  }
}
