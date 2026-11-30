import { Injectable, Logger, UnauthorizedException, OnModuleInit } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async onModuleInit() {
    try {
      const existing = await this.prisma.user.findUnique({
        where: { email: 'admin@clinic.com' },
      });
      if (!existing) {
        const hashedPassword = await bcrypt.hash('Admin@123', 10);
        await this.prisma.user.create({
          data: {
            name: 'Front Desk Admin',
            email: 'admin@clinic.com',
            password: hashedPassword,
          },
        });
        this.logger.log('Seeded default user admin@clinic.com');
      }
    } catch (error) {
      this.logger.warn(
        `Skipping default user seed on startup: ${error instanceof Error ? error.message : 'DB unavailable'}`,
      );
    }
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase().trim() },
    });
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isMatch = await bcrypt.compare(dto.password, user.password);
    if (!isMatch) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const payload = { sub: user.id, email: user.email, name: user.name };
    return {
      success: true,
      accessToken: await this.jwtService.signAsync(payload),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      },
    };
  }
}
