import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBillDto } from './dto/create-bill.dto';
import { UpdateBillDto } from './dto/update-bill.dto';

@Injectable()
export class BillingService {
  constructor(private readonly prisma: PrismaService) {}

  create(dto: CreateBillDto) {
    return this.prisma.bill.create({ data: dto, include: { patient: true } });
  }

  findAll() {
    return this.prisma.bill.findMany({ include: { patient: true, payments: true } });
  }

  async findOne(id: number) {
    const bill = await this.prisma.bill.findUnique({
      where: { id },
      include: { patient: true, payments: true },
    });
    if (!bill) throw new NotFoundException(`Bill ${id} not found`);
    return bill;
  }

  async update(id: number, dto: UpdateBillDto) {
    await this.findOne(id);
    return this.prisma.bill.update({ where: { id }, data: dto });
  }

  async remove(id: number) {
    await this.findOne(id);
    return this.prisma.bill.delete({ where: { id } });
  }
}
