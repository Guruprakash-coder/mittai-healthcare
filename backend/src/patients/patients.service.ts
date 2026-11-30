import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Gender, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePatientDto } from './dto/create-patient.dto';
import { UpdatePatientDto } from './dto/update-patient.dto';

@Injectable()
export class PatientsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    search?: string,
    gender?: string,
    sortBy: 'createdAt' | 'name' | 'age' = 'createdAt',
    sortOrder: 'asc' | 'desc' = 'desc',
  ) {
    const where: Prisma.PatientWhereInput = {};

    if (search && search.trim()) {
      where.name = { contains: search.trim(), mode: 'insensitive' };
    }

    if (gender && gender !== 'All' && Object.values(Gender).includes(gender as Gender)) {
      where.gender = gender as Gender;
    }

    const allowedSortFields = ['createdAt', 'name', 'age'] as const;
    const orderField = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';
    const orderDirection = sortOrder === 'asc' ? 'asc' : 'desc';

    const patients = await this.prisma.patient.findMany({
      where,
      include: {
        _count: { select: { bills: true } },
      },
      orderBy: { [orderField]: orderDirection },
    });

    return { success: true, data: patients };
  }

  async findOne(id: number) {
    const patient = await this.prisma.patient.findUnique({
      where: { id },
      include: {
        bills: {
          include: { payments: { orderBy: { createdAt: 'desc' } } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!patient) {
      throw new NotFoundException(`Patient #${id} not found`);
    }
    return { success: true, data: patient };
  }

  async create(dto: CreatePatientDto) {
    const normalizedEmail = dto.email.toLowerCase().trim();
    const existing = await this.prisma.patient.findUnique({
      where: { email: normalizedEmail },
    });
    if (existing) {
      throw new ConflictException('A patient with this email already exists');
    }

    const patient = await this.prisma.patient.create({
      data: {
        name: dto.name.trim(),
        age: dto.age,
        gender: dto.gender,
        phone: dto.phone.trim(),
        email: normalizedEmail,
        address: dto.address.trim(),
      },
    });
    return { success: true, data: patient };
  }

  async update(id: number, dto: UpdatePatientDto) {
    await this.findOne(id);

    if (dto.email) {
      const conflict = await this.prisma.patient.findFirst({
        where: {
          email: dto.email.toLowerCase().trim(),
          NOT: { id },
        },
      });
      if (conflict) {
        throw new ConflictException('Another patient already uses this email');
      }
    }

    const updated = await this.prisma.patient.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.age !== undefined ? { age: dto.age } : {}),
        ...(dto.gender !== undefined ? { gender: dto.gender } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
        ...(dto.address !== undefined ? { address: dto.address.trim() } : {}),
        ...(dto.email !== undefined ? { email: dto.email.toLowerCase().trim() } : {}),
      },
    });
    return { success: true, data: updated };
  }

  async remove(id: number) {
    await this.findOne(id);
    await this.prisma.patient.delete({ where: { id } });
    return { success: true, message: `Patient #${id} deleted successfully` };
  }
}
