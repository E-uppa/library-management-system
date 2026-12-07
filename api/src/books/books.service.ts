import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookDto } from './dto/create-book.dto';
import { UpdateBookDto } from './dto/update-book.dto';
import { FindBooksDto } from './dto/find-books.dto';

@Injectable()
export class BooksService {
  constructor(private readonly prisma: PrismaService) {}

  private async ensureGenreExists(genreId: string) {
    const genre = await this.prisma.genre.findUnique({
      where: { id: genreId },
    });

    if (!genre) {
      throw new NotFoundException('The selected genre does not exist.');
    }
  }

  private handlePrismaError(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException(
        'A book with this ISBN already exists.',
      );
    }

    throw error;
  }

  async create(dto: CreateBookDto) {
    await this.ensureGenreExists(dto.genreId);

    const totalCopies = dto.totalCopies ?? 1;
    const availableCopies = dto.availableCopies ?? totalCopies;

    if (availableCopies > totalCopies) {
      throw new BadRequestException(
        'Available copies cannot exceed total copies.',
      );
    }

    try {
      return await this.prisma.book.create({
        data: {
          title: dto.title,
          author: dto.author,
          isbn: dto.isbn,
          description: dto.description,
          publishedYear: dto.publishedYear,
          totalCopies,
          availableCopies,
          genre: {
            connect: { id: dto.genreId },
          },
        },
        include: {
          genre: true,
        },
      });
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async findAll(query: FindBooksDto) {
    const page = query.page;
    const limit = query.limit;
    const skip = (page - 1) * limit;

    const where: Prisma.BookWhereInput = {};

    if (query.genreId) {
      where.genreId = query.genreId;
    }

    if (query.title) {
      where.title = {
        contains: query.title,
        mode: 'insensitive',
      };
    }

    if (query.author) {
      where.author = {
        contains: query.author,
        mode: 'insensitive',
      };
    }

    if (query.search) {
      where.OR = [
        {
          title: {
            contains: query.search,
            mode: 'insensitive',
          },
        },
        {
          author: {
            contains: query.search,
            mode: 'insensitive',
          },
        },
      ];
    }

    const [data, total] = await this.prisma.$transaction([
      this.prisma.book.findMany({
        where,
        include: { genre: true },
        orderBy: { title: 'asc' },
        skip,
        take: limit,
      }),
      this.prisma.book.count({ where }),
    ]);

    return {
      data,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const book = await this.prisma.book.findUnique({
      where: { id },
      include: { genre: true },
    });

    if (!book) {
      throw new NotFoundException('Book not found.');
    }

    return book;
  }

  async update(id: string, dto: UpdateBookDto) {
    const existingBook = await this.findOne(id);

    if (Object.keys(dto).length === 0) {
      throw new BadRequestException(
        'Provide at least one field to update.',
      );
    }

    if (dto.genreId !== undefined) {
      await this.ensureGenreExists(dto.genreId);
    }

    const totalCopies =
      dto.totalCopies !== undefined
        ? dto.totalCopies
        : existingBook.totalCopies;

    const availableCopies =
      dto.availableCopies !== undefined
        ? dto.availableCopies
        : existingBook.availableCopies;

    if (availableCopies > totalCopies) {
      throw new BadRequestException(
        'Available copies cannot exceed total copies.',
      );
    }

    const data: Prisma.BookUpdateInput = {};

    if (dto.title !== undefined) data.title = dto.title;
    if (dto.author !== undefined) data.author = dto.author;
    if (dto.isbn !== undefined) data.isbn = dto.isbn;
    if (dto.description !== undefined) {
      data.description = dto.description;
    }
    if (dto.publishedYear !== undefined) {
      data.publishedYear = dto.publishedYear;
    }
    if (dto.totalCopies !== undefined) {
      data.totalCopies = dto.totalCopies;
    }
    if (dto.availableCopies !== undefined) {
      data.availableCopies = dto.availableCopies;
    }
    if (dto.genreId !== undefined) {
      data.genre = {
        connect: { id: dto.genreId },
      };
    }

    try {
      return await this.prisma.book.update({
        where: { id },
        data,
        include: { genre: true },
      });
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async remove(id: string) {
    await this.findOne(id);

    const book = await this.prisma.book.delete({
      where: { id },
    });

    return {
      message: 'Book deleted successfully.',
      book,
    };
  }
}
