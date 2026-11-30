import {
  Injectable,
  NotFoundException,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { PaymentStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { VerifyPaymentDto } from './dto/verify-payment.dto';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const Razorpay = require('razorpay');

@Injectable()
export class PaymentsService {
  private readonly razorpay: any;
  private readonly keyId: string;
  private readonly keySecret: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    this.keyId = this.configService.get<string>('RAZORPAY_KEY_ID') || '';
    this.keySecret = this.configService.get<string>('RAZORPAY_KEY_SECRET') || '';

    this.razorpay = new Razorpay({
      key_id: this.keyId,
      key_secret: this.keySecret,
    });
  }

  async createOrder(dto: CreateOrderDto) {
    const bill = await this.prisma.bill.findUnique({
      where: { id: dto.billId },
      include: { patient: true },
    });

    if (!bill) {
      throw new NotFoundException(`Bill #${dto.billId} not found`);
    }
    if (bill.paymentStatus === PaymentStatus.Paid) {
      throw new BadRequestException('This bill is already paid');
    }
    if (bill.paymentStatus === PaymentStatus.Cancelled) {
      throw new BadRequestException('Cancelled bills cannot be paid');
    }

    const amountInPaise = Math.round(bill.totalAmount * 100);
    if (amountInPaise <= 0) {
      throw new BadRequestException('Invalid bill amount');
    }

    try {
      const order = await this.razorpay.orders.create({
        amount: amountInPaise,
        currency: 'INR',
        receipt: `bill_${bill.id}_${Date.now()}`,
        notes: {
          billId: String(bill.id),
          patientId: String(bill.patientId),
        },
      });

      const payment = await this.prisma.payment.create({
        data: {
          billId: bill.id,
          razorpayOrderId: order.id,
          amount: bill.totalAmount,
          paymentStatus: PaymentStatus.Pending,
        },
      });

      return {
        success: true,
        data: {
          orderId: order.id,
          amount: order.amount,
          currency: order.currency,
          keyId: this.keyId,
          paymentId: payment.id,
          bill,
        },
      };
    } catch {
      throw new InternalServerErrorException('Failed to create Razorpay order');
    }
  }

  async verifyPayment(dto: VerifyPaymentDto) {
    const bill = await this.prisma.bill.findUnique({ where: { id: dto.billId } });
    if (!bill) {
      throw new NotFoundException(`Bill #${dto.billId} not found`);
    }

    const expectedSignature = crypto
      .createHmac('sha256', this.keySecret)
      .update(`${dto.razorpay_order_id}|${dto.razorpay_payment_id}`)
      .digest('hex');

    const expectedBuf = Buffer.from(expectedSignature, 'utf8');
    const actualBuf = Buffer.from(dto.razorpay_signature, 'utf8');

    const isSignatureValid =
      expectedBuf.length === actualBuf.length &&
      crypto.timingSafeEqual(expectedBuf, actualBuf);

    if (!isSignatureValid) {
      await this.prisma.payment.updateMany({
        where: { razorpayOrderId: dto.razorpay_order_id },
        data: {
          razorpayPaymentId: dto.razorpay_payment_id,
          razorpaySignature: dto.razorpay_signature,
          paymentStatus: PaymentStatus.Failed,
        },
      });
      throw new BadRequestException('Invalid Razorpay payment signature');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const updatedPayment = await tx.payment.upsert({
        where: { razorpayOrderId: dto.razorpay_order_id },
        update: {
          razorpayPaymentId: dto.razorpay_payment_id,
          razorpaySignature: dto.razorpay_signature,
          paymentStatus: PaymentStatus.Paid,
        },
        create: {
          billId: dto.billId,
          razorpayOrderId: dto.razorpay_order_id,
          razorpayPaymentId: dto.razorpay_payment_id,
          razorpaySignature: dto.razorpay_signature,
          amount: bill.totalAmount,
          paymentStatus: PaymentStatus.Paid,
        },
      });

      const updatedBill = await tx.bill.update({
        where: { id: dto.billId },
        data: { paymentStatus: PaymentStatus.Paid },
        include: { patient: true },
      });

      return { payment: updatedPayment, bill: updatedBill };
    });

    return {
      success: true,
      message: 'Payment verified and bill marked as Paid',
      data: result,
    };
  }

  async getPaymentDetails(billId: number) {
    const bill = await this.prisma.bill.findUnique({ where: { id: billId } });
    if (!bill) {
      throw new NotFoundException(`Bill #${billId} not found`);
    }

    const payments = await this.prisma.payment.findMany({
      where: { billId },
      orderBy: { createdAt: 'desc' },
    });

    return { success: true, data: payments };
  }
}