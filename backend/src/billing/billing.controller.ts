import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { BillingService } from './billing.service';
import { CreateBillDto } from './dto/create-bill.dto';
import { UpdateBillDto } from './dto/update-bill.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@ApiTags('Billing')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/bills')
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @Get()
  @ApiOperation({ summary: 'List all bills with optional status, patient, or search filter' })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'patientId', required: false })
  @ApiQuery({ name: 'search', required: false })
  findAll(
    @Query('status') status?: string,
    @Query('patientId') patientId?: string,
    @Query('search') search?: string,
  ) {
    const parsedPatientId = patientId ? Number(patientId) : undefined;
    return this.billingService.findAll(
      status,
      parsedPatientId && !Number.isNaN(parsedPatientId) ? parsedPatientId : undefined,
      search,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get bill details by ID' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.billingService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new patient bill' })
  create(@Body() dto: CreateBillDto) {
    return this.billingService.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a bill' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateBillDto) {
    return this.billingService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a bill' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.billingService.remove(id);
  }
}
