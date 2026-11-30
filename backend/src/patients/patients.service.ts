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

  async findAll(search?: string, gender?: string) {
    const where: Prisma.PatientWhereInput = {};

    if (search && search.trim()) {
      where.name = { contains: search.trim(), mode: 'insensitive' };
    }

    if (gender && gender !== 'All' && Object.values(Gender).includes(gender as Gender)) {
      where.gender = gender as Gender;
    }

    const patients = await this.prisma.patient.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    return { success: true, data: patients };
  }

  async findOne(id: number) {
    const patient = await this.prisma.patient.findUnique({
      where: { id },
      include: { bills: { orderBy: { createdAt: 'desc' } } },
    });
    if (!patient) {
      throw new NotFoundException(`Patient #${id} not found`);
    }
    return { success: true, data: patient };
  }

  async create(dto: CreatePatientDto) {
    const existing = await this.prisma.patient.findUnique({
      where: { email: dto.email.toLowerCase().trim() },
    });
    if (existing) {
      throw new ConflictException('A patient with this email already exists');
    }

    const patient = await this.prisma.patient.create({
      data: {
        ...dto,
        name: dto.name.trim(),
        email: dto.email.toLowerCase().trim(),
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
        ...dto,
        ...(dto.name ? { name: dto.name.trim() } : {}),
        ...(dto.email ? { email: dto.email.toLowerCase().trim() } : {}),
      },
    });
    return { success: true, data: updated };
  }

  async remove(id: number) {
    await this.findOne(id);
    await this.prisma.patient.delete({ where: { id } });
    return { success: true, message: `Patient #${id} deleted` };
  }
}