import { Injectable } from '@nestjs/common';
import { PaymentStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary() {
    const [
      totalPatients,
      totalBills,
      paidAgg,
      pendingAgg,
      paidCount,
      pendingCount,
      failedCount,
      cancelledCount,
      recentPatients,
      recentBills,
    ] = await Promise.all([
      this.prisma.patient.count(),
      this.prisma.bill.count(),
      this.prisma.bill.aggregate({
        where: { paymentStatus: PaymentStatus.Paid },
        _sum: { totalAmount: true },
      }),
      this.prisma.bill.aggregate({
        where: { paymentStatus: { in: [PaymentStatus.Pending, PaymentStatus.Failed] } },
        _sum: { totalAmount: true },
      }),
      this.prisma.bill.count({ where: { paymentStatus: PaymentStatus.Paid } }),
      this.prisma.bill.count({ where: { paymentStatus: PaymentStatus.Pending } }),
      this.prisma.bill.count({ where: { paymentStatus: PaymentStatus.Failed } }),
      this.prisma.bill.count({ where: { paymentStatus: PaymentStatus.Cancelled } }),
      this.prisma.patient.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.bill.findMany({
        take: 5,
        include: { patient: true },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      success: true,
      data: {
        totalPatients,
        totalBills,
        totalPaidAmount: Number((paidAgg._sum.totalAmount || 0).toFixed(2)),
        totalPendingAmount: Number((pendingAgg._sum.totalAmount || 0).toFixed(2)),
        statusCounts: {
          Paid: paidCount,
          Pending: pendingCount,
          Failed: failedCount,
          Cancelled: cancelledCount,
        },
        recentPatients,
        recentBills,
      },
    };
  }
}
