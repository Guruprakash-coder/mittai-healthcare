import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHello(): string {
    return 'Mittai Healthcare PMS API';
  }

  getHealth() {
    return {
      success: true,
      status: 'ok',
      service: 'Mittai Healthcare Patient Management System API',
      timestamp: new Date().toISOString(),
    };
  }
}
