import { jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Gender } from '@prisma/client';
import { PatientsService } from './patients.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PatientsService', () => {
  let service: PatientsService;
  const mockPrisma = {
    patient: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PatientsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<PatientsService>(PatientsService);
  });

  it('creates a patient when email is unique', async () => {
    mockPrisma.patient.findUnique.mockResolvedValue(null);
    mockPrisma.patient.create.mockResolvedValue({
      id: 1,
      name: 'Aarav Sharma',
      age: 34,
      gender: Gender.Male,
      phone: '9876543210',
      email: 'aarav@example.com',
      address: 'Bengaluru',
    });

    const result = await service.create({
      name: 'Aarav Sharma',
      age: 34,
      gender: Gender.Male,
      phone: '9876543210',
      email: 'Aarav@Example.com',
      address: 'Bengaluru',
    });

    expect(result.success).toBe(true);
    expect(result.data.email).toBe('aarav@example.com');
  });

  it('throws ConflictException for duplicate email', async () => {
    mockPrisma.patient.findUnique.mockResolvedValue({ id: 1 });

    await expect(
      service.create({
        name: 'Aarav',
        age: 34,
        gender: Gender.Male,
        phone: '9876543210',
        email: 'aarav@example.com',
        address: 'Bengaluru',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('throws NotFoundException when patient is missing', async () => {
    mockPrisma.patient.findUnique.mockResolvedValue(null);
    await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
  });
});
