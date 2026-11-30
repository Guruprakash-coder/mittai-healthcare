import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PaymentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBillDto } from './dto/create-bill.dto';
import { UpdateBillDto } from './dto/update-bill.dto';

@Injectable()
export class BillingService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateBillDto) {
    const patient = await this.prisma.patient.findUnique({
      where: { id: dto.patientId },
    });
    if (!patient) {
      throw new NotFoundException(`Patient #${dto.patientId} not found`);
    }

    const totalAmount = Number((dto.amount + dto.tax).toFixed(2));
    if (totalAmount <= 0) {
      throw new BadRequestException('Invalid bill total amount');
    }

    const bill = await this.prisma.bill.create({
      data: {
        patientId: dto.patientId,
        description: dto.description.trim(),
        amount: Number(dto.amount.toFixed(2)),
        tax: Number(dto.tax.toFixed(2)),
        totalAmount,
        paymentStatus: dto.paymentStatus ?? PaymentStatus.Pending,
      },
      include: {
        patient: true,
        payments: { orderBy: { createdAt: 'desc' } },
      },
    });

    return { success: true, data: bill };
  }

  async findAll(status?: string, patientId?: number, search?: string) {
    const where: Prisma.BillWhereInput = {};

    if (
      status &&
      status !== 'All' &&
      Object.values(PaymentStatus).includes(status as PaymentStatus)
    ) {
      where.paymentStatus = status as PaymentStatus;
    }

    if (patientId) {
      where.patientId = patientId;
    }

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { description: { contains: q, mode: 'insensitive' } },
        { patient: { name: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const bills = await this.prisma.bill.findMany({
      where,
      include: {
        patient: true,
        payments: { orderBy: { createdAt: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return { success: true, data: bills };
  }

  async findOne(id: number) {
    const bill = await this.prisma.bill.findUnique({
      where: { id },
      include: {
        patient: true,
        payments: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!bill) {
      throw new NotFoundException(`Bill #${id} not found`);
    }
    return { success: true, data: bill };
  }

  async update(id: number, dto: UpdateBillDto) {
    const existingResponse = await this.findOne(id);
    const existing = existingResponse.data;

    if (dto.patientId !== undefined && dto.patientId !== existing.patientId) {
      const patient = await this.prisma.patient.findUnique({
        where: { id: dto.patientId },
      });
      if (!patient) {
        throw new NotFoundException(`Patient #${dto.patientId} not found`);
      }
    }

    const nextAmount = dto.amount !== undefined ? dto.amount : existing.amount;
    const nextTax = dto.tax !== undefined ? dto.tax : existing.tax;
    const totalAmount = Number((nextAmount + nextTax).toFixed(2));

    if (totalAmount <= 0) {
      throw new BadRequestException('Invalid bill total amount');
    }

    const updated = await this.prisma.bill.update({
      where: { id },
      data: {
        ...(dto.patientId !== undefined ? { patientId: dto.patientId } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() }
          : {}),
        ...(dto.amount !== undefined
          ? { amount: Number(dto.amount.toFixed(2)) }
          : {}),
        ...(dto.tax !== undefined ? { tax: Number(dto.tax.toFixed(2)) } : {}),
        ...(dto.paymentStatus !== undefined
          ? { paymentStatus: dto.paymentStatus }
          : {}),
        totalAmount,
      },
      include: {
        patient: true,
        payments: { orderBy: { createdAt: 'desc' } },
      },
    });

    return { success: true, data: updated };
  }

  async remove(id: number) {
    await this.findOne(id);
    await this.prisma.bill.delete({ where: { id } });
    return { success: true, message: `Bill #${id} deleted successfully` };
  }
}
