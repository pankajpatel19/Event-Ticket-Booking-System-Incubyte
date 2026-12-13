import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '../generated/prisma/enums';
import { compare, hash } from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

export type PublicUser = {
  id: string;
  email: string;
  role: UserRole;
  createdAt: Date;
};

export type LoginResult = {
  accessToken: string;
  tokenType: 'Bearer';
  user: PublicUser;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(input: RegisterDto): Promise<PublicUser> {
    this.assertBcryptPasswordLength(input.password);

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
    const minimumRounds = process.env.NODE_ENV === 'test' ? 4 : 12;
    if (
      !Number.isInteger(configuredRounds) ||
      configuredRounds < minimumRounds ||
      configuredRounds > 31
    ) {
      throw new Error(
        `BCRYPT_ROUNDS must be an integer between ${minimumRounds} and 31`,
      );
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

  async login(input: LoginDto): Promise<LoginResult> {
    this.assertBcryptPasswordLength(input.password);

    const user = await this.prisma.user.findUnique({
      where: { email: input.email.trim().toLowerCase() },
      select: {
        id: true,
        email: true,
        passwordHash: true,
        role: true,
        createdAt: true,
      },
    });

    if (!user || !(await compare(input.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      accessToken,
      tokenType: 'Bearer',
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
      },
    };
  }

  private assertBcryptPasswordLength(password: string): void {
    if (Buffer.byteLength(password, 'utf8') > 72) {
      throw new BadRequestException('Password must not exceed 72 UTF-8 bytes');
    }
  }
}
