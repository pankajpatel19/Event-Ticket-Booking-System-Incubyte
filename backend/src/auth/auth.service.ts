import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { hash } from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';

export type PublicUser = {
  id: string;
  email: string;
  role: UserRole;
  createdAt: Date;
};

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async register(input: RegisterDto): Promise<PublicUser> {
    if (Buffer.byteLength(input.password, 'utf8') > 72) {
      throw new BadRequestException('Password must not exceed 72 UTF-8 bytes');
    }

    const email = input.email.trim().toLowerCase();
    const passwordHash = await hash(input.password, this.getBcryptRounds());

    try {
      return await this.prisma.user.create({
        data: { email, passwordHash },
        select: { id: true, email: true, role: true, createdAt: true },
      });
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException(
          'An account with this email already exists',
        );
      }
      throw error;
    }
  }

  private getBcryptRounds(): number {
    const configuredRounds = Number(process.env.BCRYPT_ROUNDS ?? 12);
    if (
      !Number.isInteger(configuredRounds) ||
      configuredRounds < 4 ||
      configuredRounds > 31
    ) {
      throw new Error('BCRYPT_ROUNDS must be an integer between 4 and 31');
    }
    return configuredRounds;
  }

  private isUniqueConstraintError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2002'
    );
  }
}
