import {
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";

import {
  checkDatabaseConnection,
  disconnectDatabase,
  getPrismaClient,
} from "@algoarenaai/database";

@Injectable()
export class DatabaseService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly prisma = getPrismaClient();

  async onModuleInit(): Promise<void> {
    await this.prisma.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await disconnectDatabase();
  }

  async checkConnection(): Promise<{ status: "ok" }> {
    return checkDatabaseConnection();
  }

  get client() {
    return this.prisma;
  }
}