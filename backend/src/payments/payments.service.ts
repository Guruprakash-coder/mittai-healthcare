import {
  Injectable,
  NotFoundException,
  BadRequestException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { PaymentStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { VerifyPaymentDto } from './dto/verify-payment.dto';
import { FailPaymentDto } from './dto/fail-payment.dto';

import Razorpay from 'razorpay';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly razorpay: any;
  private readonly keyId: string;
  private readonly keySecret: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    this.keyId = (this.configService.get<string>('RAZORPAY_KEY_ID') || '').trim();
    this.keySecret = (
      this.configService.get<string>('RAZORPAY_KEY_SECRET') || ''
    ).trim();

    if (this.keyId && this.keySecret) {
      this.razorpay = new Razorpay({
        key_id: this.keyId,
        key_secret: this.keySecret,
      });
    }
  }

  private ensureRazorpayConfigured() {
    if (!this.razorpay || !this.keyId || !this.keySecret) {
      throw new InternalServerErrorException(
        'Razorpay credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured on the backend',
      );
    }
  }

  async createOrder(dto: CreateOrderDto) {
    this.ensureRazorpayConfigured();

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
          patientName: bill.patient.name,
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
    } catch (error: any) {
      const razorpayMsg =
        error?.error?.description ||
        error?.message ||
        'Failed to create Razorpay order';
      this.logger.error(`Razorpay order creation failed: ${razorpayMsg}`);
      throw new InternalServerErrorException(
        `Razorpay order creation failed: ${razorpayMsg}`,
      );
    }
  }

  async verifyPayment(dto: VerifyPaymentDto) {
    this.ensureRazorpayConfigured();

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
      await this.prisma.$transaction(async (tx) => {
        await tx.payment.updateMany({
          where: { razorpayOrderId: dto.razorpay_order_id },
          data: {
            razorpayPaymentId: dto.razorpay_payment_id,
            razorpaySignature: dto.razorpay_signature,
            paymentStatus: PaymentStatus.Failed,
          },
        });
        await tx.bill.update({
          where: { id: dto.billId },
          data: { paymentStatus: PaymentStatus.Failed },
        });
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
        include: { patient: true, payments: { orderBy: { createdAt: 'desc' } } },
      });

      return { payment: updatedPayment, bill: updatedBill };
    });

    return {
      success: true,
      message: 'Payment verified and bill marked as Paid',
      data: result,
    };
  }

  async recordFailure(dto: FailPaymentDto) {
    const bill = await this.prisma.bill.findUnique({ where: { id: dto.billId } });
    if (!bill) {
      throw new NotFoundException(`Bill #${dto.billId} not found`);
    }

    if (bill.paymentStatus === PaymentStatus.Paid) {
      throw new BadRequestException('Cannot mark an already paid bill as failed');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      if (dto.razorpay_order_id) {
        await tx.payment.updateMany({
          where: { razorpayOrderId: dto.razorpay_order_id },
          data: {
            ...(dto.razorpay_payment_id
              ? { razorpayPaymentId: dto.razorpay_payment_id }
              : {}),
            paymentStatus: PaymentStatus.Failed,
          },
        });
      }

      const updatedBill = await tx.bill.update({
        where: { id: dto.billId },
        data: { paymentStatus: PaymentStatus.Failed },
        include: { patient: true, payments: { orderBy: { createdAt: 'desc' } } },
      });

      return updatedBill;
    });

    return {
      success: true,
      message: dto.reason || 'Payment failure recorded',
      data: result,
    };
  }

  async getPaymentsByBill(billId: number) {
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

  async getAllPayments() {
    const payments = await this.prisma.payment.findMany({
      include: { bill: { include: { patient: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return { success: true, data: payments };
  }

  async getPaymentById(id: number) {
    const payment = await this.prisma.payment.findUnique({
      where: { id },
      include: { bill: { include: { patient: true } } },
    });
    if (!payment) {
      throw new NotFoundException(`Payment #${id} not found`);
    }
    return { success: true, data: payment };
  }
}
