import { PrismaService } from './prisma.service';

describe('PrismaService', () => {
  const previousDatabaseUrl = process.env.DATABASE_URL;

  afterEach(() => {
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;
  });

  it('fails fast when DATABASE_URL is missing', () => {
    delete process.env.DATABASE_URL;

    expect(() => new PrismaService()).toThrow(
      'DATABASE_URL must be configured',
    );
  });

  it('connects and disconnects through the Prisma lifecycle hooks', async () => {
    process.env.DATABASE_URL =
      'postgresql://test:test@localhost:5432/test?schema=public';
    const prisma = new PrismaService();
    const connect = jest.spyOn(prisma, '$connect').mockResolvedValue(prisma);
    const disconnect = jest.spyOn(prisma, '$disconnect').mockResolvedValue();

    await prisma.onModuleInit();
    await prisma.onModuleDestroy();

    expect(connect).toHaveBeenCalledTimes(1);
    expect(disconnect).toHaveBeenCalledTimes(1);

    disconnect.mockRestore();
    await prisma.$disconnect();
  });
});
