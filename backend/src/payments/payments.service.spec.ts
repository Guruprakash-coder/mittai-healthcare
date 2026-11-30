import { jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { BadRequestException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PaymentStatus } from '@prisma/client';
import { PaymentsService } from './payments.service';
import { PrismaService } from '../prisma/prisma.service';

type AnyMock = jest.Mock<(...args: any[]) => any>;
const mockFn = (): AnyMock => jest.fn<(...args: any[]) => any>();

describe('PaymentsService', () => {
  let service: PaymentsService;
  const keySecret = 'test_secret_123';

  const mockTx = {
    payment: {
      upsert: mockFn(),
      updateMany: mockFn(),
    },
    bill: {
      update: mockFn(),
    },
  };

  const mockPrisma = {
    bill: {
      findUnique: mockFn(),
    },
    payment: {
      create: mockFn(),
      findMany: mockFn(),
      findUnique: mockFn(),
      updateMany: mockFn(),
    },
    $transaction: mockFn().mockImplementation((cb: (tx: typeof mockTx) => unknown) =>
      cb(mockTx),
    ),
  };

  const mockConfig = {
    get: mockFn().mockImplementation((key: string) => {
      if (key === 'RAZORPAY_KEY_ID') return 'rzp_test_123';
      if (key === 'RAZORPAY_KEY_SECRET') return keySecret;
      return '';
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(
      (cb: (tx: typeof mockTx) => unknown) => cb(mockTx),
    );
    mockConfig.get.mockImplementation((key: string) => {
      if (key === 'RAZORPAY_KEY_ID') return 'rzp_test_123';
      if (key === 'RAZORPAY_KEY_SECRET') return keySecret;
      return '';
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ConfigService, useValue: mockConfig },
      ],
    }).compile();

    service = module.get<PaymentsService>(PaymentsService);
  });

  it('verifies valid Razorpay signature and marks bill Paid inside transaction', async () => {
    mockPrisma.bill.findUnique.mockResolvedValue({
      id: 1,
      totalAmount: 1180,
      paymentStatus: PaymentStatus.Pending,
    });
    mockTx.payment.upsert.mockResolvedValue({
      id: 5,
      billId: 1,
      paymentStatus: PaymentStatus.Paid,
    });
    mockTx.bill.update.mockResolvedValue({
      id: 1,
      paymentStatus: PaymentStatus.Paid,
    });

    const orderId = 'order_123';
    const paymentId = 'pay_456';
    const signature = crypto
      .createHmac('sha256', keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    const result = await service.verifyPayment({
      billId: 1,
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
    });

    expect(result.success).toBe(true);
    expect(mockTx.bill.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 1 },
        data: { paymentStatus: PaymentStatus.Paid },
      }),
    );
  });

  it('rejects invalid Razorpay signature and marks payment Failed', async () => {
    mockPrisma.bill.findUnique.mockResolvedValue({
      id: 1,
      totalAmount: 1180,
      paymentStatus: PaymentStatus.Pending,
    });

    await expect(
      service.verifyPayment({
        billId: 1,
        razorpay_order_id: 'order_123',
        razorpay_payment_id: 'pay_456',
        razorpay_signature: 'invalid_signature',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(mockTx.payment.updateMany).toHaveBeenCalled();
  });
});
