import { jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { PaymentStatus } from '@prisma/client';
import { BillingService } from './billing.service';
import { PrismaService } from '../prisma/prisma.service';

describe('BillingService', () => {
  let service: BillingService;
  const mockPrisma = {
    patient: {
      findUnique: jest.fn(),
    },
    bill: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BillingService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<BillingService>(BillingService);
  });

  it('computes totalAmount and defaults paymentStatus to Pending', async () => {
    mockPrisma.patient.findUnique.mockResolvedValue({ id: 1, name: 'Test' });
    mockPrisma.bill.create.mockImplementation(async ({ data }) => ({
      id: 10,
      ...data,
    }));

    const res = await service.create({
      patientId: 1,
      description: 'Lab Test',
      amount: 1000,
      tax: 180,
    });

    expect(res.success).toBe(true);
    expect(res.data.totalAmount).toBe(1180);
    expect(res.data.paymentStatus).toBe(PaymentStatus.Pending);
  });

  it('throws NotFoundException when creating bill for non-existent patient', async () => {
    mockPrisma.patient.findUnique.mockResolvedValue(null);

    await expect(
      service.create({
        patientId: 999,
        description: 'Consultation',
        amount: 500,
        tax: 0,
      }),
    ).rejects.toThrow(NotFoundException);
  });
});
