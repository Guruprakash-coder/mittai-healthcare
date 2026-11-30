import { jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';

type AnyMock = jest.Mock<(...args: any[]) => any>;
const mockFn = (): AnyMock => jest.fn<(...args: any[]) => any>();

describe('AuthService', () => {
  let service: AuthService;
  const mockPrisma = {
    user: {
      findUnique: mockFn(),
      create: mockFn(),
    },
  };
  const mockJwtService = {
    signAsync: mockFn().mockResolvedValue('mock.jwt.token'),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockJwtService.signAsync.mockResolvedValue('mock.jwt.token');
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('logs in with valid credentials and returns JWT token', async () => {
    const hashedPassword = await bcrypt.hash('Admin@123', 10);
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 1,
      name: 'Front Desk Admin',
      email: 'admin@clinic.com',
      password: hashedPassword,
      createdAt: new Date(),
    });

    const result = await service.login({
      email: 'admin@clinic.com',
      password: 'Admin@123',
    });

    expect(result.success).toBe(true);
    expect(result.accessToken).toBe('mock.jwt.token');
    expect(result.user.email).toBe('admin@clinic.com');
  });

  it('throws UnauthorizedException on invalid password', async () => {
    const hashedPassword = await bcrypt.hash('Admin@123', 10);
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 1,
      name: 'Front Desk Admin',
      email: 'admin@clinic.com',
      password: hashedPassword,
      createdAt: new Date(),
    });

    await expect(
      service.login({ email: 'admin@clinic.com', password: 'WrongPassword' }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
