import { Test } from '@nestjs/testing';
import { AuthModule } from './auth.module';
import { AuthService } from './auth.service';
import { RolesGuard } from './guards/roles.guard';

describe('AuthModule security configuration', () => {
  it('rejects JWT secrets shorter than 32 bytes', async () => {
    const previousSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'short-secret';

    try {
      await expect(
        Test.createTestingModule({ imports: [AuthModule] })
          .overrideProvider(AuthService)
          .useValue({})
          .overrideProvider(RolesGuard)
          .useValue({})
          .compile(),
      ).rejects.toThrow('JWT_SECRET must contain at least 32 bytes');
    } finally {
      if (previousSecret === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = previousSecret;
    }
  });
});
