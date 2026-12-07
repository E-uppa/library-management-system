
import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import * as bcrypt from 'bcrypt';
import { Role } from '@prisma/client';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  // Register a new patron.
  async register(registerDto: RegisterDto) {
    const email = registerDto.email.toLowerCase();

    // Check whether the email is already registered.
    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictException('Email is already registered.');
    }

    // Hash the password before saving it.
    const hashedPassword = await bcrypt.hash(
      registerDto.password,
      10,
    );

    // Create the user. The Prisma schema defaults the role to PATRON.
    const user = await this.prisma.user.create({
      data: {
        name: registerDto.name,
        email,
        password: hashedPassword,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });

    return {
      message: 'Registration successful.',
      user,
    };
  }

  // Authenticate an existing user.
  async login(loginDto: LoginDto) {
    const email = loginDto.email.toLowerCase();

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    // Compare the supplied password with the stored bcrypt hash.
    const passwordMatches = await bcrypt.compare(
      loginDto.password,
      user.password,
    );

    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    // Create the JWT payload.
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role as Role,
    };

    // Generate the signed access token.
    const accessToken = await this.jwtService.signAsync(payload);

    return {
      message: 'Login successful.',
      accessToken,
      tokenType: 'Bearer',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  }
}
